import { notificationSlotKey } from '../../src/modules/reminders/reminder.types.js';
import { leaseUntil } from '../../src/modules/reminders/retry.js';
import type { DueTarget } from '../../src/modules/birthdays/birthday.calc.js';
import type {
  BillingPeriod,
  BillingRepository,
  FamilyMemberRecord,
  PaidPlanId,
  PaymentRecord,
  PaymentStatus,
  SubscriptionRecord,
} from '../../src/modules/billing/billing.types.js';
import { addPeriod } from '../../src/modules/billing/plan.catalog.js';
import type {
  DeliveryPerson,
  DueReminderCandidate,
  DueRetry,
  DueSnooze,
  NotificationLogRecord,
  ReminderRecord,
  ReminderRepository,
  ReminderWithPerson,
  SnoozeRecord,
} from '../../src/modules/reminders/reminder.types.js';
import type {
  UserRecord,
  UserRepository,
  UpsertTelegramUserInput,
} from '../../src/modules/users/user.types.js';
import type { Language } from '../../src/shared/i18n/index.js';

/** In-memory reminder repository with a unique constraint on the notification log. */
export class FakeReminderRepository implements ReminderRepository {
  private reminders: ReminderRecord[] = [];
  private logs: NotificationLogRecord[] = [];
  private snoozes: SnoozeRecord[] = [];
  private readonly people = new Map<string, DeliveryPerson>();
  private readonly userTimezones = new Map<string, string>();
  private sequence = 0;

  constructor(private readonly defaultDays: number[] = [7, 3, 1, 0]) {}

  /** Test helper: which timezone a user's reminders are evaluated in. */
  setUserTimezone(userId: string, timezone: string): void {
    this.userTimezones.set(userId, timezone);
  }

  /** Test helper: soft-delete a person without touching their reminders. */
  setPersonDeletedAt(personId: string, deletedAt: Date = new Date()): void {
    const person = this.people.get(personId);
    if (person) person.deletedAt = deletedAt;
  }

