import { describe, expect, it } from 'vitest';
import { AnalyticsService, hashUserKey } from '../../src/modules/analytics/analytics.service.js';
import type { AnalyticsReport } from '../../src/modules/analytics/analytics.types.js';
import { FakeAnalyticsRepository } from '../helpers/fake-analytics.repository.js';

const SECRET = 'analytics-test-secret';

const report: AnalyticsReport = {
  generatedAt: new Date('2026-11-27T10:00:00.000Z'),
  users: {
    total: 10,
    new7d: 4,
    active24h: 3,
    active7d: 7,
    retention: {
      d1: { cohort: 5, retained: 2, rate: 0.4 },
      d7: { cohort: 4, retained: 1, rate: 0.25 },
      d30: { cohort: 0, retained: 0, rate: null },
    },
  },
  people: { total: 20, withBirthYear: 12 },
  reminders: { sent7d: 30, failed7d: 2, deliveryRate: 30 / 32 },
  gifts: { wishlistItems: 3, recorded: 2, budgets: 1 },
  features: [{ name: 'feature_dashboard', count: 9 }],
};

describe('hashUserKey', () => {
  it('is stable but one-way and secret-bound', () => {
    const key = hashUserKey(SECRET, 'user1');

    expect(key).toBe(hashUserKey(SECRET, 'user1'));
    expect(key).not.toContain('user1');
    expect(hashUserKey('another-secret', 'user1')).not.toBe(key);
  });
});

describe('AnalyticsService', () => {
  it('stores only whitelisted, bounded properties', async () => {
    const repository = new FakeAnalyticsRepository();
    const analytics = new AnalyticsService(repository, SECRET);

    await analytics.track('user1', 'person_created', {
      hasBirthYear: true,
      interestCount: 2,
      reminderCount: 4,
      notes: 'a private note',
      name: 'سارا',
    });

    expect(repository.records).toHaveLength(1);
    expect(repository.records[0]).toMatchObject({
      name: 'person_created',
      userKey: hashUserKey(SECRET, 'user1'),
      properties: { hasBirthYear: true, interestCount: 2, reminderCount: 4 },
    });
    expect(JSON.stringify(repository.records[0])).not.toContain('private note');
    expect(JSON.stringify(repository.records[0])).not.toContain('user1');
  });

  it('counts a feature once per user per day, not once per tap', async () => {
    const repository = new FakeAnalyticsRepository();
    const analytics = new AnalyticsService(repository, SECRET);

    await analytics.track('user1', 'feature_dashboard');
    await analytics.track('user1', 'feature_dashboard');
    await analytics.track('user2', 'feature_dashboard');
    await analytics.track('user1', 'feature_search');

    expect(repository.records.map((event) => event.name)).toEqual([
      'feature_dashboard',
      'feature_dashboard',
      'feature_search',
    ]);
  });

  it('drops an event outside the catalog', async () => {
    const repository = new FakeAnalyticsRepository();
    const analytics = new AnalyticsService(repository, SECRET);

    await analytics.track('user1', 'not_an_event' as never);

    expect(repository.records).toEqual([]);
  });

  it('never throws when the analytics store fails', async () => {
    const analytics = new AnalyticsService(
      new FakeAnalyticsRepository(null, new Error('database down')),
      SECRET,
    );

    await expect(analytics.track('user1', 'feature_dashboard')).resolves.toBeUndefined();
  });

  it('is a no-op when analytics is disabled', async () => {
    const analytics = new AnalyticsService(null, SECRET);

    await expect(analytics.track('user1', 'feature_dashboard')).resolves.toBeUndefined();
    await expect(analytics.report()).resolves.toBeNull();
  });

  it('forgets the hashed key, never the raw user id', async () => {
    const repository = new FakeAnalyticsRepository();
    const analytics = new AnalyticsService(repository, SECRET);

    await analytics.forgetUser('user1');

    expect(repository.forgotten).toEqual([hashUserKey(SECRET, 'user1')]);
    expect(repository.forgotten[0]).not.toBe('user1');
  });

  it('delegates the aggregate report', async () => {
    const analytics = new AnalyticsService(new FakeAnalyticsRepository(report), SECRET);

    await expect(analytics.report(new Date('2026-11-27T10:00:00.000Z'))).resolves.toBe(report);
  });
});
