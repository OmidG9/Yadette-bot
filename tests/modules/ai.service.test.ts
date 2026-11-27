import { describe, expect, it, vi } from 'vitest';
import { AIService } from '../../src/modules/ai/ai.service.js';
import {
  AIBudgetError,
  AIConsentRequiredError,
  AIInvalidOutputError,
  AINotConfiguredError,
  AIQuotaExceededError,
  AIUnavailableError,
} from '../../src/modules/ai/ai.errors.js';
import { AIProviderError } from '../../src/modules/ai/ai.providers.js';
import { FakeAIUsageRepository } from '../helpers/fake-ai.repository.js';
import { FakeGiftRepository } from '../helpers/fake-gift.repository.js';
import { FakePersonRepository } from '../helpers/fake-person.repository.js';
import { FakeUserRepository, fakeUser } from '../helpers/fakes.js';
import { PersonService } from '../../src/modules/people/person.service.js';
import { BirthdayService } from '../../src/modules/birthdays/birthday.service.js';
import { GiftService } from '../../src/modules/gifts/gift.service.js';
import type {
  AIConsentSnapshot,
  AIProvider,
  AIProviderRequest,
  AIServiceConfig,
} from '../../src/modules/ai/ai.types.js';
import type { PersonWithReminders } from '../../src/modules/people/person.types.js';

const CONFIG: AIServiceConfig = {
  requestsPerMinute: 5,
  requestsPerDay: 20,
  tokensPerDay: 50_000,
  maxInputChars: 6_000,
  maxOutputTokens: 500,
  timeoutMs: 20_000,
  consentVersion: 1,
};

const CONSENT: AIConsentSnapshot = {
  aiConsentAt: new Date('2026-11-20T00:00:00.000Z'),
  aiConsentVersion: 1,
};

interface Harness {
  ai: AIService;
  people: FakePersonRepository;
  person: PersonWithReminders;
  usage: FakeAIUsageRepository;
  gifts: GiftService;
  provider: AIProvider;
  complete: ReturnType<typeof vi.fn>;
}

function fakeProvider(
  answer: (request: AIProviderRequest) => string | Promise<string>,
): { provider: AIProvider; complete: ReturnType<typeof vi.fn> } {
  const complete = vi.fn(async (request: AIProviderRequest) => ({
    text: await answer(request),
    model: 'fake-model',
    inputTokens: 11,
    outputTokens: 17,
  }));

  return { provider: { name: 'fake', complete }, complete };
}

async function setup(options: {
  answer: (request: AIProviderRequest) => string | Promise<string>;
  consent?: AIConsentSnapshot | null;
  configured?: boolean;
  config?: Partial<AIServiceConfig>;
  now?: () => Date;
}): Promise<Harness> {
  const people = new FakePersonRepository();
  const users = new FakeUserRepository([
    fakeUser({ aiConsentAt: CONSENT.aiConsentAt, aiConsentVersion: 1 }),
  ]);
  const personService = new PersonService(people);
  const gifts = new GiftService(new FakeGiftRepository(), personService);
  const birthdays = new BirthdayService(people, users);
  const { provider, complete } = fakeProvider(options.answer);
  const usage = new FakeAIUsageRepository();

  const person = await people.create({
    userId: 'user1',
    name: 'سارا',
    birthMonth: 7,
    birthDay: 18,
    birthYear: 1380,
    notes: 'عاشق قهوه و کتاب',
    interests: ['قهوه', 'کتاب'],
  });

  const ai = new AIService({
    provider: options.configured === false ? null : provider,
    usage,
    consent: {
      get: async () => options.consent === undefined ? CONSENT : (options.consent ?? {
        aiConsentAt: null,
        aiConsentVersion: null,
      }),
    },
    gifts,
    people: personService,
    birthdays,
    config: { ...CONFIG, ...options.config },
    now: options.now ?? (() => new Date('2026-11-27T10:00:00.000Z')),
  });

  return { ai, people, person, usage, gifts, provider, complete };
}

const validGiftAnswer = JSON.stringify([
  { title: 'ست قهوه', reason: 'برای علاقه به قهوه', estimatedPrice: 450_000 },
  { title: 'کتاب صوتی', reason: 'برای علاقه به کتاب', estimatedPrice: 300_000 },
  { title: 'ماگ سفارشی', reason: 'هدیه‌ای کوچک و شخصی', estimatedPrice: 250_000 },
]);

describe('AIService consent and configuration gates', () => {
  it('refuses before reading any personal context when consent is missing', async () => {
    const { ai, person, complete } = await setup({
      answer: () => validGiftAnswer,
      consent: null,
    });

    await expect(ai.suggestGifts('user1', person.id)).rejects.toBeInstanceOf(
      AIConsentRequiredError,
    );
    expect(complete).not.toHaveBeenCalled();
  });

  it('treats consent for an older policy version as missing', async () => {
    const { ai, person, complete } = await setup({
      answer: () => validGiftAnswer,
      consent: { ...CONSENT, aiConsentVersion: 0 },
    });

    await expect(ai.suggestGifts('user1', person.id)).rejects.toBeInstanceOf(
      AIConsentRequiredError,
    );
    expect(complete).not.toHaveBeenCalled();
  });

  it('is unavailable when no key is configured, instead of making a request', async () => {
    const { ai, person, complete } = await setup({
      answer: () => validGiftAnswer,
      configured: false,
    });

    expect(ai.available).toBe(false);
    await expect(ai.suggestGifts('user1', person.id)).rejects.toBeInstanceOf(
      AINotConfiguredError,
    );
    expect(complete).not.toHaveBeenCalled();
  });
});

