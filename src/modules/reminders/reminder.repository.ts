import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import { DEFAULT_LANGUAGE, isSupportedLanguage, type Language } from '../../shared/i18n/index.js';
import type { DueTarget } from '../birthdays/birthday.calc.js';
import { notificationSlotKey } from './reminder.types.js';
import { leaseUntil } from './retry.js';
import type {
  DeliveryStatus,
  DueReminderCandidate,
  DueRetry,
  DueSnooze,
  NotificationLogRecord,
  ReminderRecord,
  ReminderRepository,
  ReminderWithPerson,
  SnoozeRecord,
} from './reminder.types.js';

function toLanguage(value: string): Language {
  return isSupportedLanguage(value) ? value : DEFAULT_LANGUAGE;
}

function toReminderRecord(row: {
  id: string;
  userId: string;
  personId: string;
  daysBefore: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}): ReminderRecord {
  return { ...row };
}

function toLogRecord(row: {
  id: string;
  userId: string;
  personId: string;
  birthdayYear: number;
  daysBefore: number;
  status: string;
  attempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  sentAt: Date | null;
}): NotificationLogRecord {
  return {
    ...row,
    status: row.status as DeliveryStatus,
  };
}

function toSnoozeRecord(row: {
  id: string;
  userId: string;
  personId: string;
  birthdayYear: number;
  daysBefore: number;
  deliverAt: Date;
  status: string;
  attempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  sentAt: Date | null;
}): SnoozeRecord {
  return {
    ...row,
    status: row.status as DeliveryStatus,
  };
}

/**
 * The person fields a notification needs to render itself.
 *
 * Shared by the retry pass, the snooze pass and the main send: a delivery that
 * cannot name the person is not worth retrying, and three copies of this list
 * would eventually disagree.
 */
const personForDelivery = {
  select: {
    id: true,
    name: true,
    birthMonth: true,
    birthDay: true,
    birthYear: true,
    notes: true,
    deletedAt: true,
    // `as const` so the literal order survives the `satisfies` widening.
    interests: { select: { id: true, title: true }, orderBy: { createdAt: 'asc' as const } },
  },
} satisfies Prisma.PersonDefaultArgs;

export class PrismaReminderRepository implements ReminderRepository {
  constructor(private readonly db: PrismaClient) {}

  async findForPerson(personId: string, userId: string): Promise<ReminderRecord[]> {
    const rows = await this.db.reminder.findMany({
      where: { personId, userId },
      orderBy: { daysBefore: 'desc' },
    });
    return rows.map(toReminderRecord);
  }

  /**
   * One timezone's due reminders, filtered by month/day/offset in SQL.
   *
   * `targets` comes from `dueTargetsFor(today, offsets)` and is at most six
   * triples, so this is a handful of indexed joins rather than a scan of every
   * user. The notification log is deliberately not joined here: the caller
   * batches those lookups for every candidate at once.
   */
  async findDueCandidates(
    timezone: string,
    targets: readonly DueTarget[],
  ): Promise<DueReminderCandidate[]> {
    if (targets.length === 0) return [];

    const rows = await this.db.reminder.findMany({
      where: {
        enabled: true,
        user: { reminderEnabled: true, timezone },
        person: { deletedAt: null },
        OR: targets.map((target) => ({
          daysBefore: target.daysBefore,
          person: {
            birthMonth: target.month,
            birthDay: { in: target.birthDays },
          },
        })),
      },
      include: {
        user: { select: { id: true, language: true, timezone: true } },
        person: personForDelivery,
      },
    });

    return rows.map((row) => ({
      reminder: toReminderRecord(row),
      user: {
        id: row.user.id,
        language: toLanguage(row.user.language),
        timezone: row.user.timezone,
      },
      person: row.person,
    }));
  }

  async findEnabledForUser(userId: string): Promise<ReminderWithPerson[]> {
    const rows = await this.db.reminder.findMany({
      where: { userId, enabled: true, person: { deletedAt: null } },
      orderBy: { daysBefore: 'desc' },
      include: {
        person: {
          select: {
            id: true,
            name: true,
            birthMonth: true,
            birthDay: true,
            birthYear: true,
            notes: true,
            interests: { select: { id: true, title: true }, orderBy: { createdAt: 'asc' } },
          },
        },
      },
    });

    return rows.map((row) => ({ ...toReminderRecord(row), person: row.person }));
  }

  async setEnabled(
    reminderId: string,
    personId: string,
    userId: string,
    enabled: boolean,
  ): Promise<ReminderRecord | null> {
    const result = await this.db.reminder.updateMany({
      where: { id: reminderId, personId, userId },
      data: { enabled },
    });
    if (result.count === 0) return null;
    const row = await this.db.reminder.findUnique({ where: { id: reminderId } });
    return row ? toReminderRecord(row) : null;
  }

