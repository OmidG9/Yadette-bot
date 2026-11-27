import { z } from 'zod';
import { AI_TONES } from '../../modules/ai/ai.types.js';

const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const daysSchema = z.coerce.number().int().min(0).max(365);
const timezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z_+\-/0-9]+$/);
/** Jalali year, bounded to a range no human will leave. */
const jalaliYearSchema = z.coerce.number().int().min(1300).max(1500);
const jalaliMonthSchema = z.coerce.number().int().min(1).max(12);
/** Jalali day of the picker grid. */
const jalaliDaySchema = z.coerce.number().int().min(1).max(31);
/** Position of a quick pick inside its dictionary list. */
const presetIndexSchema = z.coerce.number().int().min(0).max(19);

/**
 * Validated shape of any callback payload.
 * Untrusted Telegram data never reaches a handler without passing through here.
 */
const RawCallbackSchema = z
  .object({
    kind: z.string().min(1).max(48),
    personId: idSchema.optional(),
    interestId: idSchema.optional(),
    itemId: idSchema.optional(),
    deliveryId: idSchema.optional(),
    days: daysSchema.optional(),
    year: jalaliYearSchema.optional(),
    month: jalaliMonthSchema.optional(),
    day: jalaliDaySchema.optional(),
    index: presetIndexSchema.optional(),
    timezone: timezoneSchema.optional(),
    plan: z.enum(['plus', 'family']).optional(),
    period: z.enum(['monthly', 'yearly']).optional(),
    method: z.enum(['sandbox', 'zarinpal', 'stars', 'card', 'crypto']).optional(),
    paymentId: idSchema.optional(),
    memberId: idSchema.optional(),
    /** Phase 3 — only the five product tones ever travel over the wire. */
    tone: z.enum(AI_TONES).optional(),
  })
  .strict();

export type CallbackData = z.infer<typeof RawCallbackSchema>;

const NAV_TARGETS = [
  'menu',
  'upcoming',
  'people',
  'settings',
  'help',
  'add',
  'about',
  'dashboard',
  'search',
  'calendar',
  'health',
  'stats',
] as const;

const PERSON_ACTIONS = [
  'view',
  'edit',
  'edit:name',
  'edit:birthday',
  'edit:notes',
  'edit:interests',
  'del:ask',
  'del:yes',
  'del:no',
  'reminders',
  'interests',
  'gifts',
  'checklist',
  'dates',
  'history',
] as const;

/** The three mini-flows behind the gift screen. */
const GIFT_ACTIONS = ['wishlist', 'add', 'budget', 'remove'] as const;
type GiftAction = (typeof GIFT_ACTIONS)[number];

/** Phase 3 — the AI assistant screen and its consent gate. */
const AI_ACTIONS = [
  'menu',
  'gift',
  'message',
  'story',
  'tone',
  'consent',
  'consent:yes',
  'consent:no',
] as const;

/**
 * The field part of `person:edit:<field>:<personId>`.
 *
 * It doubles as the disambiguator: `person:edit` alone carries a person id, and
 * so does `person:edit:<field>`. Ids are `^[A-Za-z0-9_-]{1,64}$` and none of
 * these words is a legal id, so the two shapes can never be confused.
 */
const EDIT_FIELDS = ['name', 'birthday', 'notes', 'interests'] as const;

/** Prefix of every settings callback; `SETTINGS_ACTIONS` is stored without it. */
const SETTINGS_PREFIX = 'settings:';

const SETTINGS_ACTIONS = [
  'reminders',
  'timezone',
  'tz:set',
  'language',
  'subscription',
  'calendar',
  'family',
  'ai',
  'ai:on',
  'ai:off',
  'data:ask',
  'data:yes',
  'data:no',
] as const;

const PLAN_PERIODS = ['monthly', 'yearly'] as const;
const PAYMENT_METHODS = ['sandbox', 'zarinpal', 'stars', 'card', 'crypto'] as const;

/**
 * Which list of the dictionary a `qp:*` payload addresses.
 *
 * Only an index travels over the wire: the word itself is a Persian (or later
 * English) string, so putting it in a 64-byte payload would both risk the limit
 * and freeze the vocabulary in the wire format.
 */
const QUICK_PICK_FIELDS = ['name', 'interest'] as const;

export type QuickPickField = (typeof QUICK_PICK_FIELDS)[number];

function isOneOf<T extends readonly string[]>(value: string, options: T): boolean {
  return (options as readonly string[]).includes(value);
}

