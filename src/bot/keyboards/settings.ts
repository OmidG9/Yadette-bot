import { InlineKeyboard } from 'grammy';
import { t, plainText, languageDisplayName, type Language } from '../../shared/i18n/index.js';
import { featureFlags } from '../../config/feature-flags.js';
import { env } from '../../config/env.js';
import {
  deleteDataCallback,
  navCallback,
  settingsAiCallback,
  settingsCallback,
  timezoneCallback,
} from '../callbacks/data.js';
import { AVAILABLE_TIMEZONES } from '../../shared/utils/date.js';
import type { UserSettings } from '../../modules/settings/settings.repository.js';
import type { PlanEntitlements } from '../../modules/billing/billing.types.js';

/** Settings menu (§22). */
export function settingsKeyboard(
  settings: UserSettings,
  lang: Language = 'fa',
  plan?: PlanEntitlements,
  isAdmin = false,
  aiAvailable = false,
): InlineKeyboard {
  const reminderLabel = settings.reminderEnabled
    ? t('settings.remindersOn', lang)
    : t('settings.remindersOff', lang);

  const keyboard = new InlineKeyboard()
    .text(reminderLabel, settingsCallback('reminders'))
    .row()
    .text(
      plainText('settings.timezoneCurrent', lang, { value: settings.timezone }),
      settingsCallback('timezone'),
    )
    .text(
      plainText('settings.languageCurrent', lang, { value: languageDisplayName(lang) }),
      settingsCallback('language'),
    )
    .row();

  if (plan) {
    const planName = plan.plan === 'plus' ? 'Plus' : plan.plan === 'family' ? 'خانواده' : 'رایگان';
    keyboard
      .text(`${t('settings.subscriptionButton', lang)} · ${planName}`, settingsCallback('subscription'))
      .text(t('settings.calendarButton', lang), settingsCallback('calendar'))
      .row();

    if (plan.family) {
      keyboard.text(t('settings.familyButton', lang), settingsCallback('family')).row();
    }
  }

  // Phase 3 — AI is opt-in. There is no button when the operator has not
  // configured a provider, so a flag flip alone cannot leave a dead entry.
  if (featureFlags.isEnabled('ai') && aiAvailable) {
    const consented =
      settings.aiConsentAt != null &&
      settings.aiConsentVersion === env.AI_CONSENT_VERSION;
    keyboard
      .text(
        t(consented ? 'settings.aiButtonOn' : 'settings.aiButtonOff', lang),
        settingsAiCallback(),
      )
      .row();
  }

  // Admin-only entry point, visible where the operator already manages the bot.
  if (isAdmin) {
    keyboard.text(t('settings.adminButton', lang), navCallback('stats')).row();
  }

  // Destructive action on its own row, deliberately away from the exit button.
  return keyboard
    .text(t('settings.dataButton', lang), deleteDataCallback('ask'))
    .row()
    .text(t('buttons.home', lang), navCallback('menu'));
}

/** Timezone picker (§22). */
export function timezoneKeyboard(
  current: string,
  lang: Language = 'fa',
  options: readonly string[] = AVAILABLE_TIMEZONES,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const timezone of options) {
    const mark = timezone === current ? '✅ ' : '';
    keyboard.text(`${mark}${timezone}`, timezoneCallback(timezone));
  }

  return keyboard.row().text(t('buttons.back', lang), navCallback('settings'));
}

/** Back-targets of the admin report; kept next to the settings screen. */
export function adminStatsKeyboard(lang: Language = 'fa'): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('buttons.back', lang), navCallback('settings'))
    .text(t('buttons.home', lang), navCallback('menu'));
}

/** Yes/no for the irreversible "delete all my data" action. */
export function deleteDataKeyboard(lang: Language = 'fa'): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('settings.dataConfirmYes', lang), deleteDataCallback('yes'))
    .text(t('settings.dataConfirmNo', lang), deleteDataCallback('no'));
}

/**
 * The AI privacy switch. Turning it on is the consent action; turning it off is
 * immediate and needs no confirmation because it only removes access.
 */
export function aiSettingsKeyboard(
  consented: boolean,
  lang: Language = 'fa',
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  if (consented) {
    keyboard.text(t('settings.aiButtonOff', lang), settingsAiCallback('off'));
  } else {
    keyboard.text(t('ai.consentAccept', lang), settingsAiCallback('on'));
  }

  return keyboard.row().text(t('buttons.back', lang), navCallback('settings'));
}