  async ensureForPerson(
    userId: string,
    personId: string,
    daysBefore: number[],
  ): Promise<ReminderRecord[]> {
    if (daysBefore.length === 0) return [];
    await this.db.reminder.createMany({
      data: daysBefore.map((days) => ({ userId, personId, daysBefore: days, enabled: true })),
      skipDuplicates: true,
    });
    const rows = await this.db.reminder.findMany({
      where: { personId, userId },
      orderBy: { daysBefore: 'desc' },
    });
    return rows.map(toReminderRecord);
  }

  /**
   * Removes every reminder of a person and every delivery row that references
   * them.
   *
   * The soft-deleted person is gone from every read path, but a `pending`
   * notification log or snooze would otherwise still be picked up by the retry
   * pass and deliver a reminder for somebody the user deliberately deleted.
   */
  async deleteForPerson(personId: string): Promise<number> {
    const [reminders] = await this.db.$transaction([
      this.db.reminder.deleteMany({ where: { personId } }),
      this.db.notificationLog.deleteMany({ where: { personId } }),
      this.db.snooze.deleteMany({ where: { personId } }),
    ]);
    return reminders.count;
  }

  /**
   * Drops the duplicate-send history after the birthday date itself changed.
   *
   * Slot identity is (person, Jalali year, offset), so without this an edit
   * from Mehr 18 to Aban 2 would keep the old year's slots marked as handled
   * and silently skip every reminder for the new date.
   */
  async resetDeliveryStateForPerson(personId: string, userId: string): Promise<void> {
    await this.db.$transaction([
      this.db.notificationLog.deleteMany({ where: { personId, userId } }),
      this.db.snooze.deleteMany({ where: { personId, userId } }),
    ]);
  }

  async findLog(
    userId: string,
    personId: string,
    birthdayYear: number,
    daysBefore: number,
  ): Promise<NotificationLogRecord | null> {
    const row = await this.db.notificationLog.findUnique({
      where: {
        userId_personId_birthdayYear_daysBefore: { userId, personId, birthdayYear, daysBefore },
      },
    });
    return row ? toLogRecord(row) : null;
  }

  async findLogByIdForUser(logId: string, userId: string): Promise<NotificationLogRecord | null> {
    const row = await this.db.notificationLog.findFirst({
      where: { id: logId, userId, person: { deletedAt: null } },
    });
    return row ? toLogRecord(row) : null;
  }

  /**
   * Every slot this user has a delivery row for, whatever its status.
   *
   * A `pending` row is a delivery in flight or awaiting retry, so it is already
   * owned by the retry pass; reporting it as fresh would re-claim it on every
   * tick. Kept for small call sites and tests; the scheduler uses the batched
   * form below.
   */
  async findHandledSlotKeys(userId: string): Promise<Set<string>> {
    const rows = await this.db.notificationLog.findMany({
      where: { userId },
      select: { personId: true, birthdayYear: true, daysBefore: true },
    });
    return new Set(
      rows.map((row) => notificationSlotKey(row.personId, row.birthdayYear, row.daysBefore)),
    );
  }

  /**
   * Batched handled-slot lookup for one scheduler tick.
   *
   * Bounded to the years that can be due (this one and the next), so the query
   * does not grow with every birthday the bot has ever delivered.
   */
  async findHandledSlotKeysForUsers(
    userIds: readonly string[],
    years: readonly number[],
  ): Promise<Map<string, Set<string>>> {
    if (userIds.length === 0 || years.length === 0) return new Map();

    const byUser = new Map<string, Set<string>>();
    // PostgreSQL has a hard bind-parameter limit (65535). A popular birthday
    // can make every user due at once, so the ID list is chunked rather than
    // handed to one `IN (...)` that would fail at scale.
    const CHUNK_SIZE = 2_000;

    for (let start = 0; start < userIds.length; start += CHUNK_SIZE) {
      const chunk = userIds.slice(start, start + CHUNK_SIZE);
      const rows = await this.db.notificationLog.findMany({
        where: { userId: { in: chunk }, birthdayYear: { in: [...years] } },
        select: { userId: true, personId: true, birthdayYear: true, daysBefore: true },
      });

      for (const row of rows) {
        let slots = byUser.get(row.userId);
        if (!slots) {
          slots = new Set();
          byUser.set(row.userId, slots);
        }
        slots.add(notificationSlotKey(row.personId, row.birthdayYear, row.daysBefore));
      }
    }

    return byUser;
  }

  /** `personId:daysBefore` of every reminder still enabled for these users. */
  async findEnabledSlotKeysForUsers(userIds: readonly string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();

    const rows = await this.db.reminder.findMany({
      where: {
        userId: { in: [...userIds] },
        enabled: true,
        person: { deletedAt: null },
      },
      select: { personId: true, daysBefore: true },
    });

    return new Set(rows.map((row) => `${row.personId}:${row.daysBefore}`));
  }

