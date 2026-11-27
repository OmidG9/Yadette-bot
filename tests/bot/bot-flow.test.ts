import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Update } from 'grammy/types';
import { createBot } from '../../src/bot/bot.js';
import { featureFlags } from '../../src/config/feature-flags.js';
import { env } from '../../src/config/env.js';
import { UserService } from '../../src/modules/users/user.service.js';
import { PersonService } from '../../src/modules/people/person.service.js';
import { BirthdayService } from '../../src/modules/birthdays/birthday.service.js';
import { ReminderService } from '../../src/modules/reminders/reminder.service.js';
import { SettingsService } from '../../src/modules/settings/settings.service.js';
import { HealthService } from '../../src/modules/health/health.service.js';
import { PlanService } from '../../src/modules/billing/plan.service.js';
import { PaymentService } from '../../src/modules/billing/payment.service.js';
import { CalendarExportService } from '../../src/modules/birthdays/calendar-export.service.js';
import { CalendarFeedService } from '../../src/modules/birthdays/calendar-feed.js';
import { GiftService } from '../../src/modules/gifts/gift.service.js';
import { AnalyticsService } from '../../src/modules/analytics/analytics.service.js';
import { FakeAnalyticsRepository } from '../helpers/fake-analytics.repository.js';
import { GroupService } from '../../src/modules/groups/group.service.js';
import { GroupPoolService } from '../../src/modules/groups/group-pool.service.js';
import { PlannerService } from '../../src/modules/planner/planner.service.js';
import { PersonalizationService } from '../../src/modules/personalization/personalization.service.js';
import { AIService } from '../../src/modules/ai/ai.service.js';
import { FakeAIUsageRepository } from '../helpers/fake-ai.repository.js';
import { FakeGroupRepository } from '../helpers/fake-group.repository.js';
import { FakeGroupPoolRepository } from '../helpers/fake-group-pool.repository.js';
import { FakePlannerRepository } from '../helpers/fake-planner.repository.js';
import { FakePersonalizationRepository } from '../helpers/fake-personalization.repository.js';
import { FakeGiftRepository } from '../helpers/fake-gift.repository.js';
import { FakePersonRepository } from '../helpers/fake-person.repository.js';
import {
  FakeBillingRepository,
  FakeReminderRepository,
  FakeUserRepository,
  fakeUser,
} from '../helpers/fakes.js';
import type { FlowState, FlowStore } from '../../src/bot/conversations/flow.store.js';
import type {
  SettingsRepository,
  UserSettings,
} from '../../src/modules/settings/settings.repository.js';
import type { Services } from '../../src/container.js';
import type { AIProvider, AIProviderRequest } from '../../src/modules/ai/ai.types.js';
import {
  aiActionCallback,
  aiConsentAnswerCallback,
  aiConsentCallback,
  aiMenuCallback,
  aiToneCallback,
  calendarExportCallback,
  calendarMonthCallback,
  datesAddCallback,
  addInterestCallback,
  flowBackCallback,
  giftActionCallback,
  navCallback,
  parseCallbackData,
  personCallback,
  paymentCreateCallback,
  planBuyCallback,
  planViewCallback,
  settingsAiCallback,
  snoozeAskCallback,
  snoozeDoCallback,
} from '../../src/bot/callbacks/data.js';
import { t } from '../../src/shared/i18n/index.js';

/**
 * Roadmap §19 asks for a "Bot Flow" test layer, and §3.7 item 8 for complete
 * tests of the new features. Everything here therefore goes through
 * `bot.handleUpdate`, not a handler called directly.
 *
 * The difference matters: a handler test proves the handler works, while these
 * prove the button actually reaches it. The bugs this catches are the ones that
 * only exist between the layers — a callback kind the parser rejects, a flow that
 * was never registered on the bot, a keyboard that renders a payload the
 * dispatcher does not know.
 */

/** 18 Mehr 1405 — the day `Sara`'s seeded birthday falls on. */
const TODAY = new Date('2026-10-10T06:00:00.000Z');

const CHAT = { id: 7, type: 'private' as const };
const FROM = { id: 100200300, is_bot: false as const, first_name: 'Sara' };

interface ApiCall {
  method: string;
  payload: Record<string, unknown>;
}

interface Button {
  text: string;
  callback_data?: string;
  url?: string;
}

