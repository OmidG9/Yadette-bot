import { env } from '../../config/env.js';
import { NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { isSupportedLanguage } from '../../shared/i18n/index.js';
import { isValidTimeZone } from '../../shared/utils/date.js';
import type { SettingsRepository, UserSettings } from './settings.repository.js';

export class SettingsService {
  constructor(private readonly settings: SettingsRepository) {}

  async get(userId: string): Promise<UserSettings> {
    const value = await this.settings.findSettings(userId);
    if (!value) throw new NotFoundError('User settings', { userId });
    return value;
  }

  async setTimezone(userId: string, timezone: string): Promise<UserSettings> {
    if (!isValidTimeZone(timezone)) {
      throw new ValidationError('Unknown timezone', { timezone });
    }
    return this.settings.updateSettings(userId, { timezone });
  }

  async setLanguage(userId: string, language: string): Promise<UserSettings> {
    if (!isSupportedLanguage(language)) {
      throw new ValidationError('Unsupported language', { language });
    }
    return this.settings.updateSettings(userId, { language });
  }

  async setRemindersEnabled(userId: string, enabled: boolean): Promise<UserSettings> {
    return this.settings.updateSettings(userId, { reminderEnabled: enabled });
  }

  async toggleReminders(userId: string): Promise<UserSettings> {
    const current = await this.get(userId);
    return this.setRemindersEnabled(userId, !current.reminderEnabled);
  }

  /**
   * Phase 3 — explicit AI opt-in.
   *
   * Storing the policy version means a later privacy-policy change can revoke
   * authorization without guessing whether the old text is still accepted.
   */
  async grantAiConsent(userId: string, now: Date = new Date()): Promise<UserSettings> {
    return this.settings.updateSettings(userId, {
      aiConsentAt: now,
      aiConsentVersion: env.AI_CONSENT_VERSION,
    });
  }

  async revokeAiConsent(userId: string): Promise<UserSettings> {
    return this.settings.updateSettings(userId, {
      aiConsentAt: null,
      aiConsentVersion: null,
    });
  }

  /** True only for a consent that matches the currently deployed policy version. */
  async hasAiConsent(userId: string): Promise<boolean> {
    try {
      const current = await this.get(userId);
      return (
        current.aiConsentAt != null && current.aiConsentVersion === env.AI_CONSENT_VERSION
      );
    } catch (error) {
      // A stale button for a user row that no longer exists is "no consent",
      // not an unhandled crash. Real database failures still propagate.
      if (error instanceof NotFoundError) return false;
      throw error;
    }
  }

  defaultTimezone(): string {
    return env.DEFAULT_TIMEZONE;
  }
}