  seed(
    person: {
      id: string;
      userId: string;
      name: string;
      birthMonth: number;
      birthDay: number;
      birthYear: number | null;
      notes: string | null;
      deletedAt?: Date | null;
    },
    days: number[] = this.defaultDays,
  ): ReminderWithPerson[] {
    const deliveryPerson: DeliveryPerson = { ...person, interests: [] };
    this.people.set(person.id, deliveryPerson);

    const created = days.map((daysBefore) => {
      this.sequence += 1;
      const record: ReminderRecord = {
        id: `rem${this.sequence}`,
        userId: person.userId,
        personId: person.id,
        daysBefore,
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.reminders.push(record);
      return record;
    });

    return created.map((record) => ({
      ...record,
      person: { ...person, interests: [] },
    }));
  }

  async findForPerson(personId: string, userId: string): Promise<ReminderRecord[]> {
    return this.reminders.filter((item) => item.personId === personId && item.userId === userId);
  }

  async findDueCandidates(
    timezone: string,
    targets: readonly DueTarget[],
  ): Promise<DueReminderCandidate[]> {
    const matches = (person: DeliveryPerson, daysBefore: number): boolean =>
      targets.some(
        (target) =>
          target.month === person.birthMonth &&
          target.daysBefore === daysBefore &&
          target.birthDays.includes(person.birthDay),
      );

    return this.reminders
      .filter((reminder) => {
        const person = this.people.get(reminder.personId);
        return (
          reminder.enabled &&
          person !== undefined &&
          person.deletedAt == null &&
          (this.userTimezones.get(reminder.userId) ?? timezone) === timezone &&
          matches(person, reminder.daysBefore)
        );
      })
      .map((reminder) => ({
        reminder,
        user: { id: reminder.userId, language: 'fa', timezone },
        person: this.people.get(reminder.personId)!,
      }));
  }

  async findEnabledForUser(userId: string): Promise<ReminderWithPerson[]> {
    return this.reminders
      .filter((item) => {
        const person = this.people.get(item.personId);
        return item.userId === userId && item.enabled && person?.deletedAt == null;
      })
      .map((item) => ({
        ...item,
        person: this.people.get(item.personId)!,
      }));
  }

  async setEnabled(
    reminderId: string,
    personId: string,
    userId: string,
    enabled: boolean,
  ): Promise<ReminderRecord | null> {
    const record = this.reminders.find(
      (item) => item.id === reminderId && item.personId === personId && item.userId === userId,
    );
    if (!record) return null;
    record.enabled = enabled;
    return record;
  }

  async ensureForPerson(
    userId: string,
    personId: string,
    daysBefore: number[],
  ): Promise<ReminderRecord[]> {
    const existing = await this.findForPerson(personId, userId);
    const missing = daysBefore.filter((days) => !existing.some((item) => item.daysBefore === days));

    const created = missing.map((days) => {
      this.sequence += 1;
      const record: ReminderRecord = {
        id: `rem${this.sequence}`,
        userId,
        personId,
        daysBefore: days,
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.reminders.push(record);
      return record;
    });

    return [...existing, ...created];
  }

  async deleteForPerson(personId: string): Promise<number> {
    const before = this.reminders.length;
    this.reminders = this.reminders.filter((item) => item.personId !== personId);
    this.logs = this.logs.filter((item) => item.personId !== personId);
    this.snoozes = this.snoozes.filter((item) => item.personId !== personId);
    return before - this.reminders.length;
  }

  async resetDeliveryStateForPerson(personId: string, userId: string): Promise<void> {
    this.logs = this.logs.filter((item) => !(item.personId === personId && item.userId === userId));
    this.snoozes = this.snoozes.filter(
      (item) => !(item.personId === personId && item.userId === userId),
    );
  }

  async findLog(
    userId: string,
    personId: string,
    birthdayYear: number,
    daysBefore: number,
  ): Promise<NotificationLogRecord | null> {
    return (
      this.logs.find(
        (log) =>
          log.userId === userId &&
          log.personId === personId &&
          log.birthdayYear === birthdayYear &&
          log.daysBefore === daysBefore,
      ) ?? null
    );
  }

  async findHandledSlotKeys(userId: string): Promise<Set<string>> {
    return new Set(
      this.logs
        .filter((log) => log.userId === userId)
        .map((log) => notificationSlotKey(log.personId, log.birthdayYear, log.daysBefore)),
    );
  }

  async findHandledSlotKeysForUsers(
    userIds: readonly string[],
    years: readonly number[],
  ): Promise<Map<string, Set<string>>> {
    const wanted = new Set(userIds);
    const byUser = new Map<string, Set<string>>();

    for (const log of this.logs) {
      if (!wanted.has(log.userId) || !years.includes(log.birthdayYear)) continue;
      let slots = byUser.get(log.userId);
      if (!slots) {
        slots = new Set();
        byUser.set(log.userId, slots);
      }
      slots.add(notificationSlotKey(log.personId, log.birthdayYear, log.daysBefore));
    }

    return byUser;
  }

  async findEnabledSlotKeysForUsers(userIds: readonly string[]): Promise<Set<string>> {
    const wanted = new Set(userIds);
    return new Set(
      this.reminders
        .filter((reminder) => wanted.has(reminder.userId) && reminder.enabled)
        .map((reminder) => `${reminder.personId}:${reminder.daysBefore}`),
    );
  }

  async findLogByIdForUser(logId: string, userId: string): Promise<NotificationLogRecord | null> {
    const log = this.logs.find((item) => item.id === logId && item.userId === userId);
    if (!log || this.people.get(log.personId)?.deletedAt != null) return null;
    return log;
  }

  async claimNotification(input: {
    userId: string;
    personId: string;
    birthdayYear: number;
    daysBefore: number;
  }): Promise<NotificationLogRecord | null> {
    if (await this.findLog(input.userId, input.personId, input.birthdayYear, input.daysBefore)) {
      return null;
    }
    this.sequence += 1;
    const record: NotificationLogRecord = {
      id: `log${this.sequence}`,
      ...input,
      status: 'pending',
      attempts: 1,
      nextAttemptAt: new Date(),
      lastError: null,
      sentAt: null,
    };
    this.logs.push(record);
    return record;
  }

  async markSent(logId: string, sentAt: Date): Promise<void> {
    const log = this.logs.find((item) => item.id === logId);
    if (!log) return;
    log.status = 'sent';
    log.sentAt = sentAt;
    log.lastError = null;
  }

  async scheduleRetry(
    logId: string,
    attempt: number,
    nextAttemptAt: Date,
    error: string,
  ): Promise<void> {
    const log = this.logs.find((item) => item.id === logId);
    if (!log) return;
    log.status = 'pending';
    log.attempts = attempt;
    log.nextAttemptAt = nextAttemptAt;
    log.lastError = error;
  }

  async markFailed(logId: string, error: string): Promise<void> {
    const log = this.logs.find((item) => item.id === logId);
    if (!log) return;
    log.status = 'failed';
    log.lastError = error;
  }

  async findDueRetries(now: Date, limit: number): Promise<DueRetry[]> {
    return this.logs
      .filter((log) => log.status === 'pending' && log.nextAttemptAt <= now)
      .slice(0, limit)
      .map((log) => ({ log, userId: log.userId, person: this.personOf(log.personId) }));
  }

  async leaseRetry(logId: string, now: Date): Promise<boolean> {
    const log = this.logs.find((item) => item.id === logId);
    if (!log || log.status !== 'pending' || log.nextAttemptAt > now) return false;
    log.nextAttemptAt = leaseUntil(now);
    return true;
  }

  async leaseSnooze(snoozeId: string, now: Date): Promise<boolean> {
    const snooze = this.snoozes.find((item) => item.id === snoozeId);
    if (!snooze || snooze.status !== 'pending' || snooze.nextAttemptAt > now) return false;
    snooze.nextAttemptAt = leaseUntil(now);
    return true;
  }

  // --- Snooze ---------------------------------------------------------------

  async upsertSnooze(input: {
    userId: string;
    personId: string;
    birthdayYear: number;
    daysBefore: number;
    deliverAt: Date;
  }): Promise<SnoozeRecord> {
    const existing = await this.findSnooze(
      input.userId,
      input.personId,
      input.birthdayYear,
      input.daysBefore,
    );

    if (existing) {
      existing.deliverAt = input.deliverAt;
      existing.nextAttemptAt = input.deliverAt;
      existing.status = 'pending';
      existing.attempts = 0;
      existing.lastError = null;
      return existing;
    }

    this.sequence += 1;
    const record: SnoozeRecord = {
      id: `snz${this.sequence}`,
      userId: input.userId,
      personId: input.personId,
      birthdayYear: input.birthdayYear,
      daysBefore: input.daysBefore,
      deliverAt: input.deliverAt,
      status: 'pending',
      attempts: 0,
      nextAttemptAt: input.deliverAt,
      lastError: null,
      sentAt: null,
    };
    this.snoozes.push(record);
    return record;
  }

  async findSnooze(
    userId: string,
    personId: string,
    birthdayYear: number,
    daysBefore: number,
  ): Promise<SnoozeRecord | null> {
    return (
      this.snoozes.find(
        (item) =>
          item.userId === userId &&
          item.personId === personId &&
          item.birthdayYear === birthdayYear &&
          item.daysBefore === daysBefore,
      ) ?? null
    );
  }

  async markSnoozeSent(snoozeId: string, sentAt: Date): Promise<void> {
    const snooze = this.snoozes.find((item) => item.id === snoozeId);
    if (!snooze) return;
    snooze.status = 'sent';
    snooze.sentAt = sentAt;
    snooze.lastError = null;
  }

  async scheduleSnoozeRetry(
    snoozeId: string,
    attempt: number,
    nextAttemptAt: Date,
    error: string,
  ): Promise<void> {
    const snooze = this.snoozes.find((item) => item.id === snoozeId);
    if (!snooze) return;
    snooze.status = 'pending';
    snooze.attempts = attempt;
    snooze.nextAttemptAt = nextAttemptAt;
    snooze.lastError = error;
  }

  async markSnoozeFailed(snoozeId: string, error: string): Promise<void> {
    const snooze = this.snoozes.find((item) => item.id === snoozeId);
    if (!snooze) return;
    snooze.status = 'failed';
    snooze.lastError = error;
  }

  async findDueSnoozes(now: Date, limit: number): Promise<DueSnooze[]> {
    return this.snoozes
      .filter((item) => item.status === 'pending' && item.nextAttemptAt <= now)
      .slice(0, limit)
      .map((snooze) => ({ snooze, person: this.personOf(snooze.personId) }));
  }

  private personOf(personId: string): DeliveryPerson {
    return (
      this.people.get(personId) ?? {
        id: personId,
        name: 'Sara',
        birthMonth: 7,
        birthDay: 18,
        birthYear: 1380,
        notes: null,
        interests: [],
        deletedAt: null,
      }
    );
  }

  /** Test helper. */
  logCount(): number {
    return this.logs.length;
  }

  /** Test helper: snooze rows currently stored. */
  snoozeCount(): number {
    return this.snoozes.length;
  }
}

export class FakeUserRepository implements UserRepository {
  private sequence = 0;

  constructor(private readonly users: UserRecord[]) {}

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.id === id) ?? null;
  }