/** A Telegram server that records what the bot sent instead of sending it. */
function telegramFake(chatMemberStatus = 'administrator'): {
  fetch: typeof fetch;
  calls: ApiCall[];
  clear: () => void;
  lastText: () => string;
  lastButtons: () => Button[];
} {
  const calls: ApiCall[] = [];
  let nextMessageId = 500;

  const fetchImpl = (async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = url.split('/').pop() ?? '';
    const body = init?.body;
    const payload = (typeof body === 'string' && body.length > 0 ? JSON.parse(body) : {}) as Record<
      string,
      unknown
    >;
    calls.push({ method, payload });

    const results: Record<string, unknown> = {
      getMe: {
        id: 42,
        is_bot: true,
        first_name: 'Yadette',
        username: 'yadetteBot',
        can_join_groups: false,
        can_read_all_group_messages: false,
        supports_inline_queries: false,
      },
      sendMessage: {
        message_id: (nextMessageId += 1),
        date: 0,
        chat: { id: Number(payload.chat_id ?? 0), type: 'private' },
        text: payload.text,
      },
      editMessageText: {
        message_id: Number(payload.message_id ?? 0),
        edit_date: 0,
        chat: { id: Number(payload.chat_id ?? 0), type: 'private' },
        text: payload.text,
      },
      answerCallbackQuery: true,
      setMyCommands: true,
      getChatMember: {
        status: chatMemberStatus,
        user: { id: FROM.id, is_bot: false, first_name: 'Sara' },
      },
    };

    const result = Object.prototype.hasOwnProperty.call(results, method) ? results[method] : true;
    return new Response(JSON.stringify({ ok: true, result }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  /** Text of the last message the bot posted or rewrote. */
  const lastText = (): string => {
    for (let index = calls.length - 1; index >= 0; index -= 1) {
      const call = calls[index];
      if (call && (call.method === 'sendMessage' || call.method === 'editMessageText')) {
        return typeof call.payload.text === 'string' ? call.payload.text : '';
      }
    }
    return '';
  };

  const lastButtons = (): Button[] => {
    for (let index = calls.length - 1; index >= 0; index -= 1) {
      const call = calls[index];
      if (!call || (call.method !== 'sendMessage' && call.method !== 'editMessageText')) continue;
      const markup = call.payload.reply_markup as { inline_keyboard: Button[][] } | undefined;
      if (markup?.inline_keyboard) return markup.inline_keyboard.flat();
    }
    return [];
  };

  return { fetch: fetchImpl, calls, clear: () => void (calls.length = 0), lastText, lastButtons };
}

class MemoryFlowStore implements FlowStore {
  private states = new Map<string, FlowState>();

  async get(userId: string): Promise<FlowState | null> {
    return this.states.get(userId) ?? null;
  }

  async save(state: FlowState): Promise<void> {
    this.states.set(state.userId, state);
  }

  async clear(userId: string): Promise<void> {
    this.states.delete(userId);
  }

  /** Test helper: the state a flow left behind, if any. */
  peek(userId: string): FlowState | null {
    return this.states.get(userId) ?? null;
  }
}

class MemorySettingsRepository implements SettingsRepository {
  private rows = new Map<string, UserSettings>();

  async findSettings(userId: string): Promise<UserSettings | null> {
    return this.rows.get(userId) ?? null;
  }

  async updateSettings(userId: string, input: Partial<UserSettings>): Promise<UserSettings> {
    const next: UserSettings = {
      timezone: 'Asia/Tehran',
      language: 'fa',
      reminderEnabled: true,
      aiConsentAt: null,
      aiConsentVersion: null,
      ...this.rows.get(userId),
      ...input,
    };
    this.rows.set(userId, next);
    return next;
  }
}

let updateSeq = 0;

function messageUpdate(text: string): Update {
  updateSeq += 1;
  const commandLength = text.startsWith('/') ? (text.split(' ')[0] ?? text).length : 0;
  return {
    update_id: updateSeq,
    message: {
      message_id: updateSeq,
      date: 0,
      chat: CHAT,
      from: FROM,
      text,
      // Real Telegram marks commands with this entity; grammY's `bot.command`
      // matches on it, so a synthetic "/start" without it is not a command.
      ...(commandLength > 0
        ? { entities: [{ type: 'bot_command' as const, offset: 0, length: commandLength }] }
        : {}),
    },
  } as Update;
}

/** A message sent in a group, where the private user hydration must not run. */
function groupMessageUpdate(
  text: string,
  chatId = -1001234567890,
  from: typeof FROM | { id: number; is_bot: false; first_name: string } = FROM,
): Update {
  updateSeq += 1;
  return {
    update_id: updateSeq,
    message: {
      message_id: updateSeq,
      date: 0,
      chat: { id: chatId, type: 'supergroup', title: 'گروه خانواده' },
      from,
      text,
    },
  };
}

/** A tap on an inline button, carrying the id of the message it sits on. */
function callbackUpdate(data: string, messageId = 900): Update {
  updateSeq += 1;
  return {
    update_id: updateSeq,
    callback_query: {
      id: String(updateSeq),
      from: FROM,
      chat_instance: 'ci',
      data,
      message: { message_id: messageId, date: 0, chat: CHAT },
    },
  } as Update;
}

async function buildBot(options?: {
  calendarFeed?: CalendarFeedService;
  analytics?: AnalyticsService;
  chatMemberStatus?: string;
  aiProvider?: AIProvider;
}): Promise<{
  bot: ReturnType<typeof createBot>;
  telegram: ReturnType<typeof telegramFake>;
  people: FakePersonRepository;
  reminders: FakeReminderRepository;
  billing: FakeBillingRepository;
  plans: PlanService;
  flowStore: MemoryFlowStore;
  aiUsage: FakeAIUsageRepository;
  personalization: FakePersonalizationRepository;
}> {
  const people = new FakePersonRepository();
  const users = new FakeUserRepository([fakeUser()]);
  const reminders = new FakeReminderRepository();
  const billing = new FakeBillingRepository();
  const plans = new PlanService(billing);
  const flowStore = new MemoryFlowStore();
  const personalizationRepository = new FakePersonalizationRepository();
  const personService = new PersonService(people, undefined, plans, personalizationRepository);
  const groupService = new GroupService(new FakeGroupRepository(), 'Asia/Tehran');
  const settingsService = new SettingsService(new MemorySettingsRepository());
  // The real hydrate middleware always finds a User row with settings; seed the
  // in-memory equivalent so a settings read is not a NotFound in tests.
  await settingsService.setRemindersEnabled('user1', true);
  const birthdayService = new BirthdayService(people, users);
  const giftService = new GiftService(new FakeGiftRepository(), personService);
  const personalizationService = new PersonalizationService(
    personalizationRepository,
    personService,
    giftService,
  );
  const aiUsage = new FakeAIUsageRepository();

  const aiService = new AIService({
    provider: options?.aiProvider ?? null,
    usage: aiUsage,
    consent: {
      get: async (userId) => {
        const current = await settingsService.get(userId);
        return {
          aiConsentAt: current.aiConsentAt ?? null,
          aiConsentVersion: current.aiConsentVersion ?? null,
        };
      },
    },
    gifts: giftService,
    people: personService,
    birthdays: birthdayService,
    config: {
      requestsPerMinute: 5,
      requestsPerDay: 20,
      tokensPerDay: 50_000,
      maxInputChars: 6_000,
      maxOutputTokens: 500,
      timeoutMs: 20_000,
      consentVersion: env.AI_CONSENT_VERSION,
    },
  });

  const services: Services = {
    users: new UserService(users, 'Asia/Tehran'),
    persons: personService,
    birthdays: birthdayService,
    reminders: new ReminderService(reminders, users),
    settings: settingsService,
    health: new HealthService({ ping: async () => 1 }),
    plans,
    payments: new PaymentService(billing, fetch, 'sandbox'),
    calendar: new CalendarExportService(people, users),
    calendarFeed: options?.calendarFeed ?? new CalendarFeedService(null),
    gifts: giftService,
    analytics: options?.analytics ?? new AnalyticsService(null, 'test-secret'),
    groups: groupService,
    groupPools: new GroupPoolService(new FakeGroupPoolRepository(), groupService),
    planner: new PlannerService(new FakePlannerRepository(), personService),
    personalization: personalizationService,
    ai: aiService,
  };

  const telegram = telegramFake(options?.chatMemberStatus);
  const bot = createBot({
    token: 'test-token',
    services,
    flowStore,
    client: { fetch: telegram.fetch },
  });
  // `ctx.me` is read by the nav handlers, so the bot has to know itself first.
  await bot.init();

  return {
    bot,
    telegram,
    people,
    reminders,
    billing,
    plans,
    flowStore,
    aiUsage,
    personalization: personalizationRepository,
  };
}

/** A person whose birthday is today, so they land in the «🔴 امروز» bucket. */
async function seedBirthdayToday(people: FakePersonRepository): Promise<void> {
  await people.create({
    userId: 'user1',
    name: 'یاسمن',
    birthMonth: 7,
    birthDay: 18,
    birthYear: null,
    reminderDays: [7, 3, 1, 0],
  });
}

describe('the dashboard button reaches the dashboard', () => {
  beforeEach(() => {
    // Only Date is faked: grammY awaits real promises internally, and faking the
    // timer queue would deadlock the update pipeline instead of fixing it.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders the urgency buckets instead of the old flat list', async () => {
    const { bot, telegram, people } = await buildBot();
    await seedBirthdayToday(people);

    await bot.handleUpdate(callbackUpdate(navCallback('dashboard')));

    const text = telegram.lastText();
    expect(text).toContain('تولدهای نزدیک');
    expect(text).toContain('🔴 امروز');
    expect(text).toContain('یاسمن');
  });

  it('keeps the section buttons on the dashboard, so it is not a dead end', async () => {
    const { bot, telegram, people } = await buildBot();
    await seedBirthdayToday(people);

    await bot.handleUpdate(callbackUpdate(navCallback('dashboard')));

    expect(telegram.lastButtons().map((button) => button.text)).toEqual(
      expect.arrayContaining(['🔎 جستجو', '📅 تقویم', '⚙️ تنظیمات']),
    );
  });

  /**
   * A user with nobody saved has no buckets to show, so the screen has to say how
   * to start rather than render three empty headings.
   */
  it('tells a user with no people how to add the first one', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('dashboard')));

    expect(telegram.lastText()).toContain('هنوز کسی ثبت نکردی');
  });

  /**
   * Roadmap §17: a flag is checked where the UI is built. Even so the handler
   * refuses, so a stale inline button from the chat history cannot resurrect a
   * feature somebody switched off.
   */
  it('refuses the dashboard when the feature is switched off', async () => {
    const { bot, telegram, people } = await buildBot();
    await seedBirthdayToday(people);
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((name) => name !== 'dashboard');

    await bot.handleUpdate(callbackUpdate(navCallback('dashboard')));

    expect(telegram.lastText()).not.toContain('تولدهای نزدیک');
    expect(telegram.lastText()).toContain(t('errors.invalidInput', 'fa'));
  });
});

