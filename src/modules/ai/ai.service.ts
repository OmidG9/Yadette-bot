import { logger } from '../../shared/logger/index.js';
import { toError } from '../../shared/errors/index.js';
import { normalizePersian } from '../../shared/utils/persian.js';
import {
  AIBudgetError,
  AIConsentRequiredError,
  AINotConfiguredError,
  AIQuotaExceededError,
  AIUnavailableError,
} from './ai.errors.js';
import { cleanGeneratedMessage, parseGiftResponse, parseStoryResponse } from './ai.output.js';
import {
  buildBirthdayMessagePrompt,
  buildGiftPrompt,
  buildStoryCaptionPrompt,
} from './ai.prompts.js';
import { AIProviderError } from './ai.providers.js';
import { SlidingWindowRateLimiter } from './ai.rate-limit.js';
import type { BirthdayService } from '../birthdays/birthday.service.js';
import type { GiftService } from '../gifts/gift.service.js';
import type { PersonService } from '../people/person.service.js';
import type {
  AIConsentReader,
  AIGiftResult,
  AIGiftSuggestion,
  AIProvider,
  AIProviderRequest,
  AIProviderResponse,
  AIServiceConfig,
  AIStoryResult,
  AITextResult,
  AITone,
  AIUsageRepository,
} from './ai.types.js';

/**
 * Phase 3 — the only object that may send personal data to a provider.
 *
 * A request is allowed only when all of these hold:
 *  1. AI is configured (a key exists) and the feature flag is on;
 *  2. the user explicitly consented to the current privacy-policy version;
 *  3. the per-minute burst limit and the shared daily request/token budgets
 *     allow it;
 *  4. the person belongs to the user (ownership is checked by the injected
 *     services before any data is read).
 *
 * Only the fields needed for the operation are sent, and only counters — never
 * content — are persisted or logged.
 */

export interface AIServiceDeps {
  provider: AIProvider | null;
  usage: AIUsageRepository;
  consent: AIConsentReader;
  gifts: Pick<GiftService, 'getOverview'>;
  people: Pick<PersonService, 'getForUser'>;
  birthdays: Pick<BirthdayService, 'getOccurrenceForPerson'>;
  config: AIServiceConfig;
  now?: () => Date;
  rateLimiter?: SlidingWindowRateLimiter;
}

/** UTC day is deliberate: the daily budget must be one number per user. */
export function aiUsageDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Rough token estimate for providers that omit usage metadata.
 *
 * Three characters per token is deliberately conservative for Persian: a
 * four-character estimate under-counts many Persian tokens, which would let a
 * free-tier key overspend. Over-counting only makes the daily cap trigger a
 * little earlier.
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3);
}

function isDuplicate(candidate: string, blocked: readonly string[]): boolean {
  const normalized = normalizePersian(candidate);
  if (normalized.length < 2) return false;

  return blocked.some((item) => {
    const value = normalizePersian(item);
    return value.length >= 2 && (value.includes(normalized) || normalized.includes(value));
  });
}

export class AIService {
  private readonly rateLimiter: SlidingWindowRateLimiter;
  private readonly now: () => Date;

  constructor(private readonly deps: AIServiceDeps) {
    this.rateLimiter = deps.rateLimiter ?? new SlidingWindowRateLimiter();
    this.now = deps.now ?? (() => new Date());
  }

  /** False means the operator enabled the flag without configuring a key. */
  get available(): boolean {
    return this.deps.provider !== null;
  }

  get providerName(): string | null {
    return this.deps.provider?.name ?? null;
  }

  /** §5.2 — three ideas for this person, filtered against budget and history. */
  async suggestGifts(userId: string, personId: string): Promise<AIGiftResult> {
    // Ownership and reads happen before any provider call. `getOverview` throws
    // NotFound for a person that belongs to somebody else.
    const overview = await this.deps.gifts.getOverview(userId, personId);
    const upcoming = await this.deps.birthdays.getOccurrenceForPerson(userId, overview.person);

    const prompt = buildGiftPrompt(
      {
        personName: overview.person.name,
        interests: overview.person.interests.map((interest) => interest.title),
        notes: overview.person.notes,
        age: upcoming.age,
        budget: overview.budget,
        history: overview.history.map((gift) => gift.title),
        wishlist: overview.wishlist.map((item) => ({ title: item.title, price: item.price })),
      },
      this.deps.config.maxInputChars,
    );

    const { value: suggestions } = await this.execute(
      userId,
      'gift_suggestions',
      () => this.request(prompt, true),
      parseGiftResponse,
    );

    const blocked = [
      ...overview.history.map((gift) => gift.title),
      ...overview.wishlist.map((item) => item.title),
    ];
    const maxBudget = overview.budget?.max ?? null;

    let droppedOverBudget = 0;
    let droppedDuplicates = 0;
    const fresh: AIGiftSuggestion[] = [];

    for (const suggestion of suggestions) {
      if (isDuplicate(suggestion.title, blocked)) {
        droppedDuplicates += 1;
        continue;
      }
      if (maxBudget !== null && suggestion.estimatedPrice !== null && suggestion.estimatedPrice > maxBudget) {
        droppedOverBudget += 1;
        continue;
      }
      fresh.push(suggestion);
    }

    if (fresh.length === 0) {
      logger.warn(
        {
          event: 'ai.gift.no_match',
          userId,
          personId,
          droppedOverBudget,
          droppedDuplicates,
        },
        'every AI gift suggestion was filtered out',
      );
      throw new AIBudgetError({ droppedOverBudget, droppedDuplicates });
    }

    return {
      personName: overview.person.name,
      budget: overview.budget,
      suggestions: fresh.slice(0, 3),
      droppedOverBudget,
      droppedDuplicates,
    };
  }

