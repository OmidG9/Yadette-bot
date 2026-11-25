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