describe('the calendar pages through months', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows the current Jalali month with the birthdays in it', async () => {
    const { bot, telegram, people } = await buildBot();
    await seedBirthdayToday(people);

    await bot.handleUpdate(callbackUpdate(navCallback('calendar')));

    const text = telegram.lastText();
    expect(text).toContain('تقویم تولدها');
    expect(text).toContain('مهر');
    expect(text).toContain('یاسمن');
  });

  /**
   * The regression this guards: paging used to be relative, so pressing «بعدی»
   * three times landed back on the first month.
   */
  it('moves to an absolute month and does not wrap back to the start', async () => {
    const { bot, telegram, people } = await buildBot();
    await seedBirthdayToday(people);

    await bot.handleUpdate(callbackUpdate(navCallback('calendar')));
    telegram.clear();

    // Water = 8, Azar = 9, Dey = 10. Three taps forward must land three months
    // on: relative paging wrapped back to Mehr after the eleventh tap.
    for (const [month, expected] of [
      [8, 'آبان'],
      [9, 'آذر'],
      [10, 'دی'],
    ] as const) {
      await bot.handleUpdate(callbackUpdate(calendarMonthCallback(1405, month)));
      expect(telegram.lastText()).toContain(expected);
    }
  });

  it('every paging button carries a payload the dispatcher accepts', async () => {
    const { bot, telegram, people } = await buildBot();
    await seedBirthdayToday(people);

    await bot.handleUpdate(callbackUpdate(navCallback('calendar')));

    const payloads = telegram
      .lastButtons()
      .flatMap((button) => (button.callback_data ? [button.callback_data] : []));
    expect(payloads.length).toBeGreaterThan(0);
    expect(payloads).toEqual(
      expect.arrayContaining([calendarMonthCallback(1405, 8), navCallback('menu')]),
    );
  });

  it('shows an empty month rather than a broken heading', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(callbackUpdate(calendarMonthCallback(1405, 1)));

    expect(telegram.lastText()).toContain('این ماه تولدی ثبت نشده');
  });

  it('refuses the calendar when the feature is switched off', async () => {
    const { bot, telegram } = await buildBot();
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((name) => name !== 'calendar');

    await bot.handleUpdate(callbackUpdate(navCallback('calendar')));

    expect(telegram.lastText()).toContain(t('errors.invalidInput', 'fa'));
  });
});

describe('search runs as a conversation', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /**
   * The whole journey in one test: the 🔎 button, the prompt, the typed query and
   * the results. Splitting it hides exactly the wiring bug this is looking for —
   * a flow that was never registered would still pass a test that calls the step
   * handler directly.
   */
  it('opens a prompt, accepts a typed query and renders matches', async () => {
    const { bot, telegram, people, flowStore } = await buildBot();
    await seedBirthdayToday(people);

    await bot.handleUpdate(callbackUpdate(navCallback('search')));
    expect(telegram.lastText()).toContain('جستجوی افراد');
    expect(flowStore.peek('user1')?.flow).toBe('search');

    await bot.handleUpdate(messageUpdate('یاسمن'));

    expect(telegram.lastText()).toContain('یاسمن');
    expect(telegram.lastText()).toContain('نتیجه');
    // The flow ends on results, so the next message is not swallowed as a query.
    expect(flowStore.peek('user1')).toBeNull();
  });

  it('finds a person by their note, not only by name', async () => {
    const { bot, telegram, people } = await buildBot();
    await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 12,
      birthDay: 3,
      birthYear: null,
      notes: 'عاشق کتاب فروشی',
    });

    await bot.handleUpdate(callbackUpdate(navCallback('search')));
    await bot.handleUpdate(messageUpdate('فروشی'));

    expect(telegram.lastText()).toContain('سارا');
  });

  it('matches across the two keyboard spellings of the same word', async () => {
    const { bot, telegram, people } = await buildBot();
    await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 12,
      birthDay: 3,
      birthYear: null,
      interests: ['کتاب'],
    });

    await bot.handleUpdate(callbackUpdate(navCallback('search')));
    await bot.handleUpdate(messageUpdate('كتاب'));

    expect(telegram.lastText()).toContain('سارا');
  });

  /**
   * A query too short to match is the one case that keeps the flow open: there is
   * nothing else the user could have meant, so swallowing it would look like the
   * bot ignored them.
   */
  it('asks for more characters and stays in the flow', async () => {
    const { bot, telegram, flowStore } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('search')));
    telegram.clear();
    await bot.handleUpdate(messageUpdate('م'));

    expect(telegram.lastText()).toContain('حداقل');
    expect(flowStore.peek('user1')?.step).toBe('query');
  });

  it('says so when nothing matches, and still ends the flow', async () => {
    const { bot, telegram, flowStore } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('search')));
    await bot.handleUpdate(messageUpdate('ناموجود'));

    expect(telegram.lastText()).toContain('پیدا نشد');
    expect(flowStore.peek('user1')).toBeNull();
  });

  it('offers the dashboard again when a search finds nothing', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('search')));
    await bot.handleUpdate(messageUpdate('ناموجود'));

    // listKeyboard([]) is empty, so the way out is the message body itself.
    expect(telegram.lastText()).toContain('همین‌جا اضافه‌اش کن');
  });

  it('refuses search when the feature is switched off', async () => {
    const { bot, telegram, flowStore } = await buildBot();
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((name) => name !== 'search');

    await bot.handleUpdate(callbackUpdate(navCallback('search')));

    expect(telegram.lastText()).toContain(t('errors.invalidInput', 'fa'));
    expect(flowStore.peek('user1')).toBeNull();
  });
});