/** `flow:person:*` — the person is a fixed-length id, so it never appears here. */
function toCandidate(raw: string): Record<string, unknown> {
  const [head, a, b, c, d] = raw.split(':');

  switch (head) {
    case 'nav':
      return { kind: `nav:${a ?? ''}` };
    case 'person':
      if (a === 'del') {
        // person:del:<ask|yes|no>:<personId>
        return { kind: `person:del:${b ?? ''}`, personId: c };
      }
      if (a === 'edit') {
        // person:edit:<personId> | person:edit:<field>:<personId>
        // — the field is part of the kind when one is given.
        if (b === undefined) return { kind: 'person:edit' };
        return isOneOf(b, EDIT_FIELDS)
          ? { kind: `person:edit:${b}`, personId: c }
          : { kind: 'person:edit', personId: b };
      }
      // person:<action>:<personId>
      return { kind: `person:${a ?? ''}`, personId: b };
    case 'interest':
      // interest:del:<personId>:<interestId>
      return { kind: 'interest:del', personId: b, interestId: c };
    case 'gift':
      // gift:<wishlist|add|budget>:<personId> | gift:del:<personId>:<itemId>
      return a === 'del'
        ? { kind: 'gift:del', personId: b, itemId: c }
        : { kind: `gift:${a ?? ''}`, personId: b };
    case 'flow': {
      // flow:person:save | flow:person:back | flow:person:next
      // | flow:interest:add:<personId>
      const kind = a === 'person' ? `flow:person:${b ?? ''}` : `flow:${a ?? ''}:${b ?? ''}`;
      return { kind, personId: c };
    }
    case 'reminder':
      // reminder:toggle:<personId>:<days> | reminder:pending:<days> | reminder:def
      if (a === 'def') return { kind: 'reminder:defaults' };
      return a === 'pending'
        ? { kind: 'reminder:pending', days: b }
        : { kind: 'reminder:toggle', personId: b, days: c };
    case 'bd':
      // bd:m:<month> | bd:d:<day> | bd:y:<year> | bd:yp:<firstYearOfPage>
      // | bd:ny (no year) | bd:b (one screen back)
      if (a === 'm') return { kind: 'bd:month', month: b };
      if (a === 'd') return { kind: 'bd:day', day: b };
      if (a === 'y') return { kind: 'bd:year', year: b };
      if (a === 'yp') return { kind: 'bd:page', year: b };
      if (a === 'ny') return { kind: 'bd:noYear' };
      return { kind: 'bd:back' };
    case 'qp':
      // qp:<field>:<index>
      return isOneOf(a ?? '', QUICK_PICK_FIELDS) ? { kind: `qp:${a}`, index: b } : { kind: '' };
    case 'settings':
      // settings:tz:set:<Area/City> — the zone may contain slashes, never colons.
      if (a === 'tz') return { kind: 'settings:tz:set', timezone: c };
      // settings:data:<ask|yes|no> — a two-step destructive confirmation.
      if (a === 'data') return { kind: `settings:data:${b ?? 'ask'}` };
      // settings:ai (consent screen) · settings:ai:<on|off> (decision).
      if (a === 'ai') return { kind: b ? `settings:ai:${b}` : 'settings:ai' };
      return { kind: `settings:${a ?? ''}` };
    case 'ai':
      // ai:menu|gift|message|story:<personId> · ai:tone:<tone>:<personId>
      // · ai:consent:<personId> · ai:consent:<yes|no>:<personId>
      if (a === 'tone') return { kind: 'ai:tone', tone: b, personId: c };
      if (a === 'consent') {
        return b === 'yes' || b === 'no'
          ? { kind: `ai:consent:${b}`, personId: c }
          : { kind: 'ai:consent', personId: b };
      }
      return { kind: `ai:${a ?? ''}`, personId: b };
    case 'cal':
      // cal:<jalaliYear>:<jalaliMonth> — absolute, so paging back and forth works.
      return { kind: 'cal:month', year: a, month: b };
    case 'ck':
      // ck:toggle:<taskId> | ck:remove:<taskId> | ck:<add|seed>:<personId>
      return a === 'toggle' || a === 'remove'
        ? { kind: `ck:${a}`, itemId: b }
        : { kind: `ck:${a ?? ''}`, personId: b };
    case 'dt':
      // dt:remove:<dateId> | dt:add:<personId>
      return a === 'remove'
        ? { kind: 'dt:remove', itemId: b }
        : { kind: `dt:${a ?? ''}`, personId: b };
    case 'snz':
      // snz:ask:<deliveryId> | snz:do:<deliveryId>:<days>
      return a === 'do'
        ? { kind: 'snooze:do', deliveryId: b, days: c }
        : { kind: 'snooze:ask', deliveryId: b };
    case 'plan':
      // plan:buy:<plan>:<period> | plan:view
      return a === 'buy' ? { kind: 'plan:buy', plan: b, period: c } : { kind: 'plan:view' };
    case 'pay':
      // pay:create:<plan>:<period>:<method> | pay:sandbox:<paymentId>
      // | pay:receipt:<paymentId> | pay:approve:<paymentId> | pay:reject:<paymentId>
      if (a === 'create') {
        return { kind: 'pay:create', plan: b, period: c, method: d };
      }
      if (a === 'sandbox') return { kind: 'pay:sandbox', paymentId: b };
      if (a === 'receipt') return { kind: 'pay:receipt', paymentId: b };
      if (a === 'approve') return { kind: 'pay:approve', paymentId: b };
      if (a === 'reject') return { kind: 'pay:reject', paymentId: b };
      return { kind: `pay:${a ?? ''}`, paymentId: b };
    case 'family':
      // family:remove:<memberId>
      return a === 'remove'
        ? { kind: 'family:remove', memberId: b }
        : { kind: `family:${a ?? ''}` };
    case 'calendar':
      // calendar:export
      return { kind: 'calendar:export' };
    default:
      return { kind: head ?? '' };
  }
}

