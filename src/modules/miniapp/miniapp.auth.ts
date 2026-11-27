import { createHmac, timingSafeEqual } from 'node:crypto';

/** A Telegram WebApp session older than this is refused, even if signed. */
export const INIT_DATA_MAX_AGE_SECONDS = 24 * 60 * 60;

export interface WebAppProfile {
  telegramId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
}

function safeEqualHex(expected: string, actual: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(actual)) return false;
  const left = Buffer.from(expected, 'hex');
  const right = Buffer.from(actual, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Validates Telegram's `initData` per the Mini App specification.
 *
 * The signing key is `HMAC-SHA256("WebAppData", botToken)`, not the bot token
 * itself, and the data-check-string is every field except `hash`, sorted by key
 * and joined with newlines. Nothing from the raw header is trusted before this
 * returns a profile.
 */
export function validateInitData(
  initData: string,
  botToken: string,
  now: number = Date.now(),
): WebAppProfile | null {
  if (!initData || initData.length > 8192 || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== 'hash')
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(dataCheckString).digest('hex');
  if (!safeEqualHex(expected, hash)) return null;

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate)) return null;
  const ageSeconds = Math.abs(now / 1000 - authDate);
  if (ageSeconds > INIT_DATA_MAX_AGE_SECONDS) return null;

  const rawUser = params.get('user');
  if (!rawUser) return null;

  let user: unknown;
  try {
    user = JSON.parse(rawUser);
  } catch {
    return null;
  }

  if (typeof user !== 'object' || user === null) return null;
  const record = user as Record<string, unknown>;
  const id = record.id;
  if (typeof id !== 'number' && typeof id !== 'string') return null;
  if (!/^\d{1,32}$/.test(String(id))) return null;

  return {
    telegramId: String(id),
    firstName: typeof record.first_name === 'string' ? record.first_name : null,
    lastName: typeof record.last_name === 'string' ? record.last_name : null,
    username: typeof record.username === 'string' ? record.username : null,
  };
}