describe('the snooze buttons on a delivered reminder', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** A notification that was actually delivered, so it can be snoozed. */
  async function seedDeliveredReminder(reminders: FakeReminderRepository): Promise<string> {
    const log = await reminders.claimNotification({
      userId: 'user1',
      personId: 'person1',
      birthdayYear: 1405,
      daysBefore: 7,
    });
    await reminders.markSent(log!.id, new Date());
    return log!.id;
  }

  it('opens the offset chooser from the snooze button', async () => {
    const { bot, telegram, reminders } = await buildBot();
    const deliveryId = await seedDeliveredReminder(reminders);

    await bot.handleUpdate(callbackUpdate(snoozeAskCallback(deliveryId)));

    expect(telegram.lastText()).toBe(t('snooze.prompt', 'fa'));

    const buttons = telegram.lastButtons();
    expect(buttons.map((button) => button.text)).toEqual([
      '⏰ فردا یادآوری کن',
      '۳ روز دیگه یادآوری کن',
      '۷ روز دیگه یادآوری کن',
      '✖️ بستن',
    ]);

    // A button whose payload the parser rejects is a button that does nothing.
    for (const button of buttons) {
      expect(parseCallbackData(button.callback_data), button.callback_data).not.toBeNull();
    }
  });

  it('records the snooze the user picked', async () => {
    const { bot, telegram, reminders } = await buildBot();
    const deliveryId = await seedDeliveredReminder(reminders);

    await bot.handleUpdate(callbackUpdate(snoozeDoCallback(deliveryId, 3)));

    expect(reminders.snoozeCount()).toBe(1);
    expect(telegram.lastText()).toContain('یادت میارم');
  });

  /**
   * Callback data is attacker controlled and the parser only bounds `days` to
   * 0..365, so a 99-day snooze parses fine. The handler is the only thing that
   * knows which offsets the product offers.
   */
  it('refuses an offset the product never offered', async () => {
    const { bot, telegram, reminders } = await buildBot();
    const deliveryId = await seedDeliveredReminder(reminders);

    await bot.handleUpdate(callbackUpdate(snoozeDoCallback(deliveryId, 99)));

    expect(reminders.snoozeCount()).toBe(0);
    expect(telegram.lastText()).toContain(t('errors.invalidInput', 'fa'));
  });

  /**
   * Beyond the parser's own bound the payload never reaches a handler at all, so
   * nothing is answered — a stale button in the chat history must not turn into a
   * message that looks like the bot understood it.
   */
  it('drops an out-of-range offset without answering at all', async () => {
    const { bot, telegram, reminders } = await buildBot();
    const deliveryId = await seedDeliveredReminder(reminders);

    await bot.handleUpdate(callbackUpdate(snoozeDoCallback(deliveryId, 400)));

    expect(reminders.snoozeCount()).toBe(0);
    expect(telegram.calls.some((call) => call.method === 'sendMessage')).toBe(false);
    // The spinner still has to stop, or the button hangs forever.
    expect(telegram.calls.some((call) => call.method === 'answerCallbackQuery')).toBe(true);
  });

  /**
   * The delivery id is a database id, so it is guessable in principle. A delivery
   * belonging to another user must be indistinguishable from one that does not
   * exist.
   */
  it('will not snooze a reminder that belongs to somebody else', async () => {
    const { bot, telegram, reminders } = await buildBot();
    await reminders.claimNotification({
      userId: 'someoneElse',
      personId: 'person9',
      birthdayYear: 1405,
      daysBefore: 7,
    });

    await bot.handleUpdate(callbackUpdate(snoozeDoCallback('log1', 3)));

    expect(reminders.snoozeCount()).toBe(0);
    expect(telegram.lastText()).toContain('اعتبار نداره');
  });

  /**
   * A button can outlive the row it points at. Answering with a shrug the user
   * can act on beats a button that silently does nothing.
   */
  it('explains a button whose delivery no longer exists', async () => {
    const { bot, telegram, reminders } = await buildBot();

    await bot.handleUpdate(callbackUpdate(snoozeAskCallback('log404')));

    expect(telegram.lastText()).toBe(t('snooze.expired', 'fa'));
    expect(reminders.snoozeCount()).toBe(0);
  });

  it('re-snoozing the same delivery replaces the row instead of stacking', async () => {
    const { bot, reminders } = await buildBot();
    const deliveryId = await seedDeliveredReminder(reminders);

    await bot.handleUpdate(callbackUpdate(snoozeDoCallback(deliveryId, 1)));
    await bot.handleUpdate(callbackUpdate(snoozeDoCallback(deliveryId, 7)));

    // One pending delivery, not two: a second row would send a second reminder.
    expect(reminders.snoozeCount()).toBe(1);
  });

  it('leaves no snooze button behind when the feature is switched off', async () => {
    const { bot, telegram, reminders } = await buildBot();
    const deliveryId = await seedDeliveredReminder(reminders);
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((name) => name !== 'snooze');

    await bot.handleUpdate(callbackUpdate(snoozeAskCallback(deliveryId)));

    expect(telegram.lastText()).toContain(t('errors.invalidInput', 'fa'));
    expect(telegram.lastButtons()).toEqual([]);
    expect(reminders.snoozeCount()).toBe(0);
  });
});

describe('navigating away from an open flow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /**
   * Inline navigation is not a reply-keyboard label, so the flow middleware
   * cannot detect it. Without clearing here, the next typed message would be
   * stored as the answer to a question the user navigated away from.
   */
  it('drops the conversation when a nav button opens another section', async () => {
    const { bot, flowStore } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('add')));
    expect(flowStore.peek('user1')?.flow).toBe('add-person');

    await bot.handleUpdate(callbackUpdate(navCallback('upcoming')));
    expect(flowStore.peek('user1')).toBeNull();
  });

  it('drops the conversation when a command is used', async () => {
    const { bot, flowStore } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('add')));
    await bot.handleUpdate(messageUpdate('/help'));

    expect(flowStore.peek('user1')).toBeNull();
  });
});

