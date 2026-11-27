import { t, type Language, type TranslationKey } from '../../shared/i18n/index.js';
import { formatJalaliDateOnly, toPersianDigits } from '../../shared/utils/date.js';
import type {
  AnalyticsEventName,
  AnalyticsReport,
} from '../../modules/analytics/analytics.types.js';

const EVENT_LABELS: Record<AnalyticsEventName, TranslationKey> = {
  feature_dashboard: 'analytics.events.feature_dashboard',
  feature_search: 'analytics.events.feature_search',
  feature_calendar: 'analytics.events.feature_calendar',
  feature_gifts: 'analytics.events.feature_gifts',
  feature_ai: 'analytics.events.feature_ai',
  person_created: 'analytics.events.person_created',
  person_deleted: 'analytics.events.person_deleted',
  reminder_delivered: 'analytics.events.reminder_delivered',
  reminder_snoozed: 'analytics.events.reminder_snoozed',
  gift_wishlist_added: 'analytics.events.gift_wishlist_added',
  gift_recorded: 'analytics.events.gift_recorded',
  gift_budget_set: 'analytics.events.gift_budget_set',
  paywall_seen: 'analytics.events.paywall_seen',
  upgrade_clicked: 'analytics.events.upgrade_clicked',
  payment_succeeded: 'analytics.events.payment_succeeded',
};

function count(value: number): string {
  return toPersianDigits(value.toLocaleString('en-US')).replace(/,/g, '٬');
}

/** A rate as a Persian percentage, or «—» when there is no cohort yet. */
function rate(value: number | null, lang: Language): string {
  return value === null
    ? t('analytics.none', lang)
    : `${toPersianDigits(Math.round(value * 100))}٪`;
}

/**
 * The admin report.
 *
 * It is a Telegram message, not a dashboard: enough to answer "are people
 * coming back and which feature do they use?" without another web surface.
 */
export function analyticsText(report: AnalyticsReport | null, lang: Language): string {
  if (!report) return t('analytics.disabled', lang);

  const parts = [
    t('analytics.title', lang),
    t('analytics.generated', lang, {
      date: formatJalaliDateOnly(report.generatedAt, { withYear: true }),
    }),
    '',
    t('analytics.users', lang, {
      total: count(report.users.total),
      active24h: count(report.users.active24h),
      new7d: count(report.users.new7d),
    }),
    t('analytics.retention', lang, {
      d1: rate(report.users.retention.d1.rate, lang),
      d7: rate(report.users.retention.d7.rate, lang),
      d30: rate(report.users.retention.d30.rate, lang),
    }),
    t('analytics.people', lang, {
      total: count(report.people.total),
      withYear: count(report.people.withBirthYear),
    }),
    t('analytics.reminders', lang, {
      sent: count(report.reminders.sent7d),
      failed: count(report.reminders.failed7d),
      rate: rate(report.reminders.deliveryRate, lang),
    }),
    t('analytics.gifts', lang, {
      wishlist: count(report.gifts.wishlistItems),
      gifts: count(report.gifts.recorded),
      budgets: count(report.gifts.budgets),
    }),
    '',
    t('analytics.features', lang),
  ];

  if (report.features.length === 0) {
    parts.push(t('analytics.noUsage', lang));
  } else {
    for (const feature of report.features) {
      parts.push(
        t('analytics.featureItem', lang, {
          label: t(EVENT_LABELS[feature.name], lang),
          count: count(feature.count),
        }),
      );
    }
  }

  return parts.join('\n');
}
