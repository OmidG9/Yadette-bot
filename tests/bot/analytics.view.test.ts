import { describe, expect, it } from 'vitest';
import { analyticsText } from '../../src/bot/views/analytics.views.js';
import type { AnalyticsReport } from '../../src/modules/analytics/analytics.types.js';

const report: AnalyticsReport = {
  generatedAt: new Date('2026-11-27T10:00:00.000Z'),
  users: {
    total: 1234,
    new7d: 56,
    active24h: 78,
    active7d: 210,
    retention: {
      d1: { cohort: 10, retained: 4, rate: 0.4 },
      d7: { cohort: 10, retained: 2, rate: 0.2 },
      d30: { cohort: 0, retained: 0, rate: null },
    },
  },
  people: { total: 300, withBirthYear: 120 },
  reminders: { sent7d: 90, failed7d: 10, deliveryRate: 0.9 },
  gifts: { wishlistItems: 7, recorded: 4, budgets: 2 },
  features: [
    { name: 'feature_dashboard', count: 50 },
    { name: 'gift_recorded', count: 3 },
  ],
};

describe('analyticsText', () => {
  it('renders the report with Persian digits and a placeholder for an empty cohort', () => {
    const text = analyticsText(report, 'fa');

    expect(text).toContain('آمار یادته');
    expect(text).toContain('۱٬۲۳۴');
    expect(text).toContain('D1 ۴۰٪');
    expect(text).toContain('D30 —');
    expect(text).toContain('۹۰٪');
    expect(text).toContain('داشبورد: ۵۰');
    expect(text).toContain('هدیه ثبت‌شده: ۳');
  });

  it('explains when analytics is disabled', () => {
    expect(analyticsText(null, 'fa')).toContain('ANALYTICS_ENABLED=false');
  });
});