/** Parses untrusted callback data. Returns `null` for anything unexpected. */
export function parseCallbackData(raw: string | undefined): CallbackData | null {
  if (!raw || raw.length > 64) return null;

  const parsed = RawCallbackSchema.safeParse(toCandidate(raw));
  if (!parsed.success) return null;

  const data = parsed.data;

  const isKnown =
    (data.kind.startsWith('nav:') && isOneOf(data.kind.slice(4), NAV_TARGETS)) ||
    (data.kind.startsWith('person:') &&
      isOneOf(data.kind.slice(7), PERSON_ACTIONS) &&
      data.personId !== undefined) ||
    (data.kind === 'interest:del' &&
      data.personId !== undefined &&
      data.interestId !== undefined) ||
    (data.kind.startsWith('gift:') &&
      isOneOf(data.kind.slice(5), [...GIFT_ACTIONS, 'del']) &&
      data.personId !== undefined &&
      (data.kind !== 'gift:del' || data.itemId !== undefined)) ||
    (data.kind === 'flow:interest:add' && data.personId !== undefined) ||
    data.kind === 'flow:person:save' ||
    data.kind === 'flow:person:back' ||
    data.kind === 'flow:person:next' ||
    data.kind === 'flow:person:keep' ||
    (data.kind === 'reminder:toggle' && data.personId !== undefined && data.days !== undefined) ||
    (data.kind === 'reminder:pending' && data.days !== undefined) ||
    data.kind === 'reminder:defaults' ||
    (data.kind === 'bd:month' && data.month !== undefined) ||
    (data.kind === 'bd:day' && data.day !== undefined) ||
    (data.kind === 'bd:year' && data.year !== undefined) ||
    (data.kind === 'bd:page' && data.year !== undefined) ||
    data.kind === 'bd:noYear' ||
    data.kind === 'bd:back' ||
    (data.kind.startsWith('qp:') &&
      isOneOf(data.kind.slice(3), QUICK_PICK_FIELDS) &&
      data.index !== undefined) ||
    (data.kind.startsWith(SETTINGS_PREFIX) &&
      isOneOf(data.kind.slice(SETTINGS_PREFIX.length), SETTINGS_ACTIONS) &&
      data.kind !== `${SETTINGS_PREFIX}tz:set`) ||
    (data.kind === `${SETTINGS_PREFIX}tz:set` && data.timezone !== undefined) ||
    (data.kind === 'cal:month' && data.year !== undefined && data.month !== undefined) ||
    (data.kind === 'snooze:ask' && data.deliveryId !== undefined) ||
    (data.kind === 'snooze:do' && data.deliveryId !== undefined && data.days !== undefined) ||
    data.kind === 'plan:view' ||
    (data.kind === 'plan:buy' && data.plan !== undefined && data.period !== undefined) ||
    (data.kind === 'pay:create' &&
      data.plan !== undefined &&
      data.period !== undefined &&
      data.method !== undefined) ||
    (data.kind === 'pay:sandbox' && data.paymentId !== undefined) ||
    (data.kind === 'pay:receipt' && data.paymentId !== undefined) ||
    (data.kind === 'pay:approve' && data.paymentId !== undefined) ||
    (data.kind === 'pay:reject' && data.paymentId !== undefined) ||
    data.kind === 'family:invite' ||
    data.kind === 'family:leave' ||
    (data.kind === 'family:remove' && data.memberId !== undefined) ||
    data.kind === 'calendar:export' ||
    (data.kind.startsWith('ck:') &&
      isOneOf(data.kind.slice(3), ['toggle', 'remove']) &&
      data.itemId !== undefined) ||
    (data.kind.startsWith('ck:') &&
      isOneOf(data.kind.slice(3), ['add', 'seed']) &&
      data.personId !== undefined) ||
    (data.kind === 'dt:remove' && data.itemId !== undefined) ||
    (data.kind.startsWith('dt:') &&
      isOneOf(data.kind.slice(3), ['add']) &&
      data.personId !== undefined) ||
    (data.kind.startsWith('ai:') &&
      isOneOf(data.kind.slice(3), AI_ACTIONS) &&
      data.personId !== undefined &&
      (data.kind !== 'ai:tone' || data.tone !== undefined));

  return isKnown ? data : null;
}

