import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Public links for the phone calendar.
 *
 * A Telegram bot cannot write into iOS Calendar or Reminders; Apple only lets
 * the user do that. What it *can* do is hand over a public https link that
 * Safari knows how to open. The link carries a signed user id instead of a
 * database session: there is nothing to log in to on a phone calendar, so the
 * URL itself is the credential.
 */
export interface CalendarFeedConfig {
  /** Public prefix, e.g. `https://bot.example.com/calendar` (no trailing slash). */
  baseUrl: string;
  /** HMAC key. The bot token is a safe fallback; a dedicated secret is revocable. */
  secret: string;
}

export interface CalendarFeedLinks {
  /** `userId.signature` — the opaque part of every URL. */
  token: string;
  /** Direct `.ics` URL: this is the one Safari hands to Calendar for import. */
  importUrl: string;
  /** Small HTML page with the import and subscription choices. */
  pageUrl: string;
  /** `webcal://` variant, read by Calendar as a subscription. */
  webcalUrl: string;
}

const USER_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SEPARATOR = '.';

/** The URL-safe signature of a user id. SHA-256 HMAC is 32 bytes → 43 base64url chars. */
export function feedSignature(secret: string, userId: string): string {
  return createHmac('sha256', secret).update(userId).digest('base64url');
}

export function buildFeedToken(secret: string, userId: string): string {
  return `${userId}${SEPARATOR}${feedSignature(secret, userId)}`;
}

/**
 * The user id behind a token, or `null` for anything altered.
 *
 * `timingSafeEqual` keeps a forged signature from being distinguished by how
 * long the comparison took, and the user id is re-validated before it is used
 * in a database lookup.
 */
export function userIdFromFeedToken(secret: string, token: string): string | null {
  const separator = token.lastIndexOf(SEPARATOR);
  if (separator <= 0 || separator === token.length - 1) return null;

  const userId = token.slice(0, separator);
  if (!USER_ID.test(userId)) return null;

  const expected = Buffer.from(feedSignature(secret, userId), 'utf8');
  const actual = Buffer.from(token.slice(separator + 1), 'utf8');
  if (expected.length !== actual.length) return null;

  return timingSafeEqual(expected, actual) ? userId : null;
}

/**
 * Turns configuration into links, or stays disabled when no public URL exists.
 *
 * Keeping this as a service (rather than reading `env` in the handler) lets the
 * bot fall back to sending a file in local or self-hosted setups without a
 * public hostname.
 */
export class CalendarFeedService {
  private readonly config: CalendarFeedConfig | null;

  constructor(config: CalendarFeedConfig | null) {
    const baseUrl = config?.baseUrl.trim().replace(/\/+$/, '') ?? '';
    const secret = config?.secret ?? '';
    this.config = baseUrl && secret ? { baseUrl, secret } : null;
  }

  get enabled(): boolean {
    return this.config !== null;
  }

  linksFor(userId: string): CalendarFeedLinks | null {
    if (!this.config) return null;

    const token = buildFeedToken(this.config.secret, userId);
    const importUrl = `${this.config.baseUrl}/${token}.ics`;

    return {
      token,
      importUrl,
      pageUrl: `${this.config.baseUrl}/${token}`,
      webcalUrl: importUrl.replace(/^https?:\/\//i, 'webcal://'),
    };
  }

  userIdForToken(token: string): string | null {
    return this.config ? userIdFromFeedToken(this.config.secret, token) : null;
  }
}