  async claimNotification(input: {
    userId: string;
    personId: string;
    birthdayYear: number;
    daysBefore: number;
  }): Promise<NotificationLogRecord | null> {
    try {
      const row = await this.db.notificationLog.create({ data: input });
      return toLogRecord(row);
    } catch (error) {
      // Unique constraint violation => another run already claimed this notification.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return null;
      }
      throw error;
    }
  }

  async markSent(logId: string, sentAt: Date): Promise<void> {
    await this.db.notificationLog.updateMany({
      where: { id: logId },
      data: { status: 'sent', sentAt, lastError: null },
    });
  }

  async scheduleRetry(
    logId: string,
    attempt: number,
    nextAttemptAt: Date,
    error: string,
  ): Promise<void> {
    await this.db.notificationLog.updateMany({
      where: { id: logId },
      data: { status: 'pending', attempts: attempt, nextAttemptAt, lastError: error },
    });
  }

  async markFailed(logId: string, error: string): Promise<void> {
    await this.db.notificationLog.updateMany({
      where: { id: logId },
      data: { status: 'failed', lastError: error },
    });
  }

  /**
   * Pending slots whose backoff has elapsed.
   *
   * The person is joined in because a retry has to re-render the message: the
   * log row alone knows a person id, not a name or a birthday.
   */
  async findDueRetries(now: Date, limit: number): Promise<DueRetry[]> {
    const rows = await this.db.notificationLog.findMany({
      where: { status: 'pending', nextAttemptAt: { lte: now } },
      include: { person: personForDelivery },
      orderBy: { nextAttemptAt: 'asc' },
      take: limit,
    });

    return rows.map((row) => ({
      log: toLogRecord(row),
      userId: row.userId,
      person: row.person,
    }));
  }

  // --- Snooze (§3.5) --------------------------------------------------------

  async upsertSnooze(input: {
    userId: string;
    personId: string;
    birthdayYear: number;
    daysBefore: number;
    deliverAt: Date;
  }): Promise<SnoozeRecord> {
    // Re-snoozing replaces the pending row rather than stacking a second one:
    // the user is changing their mind, not queueing two messages.
    return toSnoozeRecord(
      await this.db.snooze.upsert({
        where: {
          userId_personId_birthdayYear_daysBefore: {
            userId: input.userId,
            personId: input.personId,
            birthdayYear: input.birthdayYear,
            daysBefore: input.daysBefore,
          },
        },
        create: { ...input, nextAttemptAt: input.deliverAt },
        update: {
          deliverAt: input.deliverAt,
          nextAttemptAt: input.deliverAt,
          status: 'pending',
          // A fresh snooze gets a fresh attempt budget; the previous failure
          // was about the old delivery time, not the user's decision to delay.
          attempts: 0,
          lastError: null,
        },
      }),
    );
  }

  async findSnooze(
    userId: string,
    personId: string,
    birthdayYear: number,
    daysBefore: number,
  ): Promise<SnoozeRecord | null> {
    const row = await this.db.snooze.findUnique({
      where: {
        userId_personId_birthdayYear_daysBefore: { userId, personId, birthdayYear, daysBefore },
      },
    });
    return row ? toSnoozeRecord(row) : null;
  }

  /**
   * Takes exclusive ownership of a due retry.
   *
   * The predicate repeats the one `findDueRetries` filtered on, which is what
   * makes this safe: two workers can both read the row, but the second `UPDATE`
   * matches nothing because the first already moved `nextAttemptAt` into the
   * future. No new column and no explicit lock — the same timestamp the query
   * reads doubles as the lock.
   */
  async leaseRetry(logId: string, now: Date): Promise<boolean> {
    const { count } = await this.db.notificationLog.updateMany({
      where: { id: logId, status: 'pending', nextAttemptAt: { lte: now } },
      data: { nextAttemptAt: leaseUntil(now) },
    });
    return count === 1;
  }

  async leaseSnooze(snoozeId: string, now: Date): Promise<boolean> {
    const { count } = await this.db.snooze.updateMany({
      where: { id: snoozeId, status: 'pending', nextAttemptAt: { lte: now } },
      data: { nextAttemptAt: leaseUntil(now) },
    });
    return count === 1;
  }

  async markSnoozeSent(snoozeId: string, sentAt: Date): Promise<void> {
    await this.db.snooze.updateMany({
      where: { id: snoozeId },
      data: { status: 'sent', sentAt, lastError: null },
    });
  }

  async scheduleSnoozeRetry(
    snoozeId: string,
    attempt: number,
    nextAttemptAt: Date,
    error: string,
  ): Promise<void> {
    await this.db.snooze.updateMany({
      where: { id: snoozeId },
      data: { status: 'pending', attempts: attempt, nextAttemptAt, lastError: error },
    });
  }

  async markSnoozeFailed(snoozeId: string, error: string): Promise<void> {
    await this.db.snooze.updateMany({
      where: { id: snoozeId },
      data: { status: 'failed', lastError: error },
    });
  }

  async findDueSnoozes(now: Date, limit: number): Promise<DueSnooze[]> {
    const rows = await this.db.snooze.findMany({
      where: { status: 'pending', nextAttemptAt: { lte: now } },
      include: { person: personForDelivery },
      orderBy: { nextAttemptAt: 'asc' },
      take: limit,
    });

    return rows.map((row) => ({ snooze: toSnoozeRecord(row), person: row.person }));
  }
}
