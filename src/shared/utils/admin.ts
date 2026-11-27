import { env } from '../../config/env.js';

/**
 * The only definition of "operator" in the codebase.
 *
 * `ADMIN_TELEGRAM_IDS` is parsed once at startup; this helper is deliberately
 * tiny so the bot and the Mini App cannot disagree about who is an admin.
 */
export function isAdminTelegramId(telegramId: number | string | undefined): boolean {
  if (telegramId === undefined || telegramId === null) return false;
  return env.ADMIN_TELEGRAM_IDS.includes(String(telegramId));
}