describe('a birth year that has not happened yet', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('refuses a typed future year and keeps the picker usable', async () => {
    const { bot, telegram, flowStore } = await buildBot();

    await bot.handleUpdate(callbackUpdate(navCallback('add')));
    await bot.handleUpdate(messageUpdate('سارا'));
    await bot.handleUpdate(messageUpdate('۱۸ مهر ۱۵۰۰'));

    expect(telegram.lastText()).toContain(t('picker.futureYear', 'fa'));
    expect(flowStore.peek('user1')?.step).toBe('birthday');
    expect(telegram.lastButtons().length).toBeGreaterThan(0);

    // The year grid must be backed by the same 18 Mehr it draws, or this tap
    // lands on an empty pick and silently reopens the month screen.
    await bot.handleUpdate(callbackUpdate('bd:y:1380'));

    expect(flowStore.peek('user1')?.step).toBe('interests');
    expect(telegram.lastText()).toContain('چی دوست داره');
  });
});

describe('adding a person', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** Nav → name → the four picker/step answers → save. */
  async function startWithName(bot: ReturnType<typeof createBot>): Promise<void> {
    await bot.handleUpdate(callbackUpdate(navCallback('add')));
    await bot.handleUpdate(messageUpdate('سارا'));
  }

  async function finishOptionalSteps(bot: ReturnType<typeof createBot>): Promise<void> {
    await bot.handleUpdate(messageUpdate('-'));
    await bot.handleUpdate(messageUpdate('-'));
    await bot.handleUpdate(callbackUpdate('flow:person:save'));
  }

  /**
   * The state is saved by the middleware after a typed answer. Navigating from
   * inside the handler was silently overwritten, so the interests screen was on
   * screen while the flow still believed it was waiting for a birthday.
   */
  it('moves on after a typed date instead of staying on the birthday step', async () => {
    const { bot, telegram, people, flowStore } = await buildBot();
    await startWithName(bot);

    await bot.handleUpdate(messageUpdate('۱۸ مهر ۱۳۸۰'));

    expect(flowStore.peek('user1')?.step).toBe('interests');
    expect(telegram.lastText()).toContain('چی دوست داره');

    await finishOptionalSteps(bot);

    const [person] = await people.findAllForUser('user1');
    expect(person).toMatchObject({ name: 'سارا', birthMonth: 7, birthDay: 18, birthYear: 1380 });
  });

  /** The first six Jalali months have 31 days, and the picker offers them. */
  it('saves a birthday on the 31st of a 31-day month', async () => {
    const { bot, people } = await buildBot();
    await startWithName(bot);

    await bot.handleUpdate(callbackUpdate('bd:m:1'));
    await bot.handleUpdate(callbackUpdate('bd:d:31'));
    await bot.handleUpdate(callbackUpdate('bd:ny'));
    await finishOptionalSteps(bot);

    const [person] = await people.findAllForUser('user1');
    expect(person).toMatchObject({ birthMonth: 1, birthDay: 31, birthYear: null });
  });

  /** «⏮ قبلی» is the previous answer, not a reset button. */
  it('reopens the picked date and its year page when walking back', async () => {
    const { bot, telegram, flowStore } = await buildBot();
    await startWithName(bot);

    await bot.handleUpdate(callbackUpdate('bd:m:7'));
    await bot.handleUpdate(callbackUpdate('bd:d:18'));
    await bot.handleUpdate(callbackUpdate('bd:y:1330'));
    expect(flowStore.peek('user1')?.step).toBe('interests');

    await bot.handleUpdate(callbackUpdate(flowBackCallback()));

    expect(flowStore.peek('user1')?.step).toBe('birthday');
    expect(telegram.lastText()).toContain('مهر');

    // 1330 is far from the default page (today - 25), so this button only
    // exists if the grid opened on the page that contains the stored year.
    const payloads = telegram
      .lastButtons()
      .flatMap((button) => (button.callback_data ? [button.callback_data] : []));
    expect(payloads).toContain('bd:y:1330');

    await bot.handleUpdate(callbackUpdate('bd:y:1330'));
    expect(flowStore.peek('user1')?.step).toBe('interests');
  });

  /** Chips and typing both answer the question; one must not erase the other. */
  it('keeps tapped interests when more are typed', async () => {
    const { bot, people } = await buildBot();
    await startWithName(bot);

    await bot.handleUpdate(callbackUpdate('bd:m:7'));
    await bot.handleUpdate(callbackUpdate('bd:d:18'));
    await bot.handleUpdate(callbackUpdate('bd:ny'));
    await bot.handleUpdate(callbackUpdate('qp:interest:0'));
    await bot.handleUpdate(messageUpdate('قهوه'));
    await finishOptionalSteps(bot);

    const [person] = await people.findAllForUser('user1');
    expect(person?.interests.map((interest) => interest.title)).toEqual(
      expect.arrayContaining(['فوتبال', 'قهوه']),
    );
  });
});

describe('the gift screen', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows ideas and collects a wishlist, budget and gift history', async () => {
    const { bot, telegram, people, flowStore } = await buildBot();
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
      interests: ['گیم'],
    });

    await bot.handleUpdate(callbackUpdate(personCallback('gifts', person.id)));

    expect(telegram.lastText()).toContain('هدیه‌های سارا');
    expect(telegram.lastText()).toContain('گیفت کارت فروشگاه بازی');
    expect(telegram.lastText()).toContain('هنوز چیزی به ویشلیست اضافه نشده');

    await bot.handleUpdate(callbackUpdate(giftActionCallback('wishlist', person.id)));
    expect(flowStore.peek('user1')?.flow).toBe('gift');
    await bot.handleUpdate(messageUpdate('کتاب | ۵۰۰۰۰۰'));

    expect(flowStore.peek('user1')).toBeNull();
    expect(telegram.lastText()).toContain('به ویشلیست اضافه شد');
    expect(telegram.lastText()).toContain('۵۰۰٬۰۰۰');

    await bot.handleUpdate(callbackUpdate(giftActionCallback('budget', person.id)));
    await bot.handleUpdate(messageUpdate('۵۰۰۰۰۰-۲۰۰۰۰۰۰'));
    expect(telegram.lastText()).toContain('۵۰۰٬۰۰۰ تا ۲٬۰۰۰٬۰۰۰ تومان');

    await bot.handleUpdate(callbackUpdate(giftActionCallback('add', person.id)));
    await bot.handleUpdate(messageUpdate('کتاب | ۱۴۰۴ | خوب بود'));
    expect(telegram.lastText()).toContain('تاریخچه هدیه');
    expect(telegram.lastText()).toContain('۱۴۰۴ — کتاب');
    expect(telegram.lastText()).toContain('خوب بود');

    const removeButton = telegram
      .lastButtons()
      .find((button) => button.callback_data?.startsWith('gift:del:'));
    expect(removeButton?.callback_data).toBeTruthy();

    await bot.handleUpdate(callbackUpdate(removeButton!.callback_data!));
    expect(telegram.lastText()).toContain('از ویشلیست حذف شد');
    expect(telegram.lastText()).not.toContain('۵۰۰٬۰۰۰ تومان');
  });

  it('keeps the flow open when the answer is invalid', async () => {
    const { bot, telegram, people, flowStore } = await buildBot();
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
    });

    await bot.handleUpdate(callbackUpdate(giftActionCallback('wishlist', person.id)));
    await bot.handleUpdate(messageUpdate('   '));

    expect(flowStore.peek('user1')?.flow).toBe('gift');
    expect(telegram.lastText()).toContain('اسم هدیه رو نشناختم');
  });
});

