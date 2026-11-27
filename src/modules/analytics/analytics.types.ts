/**
 * Phase 8 — the closed vocabulary of product events.
 *
 * Adding an event is a deliberate product change: an unknown name would become
 * an untyped row nobody queries, so `AnalyticsService` drops it.
 */
export const ANALYTICS_EVENTS = [
  'feature_dashboard',
  'feature_search',
  'feature_calendar',
  'feature_gifts',
  'feature_ai',
  'person_created',
  'person_deleted',
  'reminder_delivered',
  'reminder_snoozed',
  'gift_wishlist_added',
  'gift_recorded',
  'gift_budget_set',
  'paywall_seen',
  'upgrade_clicked',
  'payment_succeeded',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsPropertyValue = string | number | boolean;
export type AnalyticsProperties = Record<string, AnalyticsPropertyValue>;

export interface AnalyticsEventInput {
  /** HMAC of the internal user id; never the id itself. */
  userKey: string;
  name: AnalyticsEventName;
  properties: AnalyticsProperties | null;
}

export interface RetentionMetric {
  cohort: number;
  retained: number;
  /** `null` when the cohort is empty, so the view can show «—» instead of 0%. */
  rate: number | null;
}

export interface AnalyticsReport {
  generatedAt: Date;
  users: {
    total: number;
    new7d: number;
    active24h: number;
    active7d: number;
    retention: { d1: RetentionMetric; d7: RetentionMetric; d30: RetentionMetric };
  };
  people: { total: number; withBirthYear: number };
  reminders: { sent7d: number; failed7d: number; deliveryRate: number | null };
  gifts: { wishlistItems: number; recorded: number; budgets: number };
  /** Feature events in the last 30 days, most used first. */
  features: { name: AnalyticsEventName; count: number }[];
}

export interface AnalyticsRepository {
  record(input: AnalyticsEventInput): Promise<void>;
  forgetUser(userKey: string): Promise<void>;
  report(now: Date): Promise<AnalyticsReport>;
}
