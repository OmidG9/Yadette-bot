/** Business constants shared across modules. No user-facing text lives here. */

/** Reminder offsets (in days before the birthday) offered in the MVP. */
export const DEFAULT_REMINDER_DAYS = [7, 3, 1, 0] as const;

/** Hard limit for the reminder offsets a user may configure. */
export const ALLOWED_REMINDER_DAYS = [30, 14, 7, 3, 1, 0] as const;

/** How many upcoming birthdays are listed in the "upcoming" views. */
export const UPCOMING_LIST_LIMIT = 20;

/** Maximum number of interests that can be attached to one person. */
export const MAX_INTERESTS_PER_PERSON = 20;

/** Maximum length of a person's name. */
export const MAX_NAME_LENGTH = 60;

/** Maximum length of a free-text note. */
export const MAX_NOTES_LENGTH = 1000;

/** Maximum length of a single interest. */
export const MAX_INTEREST_LENGTH = 40;

/** Group birthday list cap and the hour announcements start (Phase 4). */
export const MAX_GROUP_BIRTHDAYS = 200;
export const GROUP_ANNOUNCEMENT_HOUR = 9;

/** Phase 5 — one shared gift pool per group. */
export const MAX_GROUP_POOL_TITLE_LENGTH = 80;
export const MAX_GROUP_POOL_CONTRIBUTIONS = 200;

/** Phase 6 — birthday checklists and important dates. */
export const MAX_CHECKLIST_TASKS = 30;
export const MAX_IMPORTANT_DATES = 30;
export const MAX_PLANNER_TITLE_LENGTH = 120;

/** Gift title, note, price and list caps (Phase 2). */
export const MAX_GIFT_TITLE_LENGTH = 100;
export const MAX_GIFT_NOTE_LENGTH = 300;
export const MAX_GIFT_PRICE = 1_000_000_000;
export const MAX_WISHLIST_ITEMS = 50;
export const MAX_GIFT_RECORDS = 200;

/**
 * Year used to store month/day-only birthdays (when the user does not know or
 * want to give the birth year). 2000 is a Gregorian leap year, so 29 February
 * is representable; 1399 is the equivalent Jalali leap year.
 */
export const UNKNOWN_BIRTH_YEAR_JALALI = 1399;

/**
 * Jalali birth years the date picker offers.
 *
 * 1300 is 1921 CE — the oldest birth year a living person can plausibly have —
 * and the upper bound keeps the grid inside `isValidJalaliDate`'s own range.
 */
export const MIN_BIRTH_YEAR_JALALI = 1300;
export const MAX_BIRTH_YEAR_JALALI = 1500;

/**
 * Years on one page of the picker's year grid.
 *
 * Four columns of three rows: wide enough for `۱۳۸۰` plus an age on the second
 * line, and still three taps from any page.
 */
export const BIRTH_YEAR_PAGE_SIZE = 12;

export const SUPPORTED_LANGUAGES = ['fa'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