describe('group birthdays', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    // The local `.env` may still have GROUPS_ENABLED=false; these tests are
    // about the group behaviour itself, not the operator's rollout flag.
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((name) => name === 'groups');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('adds a public birthday to the group list and toggles announcements', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(groupMessageUpdate('/group add رضا | ۱۸ مهر ۱۳۸۰'));

    expect(telegram.lastText()).toContain('تولدهای گروه خانواده');
    expect(telegram.lastText()).toContain('رضا');
    expect(telegram.lastText()).toContain('۱۸ مهر ۱۳۸۰');

    await bot.handleUpdate(groupMessageUpdate('/group on'));

    expect(telegram.lastText()).toContain('اعلان تولد در گروه روشن شد');
  });

  it('refuses a mutation from a non-admin member', async () => {
    const { bot, telegram } = await buildBot({ chatMemberStatus: 'member' });

    await bot.handleUpdate(groupMessageUpdate('/group add رضا | ۱۸ مهر ۱۳۸۰'));

    expect(telegram.lastText()).toContain('فقط ادمین گروه');
    expect(telegram.lastText()).not.toContain('۱۸ مهر ۱۳۸۰');
  });
});

describe('group gift pool', () => {
  const OMID = { id: 200300400, is_bot: false as const, first_name: 'Omid' };

  it('creates a pool and records a member share with progress', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(groupMessageUpdate('/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰'));

    expect(telegram.lastText()).toContain('استخر «کادوی تولد علی» ساخته شد');
    expect(telegram.lastText()).toContain('۶٬۰۰۰٬۰۰۰');

    await bot.handleUpdate(groupMessageUpdate('/pool pay ۱٬۵۰۰٬۰۰۰', undefined, OMID));

    expect(telegram.lastText()).toContain('سهم شما ثبت شد');
    expect(telegram.lastText()).toContain('۱٬۵۰۰٬۰۰۰');
    expect(telegram.lastText()).toContain('۲۵٪');

    await bot.handleUpdate(groupMessageUpdate('/pool'));

    expect(telegram.lastText()).toContain('Omid');
    expect(telegram.lastText()).toContain('۱٬۵۰۰٬۰۰۰');
  });

  it('honours NAME_ONLY and ANONYMOUS privacy modes', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(groupMessageUpdate('/pool new کادوی علی | ۲٬۰۰۰٬۰۰۰ | name'));
    await bot.handleUpdate(groupMessageUpdate('/pool pay ۵۰۰٬۰۰۰'));
    await bot.handleUpdate(groupMessageUpdate('/pool pay ۷۰۰٬۰۰۰', undefined, OMID));
    await bot.handleUpdate(groupMessageUpdate('/pool'));

    expect(telegram.lastText()).toContain('Sara');
    expect(telegram.lastText()).toContain('Omid');
    expect(telegram.lastText()).toContain('۱٬۲۰۰٬۰۰۰');
    expect(telegram.lastText()).not.toContain('۵۰۰٬۰۰۰');
    expect(telegram.lastText()).not.toContain('۷۰۰٬۰۰۰');

    await bot.handleUpdate(groupMessageUpdate('/pool privacy anonymous'));

    expect(telegram.lastText()).toContain('۲ نفر مشارکت کرده‌اند');
    expect(telegram.lastText()).not.toContain('Sara');
    expect(telegram.lastText()).not.toContain('Omid');
    expect(telegram.lastText()).toContain('۱٬۲۰۰٬۰۰۰');
  });

  it('restricts pool management to group admins', async () => {
    const { bot, telegram } = await buildBot({ chatMemberStatus: 'member' });

    await bot.handleUpdate(groupMessageUpdate('/pool new کادوی علی | ۱٬۰۰۰٬۰۰۰'));

    expect(telegram.lastText()).toContain('فقط با ادمین گروه');
    expect(telegram.lastText()).not.toContain('استخر «');
  });

  it('explains private-only commands inside a group', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(groupMessageUpdate('/health'));

    expect(telegram.lastText()).toContain('فقط در چت خصوصی');
  });

  it('refuses a second pool and supports remove/delete', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(groupMessageUpdate('/pool new کادوی علی | ۱٬۰۰۰٬۰۰۰'));
    await bot.handleUpdate(groupMessageUpdate('/pool new کادوی سارا | ۲٬۰۰۰٬۰۰۰'));
    expect(telegram.lastText()).toContain('یک استخر فعال');

    await bot.handleUpdate(groupMessageUpdate('/pool pay ۵۰۰٬۰۰۰'));
    await bot.handleUpdate(groupMessageUpdate('/pool remove'));
    expect(telegram.lastText()).toContain('سهم شما از استخر حذف شد');

    await bot.handleUpdate(groupMessageUpdate('/pool remove'));
    expect(telegram.lastText()).toContain('هنوز سهمی ثبت نکرده‌اید');

    await bot.handleUpdate(groupMessageUpdate('/pool delete'));
    expect(telegram.lastText()).toContain('استخر هدیه حذف شد');

    await bot.handleUpdate(groupMessageUpdate('/pool'));
    expect(telegram.lastText()).toContain('هنوز استخر هدیه‌ای در این گروه نیست');
  });
});

describe('health command', () => {
  it('answers /health instead of the generic help fallback', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(messageUpdate('/health'));

    expect(telegram.lastText()).toContain('وضعیت بات');
    expect(telegram.lastText()).toContain('در دسترس');
  });
});

