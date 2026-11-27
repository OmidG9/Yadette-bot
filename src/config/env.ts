import 'dotenv/config';
import { z } from 'zod';

/** Validates that a string is a real IANA timezone (e.g. `Asia/Tehran`). */
function isIanaTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isTruthy(value: string): boolean {
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/**
 * The feed server always serves `/calendar/...`, so the public prefix must be
 * exactly that path. Accepting `/` here would build links the server cannot
 * answer, and the mismatch is invisible until a user taps one.
 */
/** The Mini App server always serves `/app/...`, like the calendar feed. */
function isWebappBaseUrl(value: string): boolean {
  if (value === '') return true;

  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.pathname.replace(/\/+$/, '') === '/app' &&
      url.search === '' &&
      url.hash === ''
    );
  } catch {
    return false;
  }
}

/** Any http(s) URL, used for provider endpoints configured by an operator. */
function isHttpUrl(value: string): boolean {
  if (value === '') return true;
  try {
    const url = new URL(value);
    // A query/hash would be swallowed when the adapter appends `/chat/completions`
    // or `/models/...`, producing a URL that silently drops the configured path.
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.search === '' &&
      url.hash === ''
    );
  } catch {
    return false;
  }
}

function isCalendarFeedBaseUrl(value: string): boolean {
  if (value === '') return true;

  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.pathname.replace(/\/+$/, '') === '/calendar' &&
      url.search === '' &&
      url.hash === ''
    );
  } catch {
    return false;
  }
}

