import type { Language } from '../../shared/i18n/index.js';

/** Persistence-facing shape of a user. */
export interface UserRecord {
  id: string;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  timezone: string;
  language: Language;
  reminderEnabled: boolean;
  /** Phase 3 — when the user accepted the AI privacy policy, if ever. */
  aiConsentAt: Date | null;
  /** Version of the accepted policy; an old version stops authorizing requests. */
  aiConsentVersion: number | null;
  lastSeenAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertTelegramUserInput {
  telegramId: string;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  timezone: string;
  language: Language;
}

export interface UpdateUserSettingsInput {
  timezone?: string;
  language?: Language;
  reminderEnabled?: boolean;
}

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByTelegramId(telegramId: string): Promise<UserRecord | null>;
  create(input: UpsertTelegramUserInput): Promise<UserRecord>;
  updateProfile(
    id: string,
    input: Pick<UpsertTelegramUserInput, 'username' | 'firstName' | 'lastName'>,
  ): Promise<UserRecord>;
  updateSettings(id: string, input: UpdateUserSettingsInput): Promise<UserRecord>;
  touchLastSeen(id: string): Promise<void>;
  /**
   * Removes the user row. Every child table hangs off it with
   * `ON DELETE CASCADE`, so this also erases people, interests, reminders,
   * notification logs and conversation state. Must be idempotent.
   */
  delete(id: string): Promise<void>;
  /** Users with reminders globally enabled, used by diagnostics and tests. */
  findUsersWithRemindersEnabled(): Promise<Pick<UserRecord, 'id' | 'timezone' | 'language'>[]>;
  /**
   * Distinct timezones among users with reminders enabled.
   *
   * The scheduler evaluates due dates per timezone, so this is what lets it do
   * a handful of queries per tick instead of one per user.
   */
  findReminderTimezones(): Promise<string[]>;
}
