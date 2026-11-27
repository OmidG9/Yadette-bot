import type { PrismaClient } from '@prisma/client';
import {
  ANALYTICS_EVENTS,
  type AnalyticsEventInput,
  type AnalyticsEventName,
  type AnalyticsReport,
  type AnalyticsRepository,
  type RetentionMetric,
} from './analytics.types.js';

const DAY_MS = 86_400_000;

interface RetentionRow {
  d1Cohort: bigint;
  d1Retained: bigint;
  d7Cohort: bigint;
  d7Retained: bigint;
  d30Cohort: bigint;
  d30Retained: bigint;
}

function metric(cohort: number, retained: number): RetentionMetric {
  return { cohort, retained, rate: cohort === 0 ? null : retained / cohort };
}

function isKnownEvent(name: string): name is AnalyticsEventName {
  return (ANALYTICS_EVENTS as readonly string[]).includes(name);
}

/**
 * Reporting over the existing tables plus the event stream.
 *
 * `retention` is a single aggregate SQL statement because the alternative —
 * loading every user and comparing two dates in JS — grows with the user table
 * and has no place in a Telegram command.
 */
export class PrismaAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly db: PrismaClient) {}

  async record(input: AnalyticsEventInput): Promise<void> {
    await this.db.analyticsEvent.create({
      data: {
        userKey: input.userKey,
        name: input.name,
        properties: input.properties ?? undefined,
      },
    });
  }

  async forgetUser(userKey: string): Promise<void> {
    await this.db.analyticsEvent.deleteMany({ where: { userKey } });
  }

  async report(now: Date): Promise<AnalyticsReport> {
    const since24h = new Date(now.getTime() - DAY_MS);
    const since7d = new Date(now.getTime() - 7 * DAY_MS);
    const since30d = new Date(now.getTime() - 30 * DAY_MS);

    const [total, new7d, active24h, active7d] = await Promise.all([
      this.db.user.count(),
      this.db.user.count({ where: { createdAt: { gte: since7d } } }),
      this.db.user.count({ where: { lastSeenAt: { gte: since24h } } }),
      this.db.user.count({ where: { lastSeenAt: { gte: since7d } } }),
    ]);

    const [people, withBirthYear] = await Promise.all([
      this.db.person.count({ where: { deletedAt: null } }),
      this.db.person.count({ where: { deletedAt: null, birthYear: { not: null } } }),
    ]);

    const [sent7d, failed7d] = await Promise.all([
      this.db.notificationLog.count({ where: { createdAt: { gte: since7d }, status: 'sent' } }),
      this.db.notificationLog.count({ where: { createdAt: { gte: since7d }, status: 'failed' } }),
    ]);

    const [wishlistItems, recorded, budgets] = await Promise.all([
      this.db.wishlistItem.count(),
      this.db.gift.count(),
      this.db.giftBudget.count(),
    ]);

    const [retentionRow] = await this.db.$queryRaw<RetentionRow[]>`
      SELECT
        COUNT(*) FILTER (WHERE "createdAt" <= NOW() - INTERVAL '1 day') AS "d1Cohort",
        COUNT(*) FILTER (
          WHERE "createdAt" <= NOW() - INTERVAL '1 day'
            AND "lastSeenAt" >= "createdAt" + INTERVAL '1 day'
        ) AS "d1Retained",
        COUNT(*) FILTER (WHERE "createdAt" <= NOW() - INTERVAL '7 days') AS "d7Cohort",
        COUNT(*) FILTER (
          WHERE "createdAt" <= NOW() - INTERVAL '7 days'
            AND "lastSeenAt" >= "createdAt" + INTERVAL '7 days'
        ) AS "d7Retained",
        COUNT(*) FILTER (WHERE "createdAt" <= NOW() - INTERVAL '30 days') AS "d30Cohort",
        COUNT(*) FILTER (
          WHERE "createdAt" <= NOW() - INTERVAL '30 days'
            AND "lastSeenAt" >= "createdAt" + INTERVAL '30 days'
        ) AS "d30Retained"
      FROM "User"
    `;

    const d1 = Number(retentionRow?.d1Cohort ?? 0);
    const d1Retained = Number(retentionRow?.d1Retained ?? 0);
    const d7 = Number(retentionRow?.d7Cohort ?? 0);
    const d7Retained = Number(retentionRow?.d7Retained ?? 0);
    const d30 = Number(retentionRow?.d30Cohort ?? 0);
    const d30Retained = Number(retentionRow?.d30Retained ?? 0);

    const featureRows = await this.db.analyticsEvent.groupBy({
      by: ['name'],
      where: { createdAt: { gte: since30d } },
      _count: { _all: true },
    });

    const features = featureRows
      .filter((row) => isKnownEvent(row.name))
      .map((row) => ({
        name: row.name as AnalyticsEventName,
        count: row._count._all,
      }))
      .sort((a, b) => b.count - a.count);

    const delivered = sent7d + failed7d;

    return {
      generatedAt: now,
      users: {
        total,
        new7d,
        active24h,
        active7d,
        retention: {
          d1: metric(d1, d1Retained),
          d7: metric(d7, d7Retained),
          d30: metric(d30, d30Retained),
        },
      },
      people: { total: people, withBirthYear },
      reminders: {
        sent7d,
        failed7d,
        deliveryRate: delivered === 0 ? null : sent7d / delivered,
      },
      gifts: { wishlistItems, recorded, budgets },
      features,
    };
  }
}