// --- Builders (Telegram allows 64 bytes of callback data) ------------------

export const personCallback = (action: string, personId: string): string =>
  `person:${action}:${personId}`;

export const interestDeleteCallback = (personId: string, interestId: string): string =>
  `interest:del:${personId}:${interestId}`;

/** `gift:wishlist:<personId>` · `gift:add:<personId>` · `gift:budget:<personId>`. */
export const giftActionCallback = (action: GiftAction, personId: string): string =>
  `gift:${action}:${personId}`;

/** `gift:del:<personId>:<itemId>` — removes one wishlist item. */
export const giftRemoveCallback = (personId: string, itemId: string): string =>
  `gift:del:${personId}:${itemId}`;

export const reminderToggleCallback = (personId: string, days: number): string =>
  `reminder:toggle:${personId}:${days}`;

export const reminderPendingCallback = (days: number): string => `reminder:pending:${days}`;

/** Back to the reminder offsets the product ships as the default selection. */
export const reminderDefaultsCallback = (): string => 'reminder:def';

// --- Jalali date picker (`bd:*`) -------------------------------------------

export const birthdayMonthCallback = (month: number): string => `bd:m:${month}`;

export const birthdayDayCallback = (day: number): string => `bd:d:${day}`;

export const birthdayYearCallback = (year: number): string => `bd:y:${year}`;

/** `bd:yp:<firstYearOfPage>` — the year grid is paged, not scrolled. */
export const birthdayPageCallback = (firstYear: number): string => `bd:yp:${firstYear}`;

/** The birth year is optional: this finishes the picker without one. */
export const birthdayNoYearCallback = (): string => 'bd:ny';

/** One screen back inside the picker (year → day → month). */
export const birthdayBackCallback = (): string => 'bd:b';

/** `qp:<field>:<index>` — a one-tap answer taken from the dictionary. */
export const quickPickCallback = (field: QuickPickField, index: number): string =>
  `qp:${field}:${index}`;

export const timezoneCallback = (timezone: string): string => `settings:tz:set:${timezone}`;

export const deleteDataCallback = (action: 'ask' | 'yes' | 'no'): string =>
  `settings:data:${action}`;

export const navCallback = (
  target:
    | 'menu'
    | 'upcoming'
    | 'people'
    | 'settings'
    | 'help'
    | 'add'
    | 'about'
    | 'dashboard'
    | 'search'
    | 'calendar'
    | 'health'
    | 'stats',
): string => `nav:${target}`;

/** `cal:<year>:<month>` — an absolute Jalali month, so paging is stateless. */
export const calendarMonthCallback = (year: number, month: number): string =>
  `cal:${year}:${String(month).padStart(2, '0')}`;

/** `snz:ask:<deliveryId>` — the snooze submenu. */
export const snoozeAskCallback = (deliveryId: string): string => `snz:ask:${deliveryId}`;

/** `snz:do:<deliveryId>:<days>` — confirm a snooze of `days`. */
export const snoozeDoCallback = (deliveryId: string, days: number): string =>
  `snz:do:${deliveryId}:${days}`;

export const saveAddPersonCallback = (): string => 'flow:person:save';

export const addInterestCallback = (personId: string): string => `flow:interest:add:${personId}`;

/** `flow:person:back` — «⏮ قبلی», re-asks the previous question. */
export const flowBackCallback = (): string => 'flow:person:back';

