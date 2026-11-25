import { env } from '../../config/env.js';
import { isValidTimeZone } from '../../shared/utils/date.js';
import { ValidationError } from '../../shared/errors/index.js';
import type { Language } from '../../shared/i18n/index.js';
import type { UserRecord, UserRepository } from './user.types.js';

export interface TelegramUserProfile {
  telegramId: string;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

/**
 * How often `lastSeenAt` is written for one user.
 *
 * It used to be an UPDATE on every single update: under a burst of button taps
 * that is one write per tap for a timestamp nobody reads in real time. Five
 * minutes keeps "last seen" useful and removes almost all of that write load.
 */
export const SEEN_WRITE_INTERVAL_MS = 5 * 60_000;

export class UserService {
  /** Last time this process wrote `lastSeenAt`, per user. */
  private readonly seenWrites = new Map<string, number>();

  constructor(
    private readonly users: UserRepository,
    private readonly defaultTimezone: string = env.DEFAULT_TIMEZONE,
  ) {}

  /**
   * Returns the user for a Telegram id, creating it on first contact.
   * `telegramId` is unique, so repeated /start calls never duplicate a user.
   *
   * Two updates from the same brand-new user can arrive together (a fast double
   * tap, or two bot instances), both see "no user", and both insert. The unique
   * constraint makes one of them fail with P2002; that loser must re-read the
   * winner instead of showing the user a generic error on their first message.
   */
  async getOrCreate(profile: TelegramUserProfile): Promise<{ user: UserRecord; created: boolean }> {
    this.assertTelegramId(profile.telegramId);

    const existing = await this.users.findByTelegramId(profile.telegramId);
    if (existing) {
      return { user: existing, created: false };
    }

    try {
      const user = await this.users.create({
        telegramId: profile.telegramId,
        username: profile.username ?? null,
        firstName: profile.firstName ?? null,
        lastName: profile.lastName ?? null,
        timezone: this.defaultTimezone,
        language: env.DEFAULT_LANGUAGE,
      });

      return { user, created: true };
    } catch (error) {
      const raced = await this.users.findByTelegramId(profile.telegramId);
      if (raced) return { user: raced, created: false };
      throw error;
    }
  }

  /** Returns null instead of throwing; used by background jobs. */
  async findById(userId: string): Promise<UserRecord | null> {
    return this.users.findById(userId);
  }

  async getById(userId: string): Promise<UserRecord> {
    const user = await this.users.findById(userId);
    if (!user) throw new ValidationError('User not found', { userId });
    return user;
  }

  async updateSettings(
    userId: string,
    input: { timezone?: string; language?: Language; reminderEnabled?: boolean },
  ): Promise<UserRecord> {
    if (input.timezone !== undefined && !isValidTimeZone(input.timezone)) {
      throw new ValidationError('Unknown timezone', { timezone: input.timezone });
    }
    return this.users.updateSettings(userId, input);
  }

  /**
   * Records activity, at most once per {@link SEEN_WRITE_INTERVAL_MS} per user.
   *
   * A failed write drops the cache entry so the next update tries again instead
   * of hiding the failure for five minutes.
   */
  async markSeen(userId: string): Promise<void> {
    const now = Date.now();
    const last = this.seenWrites.get(userId);
    if (last !== undefined && now - last < SEEN_WRITE_INTERVAL_MS) return;

    this.seenWrites.set(userId, now);
    try {
      await this.users.touchLastSeen(userId);
    } catch (error) {
      this.seenWrites.delete(userId);
      throw error;
    }
  }

  /**
   * Right to be forgotten (§ privacy): the user row is the aggregate root, so
   * deleting it cascades to people, interests, reminders, notification logs and
   * conversation state. Nothing identifiable is left behind.
   *
   * Idempotent — erasing an already erased account is a no-op rather than an
   * error, so a double tap on the confirm button cannot fail.
   */
  async deleteAccount(userId: string): Promise<void> {
    await this.users.delete(userId);
    this.seenWrites.delete(userId);
  }

  private assertTelegramId(telegramId: string): void {
    if (!/^\d{1,32}$/.test(telegramId)) {
      throw new ValidationError('Invalid telegram id');
    }
  }
}