describe('birthday planner', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('seeds and toggles a birthday checklist from the person screen', async () => {
    const { bot, telegram, people } = await buildBot();
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
      interests: [],
    });

    await bot.handleUpdate(callbackUpdate(personCallback('checklist', person.id)));
    expect(telegram.lastText()).toContain('چک‌لیست تولد سارا');

    const seed = telegram
      .lastButtons()
      .find((button) => button.callback_data?.startsWith('ck:seed'));
    expect(seed).toBeDefined();
    await bot.handleUpdate(callbackUpdate(seed!.callback_data!));

    expect(telegram.lastText()).toContain('۰ از ۶ کار انجام شده');

    const toggle = telegram
      .lastButtons()
      .find((button) => button.callback_data?.startsWith('ck:toggle'));
    await bot.handleUpdate(callbackUpdate(toggle!.callback_data!));

    expect(telegram.lastText()).toContain('۱ از ۶ کار انجام شده');
  });

  it('adds an important date through the flow', async () => {
    const { bot, telegram, people } = await buildBot();
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
      interests: [],
    });

    await bot.handleUpdate(callbackUpdate(personCallback('dates', person.id)));
    expect(telegram.lastText()).toContain('تاریخ‌های مهم سارا');

    await bot.handleUpdate(callbackUpdate(datesAddCallback(person.id)));
    expect(telegram.lastText()).toContain('نوع | تاریخ');

    await bot.handleUpdate(messageUpdate('wedding | ۱۸ مهر ۱۳۹۰'));

    expect(telegram.lastText()).toContain('سالگرد ازدواج');
    expect(telegram.lastText()).toContain('ثبت شد');
    expect(telegram.lastText()).toContain('۱۵ سال');
  });
});

describe('smart personalization', () => {
  it('records interest changes and renders the profile history', async () => {
    const { bot, telegram, people } = await buildBot();
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
      interests: ['گیم'],
    });

    await bot.handleUpdate(callbackUpdate(personCallback('gifts', person.id)));
    await bot.handleUpdate(callbackUpdate(giftActionCallback('add', person.id)));
    await bot.handleUpdate(messageUpdate('هدفون | ۱۴۰۳'));
    expect(telegram.lastText()).toContain('هدفون');

    await bot.handleUpdate(callbackUpdate(addInterestCallback(person.id)));
    await bot.handleUpdate(messageUpdate('عکاسی'));

    await bot.handleUpdate(callbackUpdate(personCallback('history', person.id)));

    const text = telegram.lastText();
    expect(text).toContain('پروفایل و تاریخچهٔ سارا');
    expect(text).toContain('۱۴۰۳');
    expect(text).toContain('هدفون');
    expect(text).toContain('+عکاسی');
  });

  it('warns when a wishlist item is similar to a past gift', async () => {
    const { bot, telegram, people, personalization } = await buildBot();
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
      interests: [],
    });

    personalization.addGiftTitle(person.id, 'هدفون سونی');

    await bot.handleUpdate(callbackUpdate(personCallback('gifts', person.id)));
    await bot.handleUpdate(callbackUpdate(giftActionCallback('wishlist', person.id)));
    await bot.handleUpdate(messageUpdate('هدفون بلوتوثی'));

    expect(telegram.lastText()).toContain('مشابه کادوی قبلی');
    expect(telegram.lastText()).toContain('هدفون سونی');
  });
});

describe('group commands in a private chat', () => {
  it('answers with a group-specific hint instead of the generic help', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(messageUpdate('/pool'));

    expect(telegram.lastText()).toContain('استخر هدیه فقط داخل گروه');

    await bot.handleUpdate(messageUpdate('/group'));

    expect(telegram.lastText()).toContain('تولدهای گروه فقط داخل گروه');
  });
});

describe('analytics events', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('records feature use without storing the raw user id', async () => {
    const repository = new FakeAnalyticsRepository();
    const { bot, people } = await buildBot({
      analytics: new AnalyticsService(repository, 'test-secret'),
    });

    await bot.handleUpdate(callbackUpdate(navCallback('dashboard')));
    expect(repository.records.map((event) => event.name)).toContain('feature_dashboard');

    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: null,
    });
    await bot.handleUpdate(callbackUpdate(personCallback('gifts', person.id)));
    expect(repository.records.map((event) => event.name)).toContain('feature_gifts');

    expect(repository.records.every((event) => event.userKey !== 'user1')).toBe(true);
  });
});

describe('subscription flow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('upgrades to Plus through the sandbox and unlocks unlimited people', async () => {
    const { bot, telegram, plans, billing } = await buildBot();

    await bot.handleUpdate(callbackUpdate(planViewCallback()));
    expect(telegram.lastText()).toContain('طرح‌های Yadette');

    await bot.handleUpdate(callbackUpdate(planBuyCallback('plus', 'monthly')));
    expect(telegram.lastText()).toContain('پرداخت');

    await bot.handleUpdate(callbackUpdate(paymentCreateCallback('plus', 'monthly', 'zarinpal')));
    expect(telegram.lastText()).toContain('Sandbox');

    const sandboxButton = telegram
      .lastButtons()
      .find((button) => button.callback_data?.startsWith('pay:sandbox:'));
    expect(sandboxButton?.callback_data).toBeTruthy();

    await bot.handleUpdate(callbackUpdate(sandboxButton!.callback_data!));

    expect(telegram.lastText()).toContain('پرداخت تأیید شد');
    expect((await plans.getEntitlements('user1')).plan).toBe('plus');
    expect((await billing.findSubscription('user1'))?.plan).toBe('plus');
  });

  it('does not open the add-person flow for a free user at ten people', async () => {
    const { bot, telegram, people, flowStore } = await buildBot();

    for (let index = 0; index < 10; index += 1) {
      await people.create({
        userId: 'user1',
        name: `Person ${index}`,
        birthMonth: 1,
        birthDay: 1,
        birthYear: null,
      });
    }

    await bot.handleUpdate(callbackUpdate(navCallback('add')));

    expect(flowStore.peek('user1')).toBeNull();
    expect(telegram.lastText()).toContain('سقف طرح رایگان');
  });

  it('paywalls the phone calendar for a free user', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(callbackUpdate(calendarExportCallback()));

    expect(telegram.lastText()).toContain('مخصوص Plus');
  });

  it('sends an .ics document to a paid user', async () => {
    const { bot, telegram, people, billing } = await buildBot();
    await people.create({
      userId: 'user1',
      name: 'مادر',
      birthMonth: 7,
      birthDay: 18,
      birthYear: 1380,
    });
    billing.setSubscription('user1', 'plus', new Date('2027-01-01T00:00:00.000Z'));

    await bot.handleUpdate(callbackUpdate(calendarExportCallback()));

    expect(telegram.calls.some((call) => call.method === 'sendDocument')).toBe(true);
  });

  /**
   * On iOS the Telegram document preview has no "Add to Calendar" button. A
   * public link is the only thing Safari can hand to Calendar, so a configured
   * feed replaces the file instead of being sent next to it.
   */
  it('sends a public tap-to-add link instead of a file when a feed is configured', async () => {
    const feed = new CalendarFeedService({
      baseUrl: 'https://bot.example.com/calendar',
      secret: 'unit-test-secret-that-is-long-enough-123',
    });
    const { bot, telegram, people, billing } = await buildBot({ calendarFeed: feed });
    await people.create({
      userId: 'user1',
      name: 'مادر',
      birthMonth: 7,
      birthDay: 18,
      birthYear: 1380,
    });
    billing.setSubscription('user1', 'plus', new Date('2027-01-01T00:00:00.000Z'));

    await bot.handleUpdate(callbackUpdate(calendarExportCallback()));

    expect(telegram.calls.some((call) => call.method === 'sendDocument')).toBe(false);

    const links = feed.linksFor('user1');
    const buttons = telegram.lastButtons();
    expect(buttons.some((button) => button.url === links?.importUrl)).toBe(true);
    expect(buttons.some((button) => button.url === links?.pageUrl)).toBe(true);
    expect(telegram.lastText()).toContain('تقویم');
  });
});