/** `flow:person:next` — «⏭ بعدی», skips an optional answer. */
export const flowNextCallback = (): string => 'flow:person:next';

/**
 * `flow:person:keep` — accepts the answer the buttons already collected.
 *
 * Distinct from «⏭ بعدی» on purpose: next stores "no answer", this stores what
 * is on screen. One payload doing both would discard every chip the user tapped.
 */
export const flowKeepCallback = (): string => 'flow:person:keep';

// --- Phase 3 — AI assistant ------------------------------------------------

/** `ai:menu:<personId>` — the assistant chooser for one person. */
export const aiMenuCallback = (personId: string): string => `ai:menu:${personId}`;

/** `ai:gift:<personId>` · `ai:message:<personId>` · `ai:story:<personId>`. */
export const aiActionCallback = (action: 'gift' | 'message' | 'story', personId: string): string =>
  `ai:${action}:${personId}`;

/** `ai:tone:<tone>:<personId>` — generate a birthday message in this tone. */
export const aiToneCallback = (tone: (typeof AI_TONES)[number], personId: string): string =>
  `ai:tone:${tone}:${personId}`;

/** `ai:consent:<personId>` — show the privacy explanation before opting in. */
export const aiConsentCallback = (personId: string): string => `ai:consent:${personId}`;

/** `ai:consent:<yes|no>:<personId>` — the explicit consent decision. */
export const aiConsentAnswerCallback = (answer: 'yes' | 'no', personId: string): string =>
  `ai:consent:${answer}:${personId}`;

/** `settings:ai` · `settings:ai:<on|off>` — the global AI privacy switch. */
export const settingsAiCallback = (action?: 'on' | 'off'): string =>
  action ? `settings:ai:${action}` : 'settings:ai';

// --- Phase 6 — birthday planner --------------------------------------------

/** `ck:toggle:<taskId>` — flip one checklist item in place. */
export const checklistToggleCallback = (taskId: string): string => `ck:toggle:${taskId}`;

/** `ck:add:<personId>` — prompt for a new checklist item. */
export const checklistAddCallback = (personId: string): string => `ck:add:${personId}`;

/** `ck:remove:<personId>` — prompt for the number of the item to remove. */
export const checklistRemoveCallback = (personId: string): string => `ck:remove:${personId}`;

/** `ck:seed:<personId>` — fill the §8.1 default checklist. */
export const checklistSeedCallback = (personId: string): string => `ck:seed:${personId}`;

/** `dt:add:<personId>` — prompt for a new important date. */
export const datesAddCallback = (personId: string): string => `dt:add:${personId}`;

/** `dt:remove:<personId>` — prompt for the number of the date to remove. */
export const datesRemoveCallback = (personId: string): string => `dt:remove:${personId}`;

/** `settings:<section>` — the settings screen sections. */
export const settingsCallback = (
  section: 'reminders' | 'timezone' | 'language' | 'subscription' | 'calendar' | 'family',
): string => `settings:${section}`;

// --- Plans and payments ----------------------------------------------------

export type BuyablePlan = 'plus' | 'family';
export type BuyablePeriod = 'monthly' | 'yearly';
export type PayMethod = 'sandbox' | 'zarinpal' | 'stars' | 'card' | 'crypto';

export const planViewCallback = (): string => 'plan:view';

export const planBuyCallback = (plan: BuyablePlan, period: BuyablePeriod): string =>
  `plan:buy:${plan}:${period}`;

export const paymentCreateCallback = (
  plan: BuyablePlan,
  period: BuyablePeriod,
  method: PayMethod,
): string => `pay:create:${plan}:${period}:${method}`;

export const paymentSandboxCallback = (paymentId: string): string => `pay:sandbox:${paymentId}`;

export const paymentReceiptCallback = (paymentId: string): string => `pay:receipt:${paymentId}`;

export const paymentApproveCallback = (paymentId: string): string => `pay:approve:${paymentId}`;

export const paymentRejectCallback = (paymentId: string): string => `pay:reject:${paymentId}`;

export const familyInviteCallback = (): string => 'family:invite';
export const familyLeaveCallback = (): string => 'family:leave';
export const familyRemoveCallback = (memberId: string): string => `family:remove:${memberId}`;

export const calendarExportCallback = (): string => 'calendar:export';

/** Kept as runtime lists so tests can assert the builders stay in sync. */
export const PLAN_PERIOD_VALUES = PLAN_PERIODS;
export const PAYMENT_METHOD_VALUES = PAYMENT_METHODS;
export const AI_TONE_VALUES = AI_TONES;