  async findByTelegramId(telegramId: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.telegramId === telegramId) ?? null;
  }

  async create(input: UpsertTelegramUserInput): Promise<UserRecord> {
    this.sequence += 1;
    const user: UserRecord = {
      id: `generated${this.sequence}`,
      telegramId: input.telegramId,
      username: input.username ?? null,
      firstName: input.firstName ?? null,
      lastName: input.lastName ?? null,
      timezone: input.timezone,
      language: input.language,
      reminderEnabled: true,
      aiConsentAt: null,
      aiConsentVersion: null,
      lastSeenAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.push(user);
    return user;
  }

  async updateProfile(): Promise<UserRecord> {
    throw new Error('not used in these tests');
  }

  async updateSettings(): Promise<UserRecord> {
    throw new Error('not used in these tests');
  }

  async touchLastSeen(): Promise<void> {
    // no-op
  }

  /** Test helper: flip the global reminder switch without rebuilding the repo. */
  setReminderEnabled(userId: string, enabled: boolean): void {
    const user = this.users.find((item) => item.id === userId);
    if (user) user.reminderEnabled = enabled;
  }

  /** Test helper: users left in the store. */
  async delete(id: string): Promise<void> {
    const index = this.users.findIndex((user) => user.id === id);
    if (index >= 0) this.users.splice(index, 1);
  }

  /** Test helper. */
  count(): number {
    return this.users.length;
  }

  async findUsersWithRemindersEnabled(): Promise<
    Pick<UserRecord, 'id' | 'timezone' | 'language'>[]
  > {
    return this.users
      .filter((user) => user.reminderEnabled)
      .map((user) => ({ id: user.id, timezone: user.timezone, language: user.language }));
  }

  async findReminderTimezones(): Promise<string[]> {
    return [
      ...new Set(this.users.filter((user) => user.reminderEnabled).map((user) => user.timezone)),
    ];
  }
}