describe('AIService gift suggestions', () => {
  it('filters history duplicates and over-budget ideas, then records counters', async () => {
    const harness = await setup({
      answer: () =>
        JSON.stringify([
          { title: 'کتاب', reason: 'تکراری', estimatedPrice: 200_000 },
          { title: 'ست قهوه', reason: 'برای علاقه به قهوه', estimatedPrice: 450_000 },
          { title: 'کیف چرمی', reason: 'خارج از بودجه', estimatedPrice: 2_000_000 },
          { title: 'ماگ سفارشی', reason: 'کوچک و شخصی', estimatedPrice: 250_000 },
        ]),
    });

    // Seed history, wishlist and a 1,000,000 Toman ceiling.
    await harness.gifts.addGift('user1', harness.person.id, { title: 'کتاب' });
    await harness.gifts.addWishlist('user1', harness.person.id, { title: 'هدفون' });
    await harness.gifts.setBudget('user1', harness.person.id, {
      min: null,
      max: 1_000_000,
    });

    const result = await harness.ai.suggestGifts('user1', harness.person.id);

    expect(result.suggestions.map((item) => item.title)).toEqual([
      'ست قهوه',
      'ماگ سفارشی',
    ]);
    expect(result.droppedDuplicates).toBe(1);
    expect(result.droppedOverBudget).toBe(1);

    const usage = await harness.usage.findForDay('user1', '2026-11-27');
    expect(usage?.requests).toBe(1);
    expect(usage?.inputTokens).toBe(11);
    expect(usage?.outputTokens).toBe(17);
  });

  it('returns a budget error when every suggestion is filtered out', async () => {
    const harness = await setup({
      answer: () =>
        JSON.stringify([
          { title: 'کتاب', reason: 'تکراری', estimatedPrice: 100_000 },
        ]),
    });
    await harness.gifts.addGift('user1', harness.person.id, { title: 'کتاب' });

    await expect(
      harness.ai.suggestGifts('user1', harness.person.id),
    ).rejects.toBeInstanceOf(AIBudgetError);
  });

  it('rejects a malformed model answer without showing it to the user', async () => {
    const harness = await setup({ answer: () => 'not json at all' });

    await expect(
      harness.ai.suggestGifts('user1', harness.person.id),
    ).rejects.toBeInstanceOf(AIInvalidOutputError);
  });
});

describe('AIService message and caption output', () => {
  it('returns a cleaned birthday message in the requested tone', async () => {
    const harness = await setup({
      answer: () => '«تولدت مبارک سارا! ❤️»',
    });

    const result = await harness.ai.generateBirthdayMessage(
      'user1',
      harness.person.id,
      'emotional',
    );

    expect(result.text).toBe('تولدت مبارک سارا! ❤️');
    const request = harness.complete.mock.calls[0]?.[0] as AIProviderRequest;
    expect(request.user).toContain('emotional');
    expect(request.user).toContain('سارا');
    expect(request.user).not.toContain('100200300');
  });

  it('parses the three story caption variants', async () => {
    const harness = await setup({
      answer: () =>
        JSON.stringify({
          story: 'تولدت مبارک سارا 🎂',
          status: 'امروز تولد ساراست 🎉',
          caption: 'روزی که دنیا قشنگ‌تر شد.',
        }),
    });

    const result = await harness.ai.generateStoryCaption('user1', harness.person.id);

    expect(result).toMatchObject({
      story: 'تولدت مبارک سارا 🎂',
      status: 'امروز تولد ساراست 🎉',
      caption: 'روزی که دنیا قشنگ‌تر شد.',
      model: 'fake-model',
    });
  });

  it('maps a provider failure to a safe unavailable error', async () => {
    const harness = await setup({
      answer: () => {
        throw new AIProviderError('secret upstream detail', 'http', 500);
      },
    });

    const error = await harness.ai
      .generateBirthdayMessage('user1', harness.person.id, 'friendly')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AIUnavailableError);
    expect((error as Error).message).not.toContain('secret upstream detail');
  });
});

describe('AIService quotas', () => {
  it('enforces the per-minute burst limit before calling the provider', async () => {
    const harness = await setup({
      answer: () => validGiftAnswer,
      config: { requestsPerMinute: 1 },
    });

    await harness.ai.suggestGifts('user1', harness.person.id);
    const error = await harness.ai
      .suggestGifts('user1', harness.person.id)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AIQuotaExceededError);
    expect((error as AIQuotaExceededError).scope).toBe('minute');
    expect((error as AIQuotaExceededError).retryAfterSeconds).toBeGreaterThan(0);
    expect(harness.complete).toHaveBeenCalledTimes(1);
  });

  it('enforces the shared daily request limit', async () => {
    let now = new Date('2026-11-27T10:00:00.000Z');
    const harness = await setup({
      answer: () => validGiftAnswer,
      config: { requestsPerDay: 1, requestsPerMinute: 100 },
      now: () => now,
    });

    await harness.ai.suggestGifts('user1', harness.person.id);
    now = new Date('2026-11-27T10:02:00.000Z');

    const error = await harness.ai
      .suggestGifts('user1', harness.person.id)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AIQuotaExceededError);
    expect((error as AIQuotaExceededError).scope).toBe('day');
    expect(harness.complete).toHaveBeenCalledTimes(1);
  });
});

describe('AIService ownership', () => {
  it('never reads or sends a person that belongs to another user', async () => {
    const harness = await setup({ answer: () => validGiftAnswer });

    await expect(
      harness.ai.suggestGifts('someone-else', harness.person.id),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(harness.complete).not.toHaveBeenCalled();
  });
});
