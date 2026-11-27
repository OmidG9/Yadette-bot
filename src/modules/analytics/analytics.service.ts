import { createHmac } from 'node:crypto';
import { logger } from '../../shared/logger/index.js';
import { toError } from '../../shared/errors/index.js';
import { cleanText, truncate } from '../../shared/utils/text.js';
import {
  ANALYTICS_EVENTS,
  type AnalyticsEventName,
  type AnalyticsProperties,
  type AnalyticsReport,
  type AnalyticsRepository,
} from './analytics.types.js';

/**
 * The only properties an event may carry.
 *
 * A whitelist is the privacy boundary: a handler cannot accidentally send a
 * name, note or Telegram id just because it has the object in scope. String
 * values are also length-capped by the service.
 */
const EVENT_PROPERTIES: Record<AnalyticsEventName, readonly string[]> = {
  feature_dashboard: [],
  feature_search: [],
  feature_calendar: [],
  feature_gifts: [],
  feature_ai: [],
  person_created: ['hasBirthYear', 'interestCount', 'reminderCount'],
  person_deleted: [],
  reminder_delivered: ['daysBefore'],
  reminder_snoozed: ['daysBefore'],
  gift_wishlist_added: ['hasPrice'],
  gift_recorded: ['hasYear'],
  gift_budget_set: [],
  paywall_seen: ['reason'],
  upgrade_clicked: ['plan'],
  payment_succeeded: ['plan', 'method'],
};

const MAX_PROPERTY_STRING = 40;

function isKnownEvent(name: string): name is AnalyticsEventName {
  return (ANALYTICS_EVENTS as readonly string[]).includes(name);
}

/** HMAC-SHA256 → base64url. Exported so tests can prove the raw id never leaves. */
export function hashUserKey(secret: string, userId: string): string {
  return createHmac('sha256', secret).update(userId).digest('base64url');
}

/**
 * Phase 8 — anonymized product analytics.
 *
 * `track` never throws: analytics is an observability concern, and a failed
 * insert must not turn a birthday reminder or a gift action into an error for
 * the user. A disabled service (no repository) is a no-op.
 */
export class AnalyticsService {
  /** `userKey:event` → UTC day last recorded; keeps feature events one/user/day. */
  private readonly featureDays = new Map<string, string>();

  constructor(
    private readonly repository: AnalyticsRepository | null,
    private readonly secret: string,
  ) {}

  get enabled(): boolean {
    return this.repository !== null;
  }

  /** Fire-and-forget is the caller's choice; this method still awaits the insert. */
  async track(
    userId: string,
    name: AnalyticsEventName,
    properties: AnalyticsProperties = {},
  ): Promise<void> {
    if (!this.repository) return;
    if (!isKnownEvent(name)) return;

    const userKey = hashUserKey(this.secret, userId);
    if (!this.shouldRecord(userKey, name)) return;

    try {
      await this.repository.record({
        userKey,
        name,
        properties: sanitize(name, properties),
      });
    } catch (error) {
      logger.warn(
        { event: 'analytics.track.failed', name, err: toError(error) },
        'analytics event dropped',
      );
    }
  }

  async forgetUser(userId: string): Promise<void> {
    if (!this.repository) return;

    try {
      await this.repository.forgetUser(hashUserKey(this.secret, userId));
    } catch (error) {
      logger.warn(
        { event: 'analytics.forget.failed', err: toError(error) },
        'analytics erasure failed',
      );
    }
  }

  async report(now: Date = new Date()): Promise<AnalyticsReport | null> {
    if (!this.repository) return null;
    return this.repository.report(now);
  }

  /**
   * Feature views are counted once per user per UTC day.
   *
   * The report answers "which feature do people use", not "how many taps", and
   * without this a user opening the dashboard fifty times would outweigh fifty
   * users who opened it once.
   */
  private shouldRecord(userKey: string, name: AnalyticsEventName): boolean {
    if (!name.startsWith('feature_')) return true;

    const day = new Date().toISOString().slice(0, 10);
    const key = `${userKey}:${name}`;
    if (this.featureDays.get(key) === day) return false;

    this.featureDays.set(key, day);
    return true;
  }
}

function sanitize(
  name: AnalyticsEventName,
  properties: AnalyticsProperties,
): AnalyticsProperties | null {
  const allowed = EVENT_PROPERTIES[name];
  const safe: AnalyticsProperties = {};

  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(properties, key)) continue;
    const value = properties[key];

    if (typeof value === 'string') {
      const text = truncate(cleanText(value), MAX_PROPERTY_STRING);
      if (text) safe[key] = text;
      continue;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      safe[key] = value;
      continue;
    }
    if (typeof value === 'boolean') {
      safe[key] = value;
    }
  }

  return Object.keys(safe).length > 0 ? safe : null;
}