  /** §5.3 — a personalized birthday message in one of the five tones. */
  async generateBirthdayMessage(
    userId: string,
    personId: string,
    tone: AITone,
  ): Promise<AITextResult> {
    const person = await this.deps.people.getForUser(userId, personId);
    const upcoming = await this.deps.birthdays.getOccurrenceForPerson(userId, person);

    const prompt = buildBirthdayMessagePrompt(
      {
        personName: person.name,
        age: upcoming.age,
        interests: person.interests.map((interest) => interest.title),
        notes: person.notes,
        tone,
      },
      this.deps.config.maxInputChars,
    );

    const { value, model } = await this.execute(
      userId,
      'birthday_message',
      () => this.request(prompt, false),
      cleanGeneratedMessage,
    );

    return { text: value, model };
  }

  /** §5.4 — story text, Telegram status and a post caption. */
  async generateStoryCaption(userId: string, personId: string): Promise<AIStoryResult> {
    const person = await this.deps.people.getForUser(userId, personId);
    const upcoming = await this.deps.birthdays.getOccurrenceForPerson(userId, person);

    const prompt = buildStoryCaptionPrompt(
      {
        personName: person.name,
        age: upcoming.age,
        interests: person.interests.map((interest) => interest.title),
        notes: person.notes,
      },
      this.deps.config.maxInputChars,
    );

    const { value, model } = await this.execute(
      userId,
      'story_caption',
      () => this.request(prompt, true),
      parseStoryResponse,
    );

    return { ...value, model };
  }

  private request(
    prompt: { system: string; user: string },
    json: boolean,
  ): AIProviderRequest {
    return {
      system: prompt.system,
      user: prompt.user,
      maxOutputTokens: this.deps.config.maxOutputTokens,
      timeoutMs: this.deps.config.timeoutMs,
      json,
    };
  }

  private async execute<T>(
    userId: string,
    operation: 'gift_suggestions' | 'birthday_message' | 'story_caption',
    buildRequest: () => AIProviderRequest,
    parse: (text: string) => T,
  ): Promise<{ value: T; model: string }> {
    const provider = this.deps.provider;
    if (!provider) throw new AINotConfiguredError();

    await this.assertConsent(userId);

    const now = this.now();
    const rate = this.rateLimiter.consume(
      userId,
      this.deps.config.requestsPerMinute,
      now.getTime(),
    );
    if (!rate.allowed) {
      throw new AIQuotaExceededError('minute', rate.retryAfterSeconds);
    }

    const day = aiUsageDay(now);
    const allowed = await this.deps.usage.consumeRequest({
      userId,
      day,
      requestLimit: this.deps.config.requestsPerDay,
      tokenLimit: this.deps.config.tokensPerDay,
    });
    if (!allowed) {
      throw new AIQuotaExceededError('day');
    }

    const startedAt = Date.now();
    let response: AIProviderResponse | undefined;

    try {
      const request = buildRequest();
      const completed = await provider.complete(request);
      response = completed;

      const inputTokens =
        completed.inputTokens ?? estimateTokens(`${request.system}\n${request.user}`);
      const outputTokens = completed.outputTokens ?? estimateTokens(completed.text);

      // Token counters are best-effort: a counter write must not hide an answer
      // the user has already paid for. The daily request cap still applies.
      await this.deps.usage
        .recordTokens(userId, day, inputTokens, outputTokens)
        .catch((error: unknown) => {
          logger.warn(
            { event: 'ai.usage.record_failed', userId, err: toError(error) },
            'could not record AI token usage',
          );
        });

      const value = parse(completed.text);

      logger.info(
        {
          event: 'ai.request',
          operation,
          userId,
          provider: provider.name,
          model: completed.model,
          durationMs: Date.now() - startedAt,
          inputTokens,
          outputTokens,
        },
        'AI request completed',
      );

      return { value, model: completed.model };
    } catch (error) {
      logger.warn(
        {
          event: 'ai.request.failed',
          operation,
          userId,
          provider: provider.name,
          durationMs: Date.now() - startedAt,
          errorCode:
            error instanceof AIProviderError
              ? error.code
              : typeof error === 'object' && error !== null && 'code' in error
                ? String(error.code)
                : 'internal',
          inputTokens: response?.inputTokens ?? null,
          outputTokens: response?.outputTokens ?? null,
          err: toError(error),
        },
        'AI request failed',
      );

      if (error instanceof AIProviderError) {
        throw new AIUnavailableError('AI provider request failed', error);
      }
      throw error;
    }
  }

  private async assertConsent(userId: string): Promise<void> {
    const consent = await this.deps.consent.get(userId);
    if (
      consent.aiConsentAt === null ||
      consent.aiConsentVersion !== this.deps.config.consentVersion
    ) {
      throw new AIConsentRequiredError({ userId });
    }
  }
}