/**
 * In-memory billing repository.
 *
 * It mirrors the two properties the payment tests care about: one subscription
 * per user with period extension, and `finalizePayment` being idempotent.
 */
export class FakeBillingRepository implements BillingRepository {
  private readonly subscriptions = new Map<string, SubscriptionRecord>();
  private readonly memberships = new Map<string, { ownerUserId: string; createdAt: Date }>();
  private readonly inviteCodes = new Map<string, string>();
  private readonly payments = new Map<string, PaymentRecord>();
  private sequence = 0;

  async findSubscription(userId: string): Promise<SubscriptionRecord | null> {
    return this.subscriptions.get(userId) ?? null;
  }

  async findMembership(
    memberUserId: string,
  ): Promise<{ ownerUserId: string; createdAt: Date } | null> {
    return this.memberships.get(memberUserId) ?? null;
  }

  async findFamilyMembers(ownerUserId: string): Promise<FamilyMemberRecord[]> {
    return [...this.memberships.entries()]
      .filter(([, membership]) => membership.ownerUserId === ownerUserId)
      .map(([memberUserId, membership]) => ({
        memberUserId,
        telegramId: memberUserId,
        firstName: null,
        username: null,
        createdAt: membership.createdAt,
      }));
  }

  async countFamilyMembers(ownerUserId: string): Promise<number> {
    return [...this.memberships.values()].filter(
      (membership) => membership.ownerUserId === ownerUserId,
    ).length;
  }

  async createMembership(ownerUserId: string, memberUserId: string): Promise<void> {
    if (this.memberships.has(memberUserId)) {
      const error = new Error('unique constraint');
      Object.assign(error, { code: 'P2002' });
      throw error;
    }
    this.memberships.set(memberUserId, { ownerUserId, createdAt: new Date() });
  }

  async deleteMembership(memberUserId: string): Promise<boolean> {
    return this.memberships.delete(memberUserId);
  }

  async deleteFamilyMember(ownerUserId: string, memberUserId: string): Promise<boolean> {
    const membership = this.memberships.get(memberUserId);
    if (!membership || membership.ownerUserId !== ownerUserId) return false;
    return this.memberships.delete(memberUserId);
  }