const envSchema = z.object({
  BOT_TOKEN: z
    .string()
    .min(20, 'BOT_TOKEN looks invalid (expected the token from @BotFather)'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine((value) => value.startsWith('postgres'), 'DATABASE_URL must be a postgres:// URL'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z
    .enum(['silent', 'fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  DEFAULT_TIMEZONE: z
    .string()
    .default('Asia/Tehran')
    .refine(isIanaTimeZone, 'DEFAULT_TIMEZONE must be a valid IANA timezone'),
  DEFAULT_LANGUAGE: z.enum(['fa']).default('fa'),
  REMINDER_CHECK_INTERVAL_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(24 * 60 * 60 * 1000, 'REMINDER_CHECK_INTERVAL_MS is unreasonably large')
    .default(60_000),

  // --- Plans -----------------------------------------------------------------
  /** How many people a free account may store. Existing people are grandfathered. */
  FREE_PERSON_LIMIT: z.coerce.number().int().positive().default(10),
  /** Owner + members in a family plan. */
  FAMILY_MAX_MEMBERS: z.coerce.number().int().min(2).max(20).default(5),

  PLUS_MONTHLY_PRICE: z.coerce.number().int().positive().default(39_000),
  PLUS_YEARLY_PRICE: z.coerce.number().int().positive().default(349_000),
  FAMILY_MONTHLY_PRICE: z.coerce.number().int().positive().default(89_000),
  FAMILY_YEARLY_PRICE: z.coerce.number().int().positive().default(790_000),

  PLUS_MONTHLY_STARS: z.coerce.number().int().positive().default(50),
  PLUS_YEARLY_STARS: z.coerce.number().int().positive().default(450),
  FAMILY_MONTHLY_STARS: z.coerce.number().int().positive().default(100),
  FAMILY_YEARLY_STARS: z.coerce.number().int().positive().default(900),

  /** USDT prices are stored in cents to avoid floating point. */
  PLUS_MONTHLY_USDT_CENTS: z.coerce.number().int().positive().default(199),
  PLUS_YEARLY_USDT_CENTS: z.coerce.number().int().positive().default(1_799),
  FAMILY_MONTHLY_USDT_CENTS: z.coerce.number().int().positive().default(399),
  FAMILY_YEARLY_USDT_CENTS: z.coerce.number().int().positive().default(3_599),

  // --- Analytics --------------------------------------------------------------
  /** Anonymized product events; `false` makes the whole analytics path a no-op. */
  ANALYTICS_ENABLED: z.string().default('true').transform(isTruthy),
  /**
   * HMAC key for user keys. Empty falls back to BOT_TOKEN; a dedicated value
   * makes analytics keys unlinkable even if the bot token is rotated.
   */
  ANALYTICS_SECRET: z.string().default(''),

  // --- Public calendar feed --------------------------------------------------
  /**
   * Full public prefix of the feed, e.g. `https://bot.example.com/calendar`.
   * Empty disables the hosted link and the bot keeps sending the `.ics` file.
   */
  CALENDAR_FEED_BASE_URL: z
    .string()
    .default('')
    .refine(
      isCalendarFeedBaseUrl,
      'CALENDAR_FEED_BASE_URL must be an http(s) URL ending in /calendar',
    )
    .transform((value) => value.replace(/\/+$/, '')),
  /**
   * HMAC key for feed links. Falls back to BOT_TOKEN when empty, so a public
   * feed works without another secret; a dedicated value lets the operator
   * revoke every old link by rotating it.
   */
  CALENDAR_FEED_SECRET: z
    .string()
    .default('')
    .refine(
      (value) => value === '' || value.length >= 32,
      'CALENDAR_FEED_SECRET must be at least 32 characters',
    ),
  CALENDAR_FEED_PORT: z.coerce.number().int().min(1).max(65_535).default(8081),

  // --- Telegram Mini App -----------------------------------------------------
  /**
   * Full public URL of the Mini App, e.g. `https://bot.example.com/app`.
   * Empty disables the server, the menu button and the `/app` command.
   */
  WEBAPP_BASE_URL: z
    .string()
    .default('')
    .refine(isWebappBaseUrl, 'WEBAPP_BASE_URL must be an http(s) URL ending in /app')
    .transform((value) => value.replace(/\/+$/, '')),
  WEBAPP_PORT: z.coerce.number().int().min(1).max(65_535).default(8082),

  // --- Payments --------------------------------------------------------------
  /** `sandbox` simulates every method; `live` uses the configured adapters. */
  PAYMENTS_MODE: z.enum(['sandbox', 'live']).default('sandbox'),
  /** Telegram numeric ids, comma separated. Only these can approve manual payments. */
  ADMIN_TELEGRAM_IDS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((part) => part.trim())
        .filter((part) => /^\d{1,32}$/.test(part)),
    ),
  PAYMENT_CALLBACK_PORT: z.coerce.number().int().min(1).max(65_535).default(8080),
  /** Full public URL of the bank-gateway callback, e.g. https://bot.example.com/payments/zarinpal/callback */
  PAYMENT_CALLBACK_URL: z.string().default(''),
  ZARINPAL_MERCHANT_ID: z.string().default(''),
  CARD_NUMBER: z.string().default(''),
  CARD_HOLDER: z.string().default(''),
  CRYPTO_WALLET: z.string().default(''),
  CRYPTO_NETWORK: z.string().default('TRC20'),
  PAYMENT_EXPIRY_MINUTES: z.coerce.number().int().min(5).max(24 * 60).default(30),
  MANUAL_PAYMENT_EXPIRY_HOURS: z.coerce.number().int().min(1).max(7 * 24).default(24),

  // --- AI (Phase 3, optional and off by default) -----------------------------
  /**
   * Provider adapter. `openai` speaks the Chat Completions protocol, so any
   * compatible gateway works by changing `AI_BASE_URL` and `AI_MODEL`.
   */
  AI_PROVIDER: z.enum(['openai', 'gemini']).default('openai'),
  /** Empty keeps the AI UI hidden even when AI_ENABLED=true. */
  AI_API_KEY: z.string().default(''),
  /** Empty picks a small, economical default for the selected provider. */
  AI_MODEL: z.string().max(120).default(''),
  AI_BASE_URL: z.string().default('').refine(isHttpUrl, 'AI_BASE_URL must be an http(s) URL'),
  /**
   * Optional second provider. It is tried only when the primary fails at the
   * transport/provider level; an invalid model answer is never retried blindly.
   */
  AI_FALLBACK_PROVIDER: z.enum(['', 'openai', 'gemini']).default(''),
  AI_FALLBACK_API_KEY: z.string().default(''),
  AI_FALLBACK_MODEL: z.string().max(120).default(''),
  AI_FALLBACK_BASE_URL: z
    .string()
    .default('')
    .refine(isHttpUrl, 'AI_FALLBACK_BASE_URL must be an http(s) URL'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(20_000),
  /** Hard ceiling sent to the provider; also bounds the response we accept. */
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(4_096).default(500),
  /** Input context (notes, interests, history) is truncated to this many chars. */
  AI_MAX_INPUT_CHARS: z.coerce.number().int().min(1_000).max(20_000).default(6_000),
  AI_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).max(100).default(5),
  AI_REQUESTS_PER_DAY: z.coerce.number().int().min(1).max(1_000).default(20),
  AI_TOKENS_PER_DAY: z.coerce.number().int().min(1_000).max(2_000_000).default(50_000),
  /**
   * Bump when the privacy policy changes. Stored consent with an older version
   * stops authorizing new requests until the user explicitly accepts again.
   */
  AI_CONSENT_VERSION: z.coerce.number().int().min(1).default(1),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');

    // Fail fast: never start with an invalid configuration.
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}

export const env: Env = loadEnv();