describe('the AI assistant', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation(
      (name) => name === 'ai' || name === 'gifts',
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function fakeAiProvider(): AIProvider {
    return {
      name: 'fake',
      complete: vi.fn(async (request: AIProviderRequest) => ({
        text: request.system.includes('کپی‌رایتر')
          ? JSON.stringify({
              story: 'استوری تولد',
              status: 'امروز تولد ساراست',
              caption: 'کپشن تولد',
            })
          : request.json
            ? JSON.stringify([
                {
                  title: 'ست قهوه',
                  reason: 'برای علاقه به قهوه',
                  estimatedPrice: 450_000,
                },
              ])
            : 'تولدت مبارک سارا! ❤️',
        model: 'fake-model',
        inputTokens: 5,
        outputTokens: 6,
      })),
    };
  }

  async function seedPerson(people: FakePersonRepository): Promise<string> {
    const person = await people.create({
      userId: 'user1',
      name: 'سارا',
      birthMonth: 7,
      birthDay: 18,
      birthYear: 1380,
      interests: ['قهوه'],
    });
    return person.id;
  }

  it('hides the entry point and refuses the callback when the flag is off', async () => {
    vi.spyOn(featureFlags, 'isEnabled').mockReturnValue(false);
    const { bot, telegram, people } = await buildBot({ aiProvider: fakeAiProvider() });
    const personId = await seedPerson(people);

    await bot.handleUpdate(callbackUpdate(personCallback('view', personId)));

    expect(telegram.lastButtons().some((button) => button.callback_data?.startsWith('ai:'))).toBe(
      false,
    );

    await bot.handleUpdate(callbackUpdate(aiActionCallback('gift', personId)));
    expect(telegram.lastText()).toContain(t('errors.invalidInput', 'fa'));
  });

  it('explains a stale button when the flag is on but no provider is configured', async () => {
    const { bot, telegram, people } = await buildBot();
    const personId = await seedPerson(people);

    await bot.handleUpdate(callbackUpdate(personCallback('view', personId)));
    expect(telegram.lastButtons().some((button) => button.callback_data?.startsWith('ai:'))).toBe(
      false,
    );

    await bot.handleUpdate(callbackUpdate(aiActionCallback('gift', personId)));
    expect(telegram.lastText()).toContain(t('ai.notConfigured', 'fa'));
  });

  it('walks through consent, gift suggestions and a birthday message', async () => {
    const { bot, telegram, people, aiUsage } = await buildBot({
      aiProvider: fakeAiProvider(),
    });
    const personId = await seedPerson(people);

    await bot.handleUpdate(callbackUpdate(personCallback('view', personId)));
    expect(
      telegram.lastButtons().some((button) => button.callback_data === aiConsentCallback(personId)),
    ).toBe(false);
    expect(
      telegram.lastButtons().some((button) => button.callback_data?.startsWith('ai:menu:')),
    ).toBe(true);

    // Consent is not implied by opening the assistant.
    await bot.handleUpdate(callbackUpdate(aiActionCallback('gift', personId)));
    expect(telegram.lastText()).toContain('فعال‌کردن دستیار هوشمند');

    await bot.handleUpdate(callbackUpdate(aiConsentAnswerCallback('yes', personId)));
    expect(telegram.lastText()).toContain('دستیار هوشمند');

    await bot.handleUpdate(callbackUpdate(aiActionCallback('gift', personId)));
    expect(telegram.lastText()).toContain('ست قهوه');
    expect(telegram.lastText()).toContain('۴۵۰٬۰۰۰');

    await bot.handleUpdate(callbackUpdate(aiActionCallback('message', personId)));
    expect(telegram.lastText()).toContain('لحن پیام');

    await bot.handleUpdate(callbackUpdate(aiToneCallback('friendly', personId)));
    expect(telegram.lastText()).toContain('تولدت مبارک سارا');

    await bot.handleUpdate(callbackUpdate(aiActionCallback('story', personId)));
    expect(telegram.lastText()).toContain('استوری تولد');
    expect(telegram.lastText()).toContain('کپشن تولد');

    // Each operation consumed one daily request from the shared counter.
    expect((await aiUsage.findForDay('user1', '2026-10-10'))?.requests).toBe(3);
  });

  it('turns AI off from settings and asks for consent again afterwards', async () => {
    const { bot, telegram, people } = await buildBot({ aiProvider: fakeAiProvider() });
    const personId = await seedPerson(people);

    await bot.handleUpdate(callbackUpdate(settingsAiCallback('on')));
    expect(telegram.lastText()).toContain(t('settings.aiOn', 'fa'));

    await bot.handleUpdate(callbackUpdate(settingsAiCallback('off')));
    expect(telegram.lastText()).toContain(t('settings.aiOff', 'fa'));

    await bot.handleUpdate(callbackUpdate(aiMenuCallback(personId)));
    expect(telegram.lastText()).toContain('فعال‌کردن دستیار هوشمند');
  });
});

describe('a callback the bot does not understand', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is rejected before it reaches a handler, and the spinner still stops', async () => {
    const { bot, telegram } = await buildBot();

    await bot.handleUpdate(callbackUpdate('nav:secret-admin'));

    expect(telegram.calls.some((call) => call.method === 'answerCallbackQuery')).toBe(true);
    expect(telegram.lastText()).toBe('');
  });

  it('never crashes the update loop', async () => {
    const { bot } = await buildBot();

    await expect(bot.handleUpdate(callbackUpdate('person:view'))).resolves.toBeUndefined();
  });
});