  async findUserByInviteCode(code: string): Promise<{ id: string } | null> {
    for (const [userId, stored] of this.inviteCodes) {
      if (stored === code) return { id: userId };
    }
    return null;
  }

  async getInviteCode(userId: string): Promise<string | null> {
    return this.inviteCodes.get(userId) ?? null;
  }

  async setInviteCode(userId: string, code: string): Promise<void> {
    if ([...this.inviteCodes.entries()].some(([other, value]) => other !== userId && value === code)) {
      const error = new Error('unique constraint');
      Object.assign(error, { code: 'P2002' });
      throw error;
    }
    this.inviteCodes.set(userId, code);
  }

  async findPaymentById(paymentId: string): Promise<PaymentRecord | null> {
    return this.payments.get(paymentId) ?? null;
  }

  async findPaymentByAuthority(authority: string): Promise<PaymentRecord | null> {
    return [...this.payments.values()].find((payment) => payment.authority === authority) ?? null;
  }

  async findPaymentByProviderRef(providerRef: string): Promise<PaymentRecord | null> {
    return [...this.payments.values()].find((payment) => payment.providerRef === providerRef) ?? null;
  }

  async createPayment(input: {
    userId: string;
    plan: PaidPlanId;
    billingPeriod: BillingPeriod;
    amount: number;
    currency: PaymentRecord['currency'];
    method: PaymentRecord['method'];
    expiresAt: Date;
  }): Promise<PaymentRecord> {
    this.sequence += 1;
    const now = new Date();
    const payment: PaymentRecord = {
      id: `pay${this.sequence}`,
      ...input,
      status: 'pending',
      providerRef: null,
      authority: null,
      receiptText: null,
      metadata: null,
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.payments.set(payment.id, payment);
    return payment;
  }

  async updatePayment(
    paymentId: string,
    input: {
      status?: PaymentStatus;
      providerRef?: string | null;
      authority?: string | null;
      receiptText?: string | null;
      metadata?: unknown;
    },
  ): Promise<PaymentRecord | null> {
    const payment = this.payments.get(paymentId);
    if (!payment) return null;
    Object.assign(payment, input, { updatedAt: new Date() });
    return payment;
  }

  async finalizePayment(
    paymentId: string,
    now: Date,
    options: { allowExpired?: boolean } = {},
  ): Promise<{ payment: PaymentRecord; subscription: SubscriptionRecord } | null> {
    const payment = this.payments.get(paymentId);
    if (!payment || payment.status !== 'pending') return null;
    if (payment.expiresAt <= now && options.allowExpired !== true) {
      payment.status = 'expired';
      return null;
    }

    payment.status = 'paid';
    payment.paidAt = now;
    const existing = this.subscriptions.get(payment.userId);
    const base =
      existing &&
      existing.status === 'active' &&
      existing.plan === payment.plan &&
      existing.currentPeriodEnd > now
        ? existing.currentPeriodEnd
        : now;
    this.sequence += 1;
    const subscription: SubscriptionRecord = {
      id: `sub${this.sequence}`,
      userId: payment.userId,
      plan: payment.plan,
      status: 'active',
      currentPeriodEnd: addPeriod(base, payment.billingPeriod),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.subscriptions.set(payment.userId, subscription);
    return { payment, subscription };
  }

  async listPendingManualPayments(limit: number): Promise<PaymentRecord[]> {
    return [...this.payments.values()]
      .filter(
        (payment) =>
          payment.status === 'pending' &&
          (payment.method === 'card' || payment.method === 'crypto'),
      )
      .slice(0, limit);
  }

  /** Test helper. */
  setSubscription(userId: string, plan: PaidPlanId, currentPeriodEnd: Date): void {
    this.subscriptions.set(userId, {
      id: `sub-${userId}`,
      userId,
      plan,
      status: 'active',
      currentPeriodEnd,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
}

export function fakeUser(overrides: Partial<UserRecord> = {}): UserRecord {
  const language: Language = overrides.language ?? 'fa';
  return {
    id: 'user1',
    telegramId: '100200300',
    username: 'sara_user',
    firstName: 'Sara',
    lastName: null,
    timezone: 'Asia/Tehran',
    language,
    reminderEnabled: true,
    aiConsentAt: null,
    aiConsentVersion: null,
    lastSeenAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}
