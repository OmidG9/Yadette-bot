import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { featureFlags } from '../../config/feature-flags.js';
import {
  aiActionCallback,
  aiConsentAnswerCallback,
  aiMenuCallback,
  aiToneCallback,
  personCallback,
} from '../callbacks/data.js';
import { AI_TONES } from '../../modules/ai/ai.types.js';

/** The assistant chooser for one person. */
export function aiMenuKeyboard(personId: string, lang: Language = 'fa'): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text(t('ai.giftButton', lang), aiActionCallback('gift', personId))
    .text(t('ai.messageButton', lang), aiActionCallback('message', personId))
    .row()
    .text(t('ai.storyButton', lang), aiActionCallback('story', personId))
    .row();

  // The gift screen remains the source of static ideas and history; keep the
  // path back to it when the gift phase is enabled.
  if (featureFlags.isEnabled('gifts')) {
    keyboard.text(t('buttons.gifts', lang), personCallback('gifts', personId)).row();
  }

  return keyboard
    .text(t('buttons.back', lang), personCallback('view', personId));
}

/** Explicit opt-in: both choices are deliberate, neither is pre-selected. */
export function aiConsentKeyboard(personId: string, lang: Language = 'fa'): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('ai.consentAccept', lang), aiConsentAnswerCallback('yes', personId))
    .text(t('ai.consentDecline', lang), aiConsentAnswerCallback('no', personId))
    .row()
    .text(t('buttons.back', lang), personCallback('view', personId));
}

/** Five tones, one tap each. */
export function aiToneKeyboard(personId: string, lang: Language = 'fa'): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const [index, tone] of AI_TONES.entries()) {
    keyboard.text(t(`ai.tone.${tone}` as const, lang), aiToneCallback(tone, personId));
    if (index % 2 === 1) keyboard.row();
  }

  return keyboard
    .row()
    .text(t('buttons.back', lang), aiMenuCallback(personId));
}

/** Result screens always offer the way back into the assistant, not a dead end. */
export function aiResultKeyboard(personId: string, lang: Language = 'fa'): InlineKeyboard {
  const keyboard = new InlineKeyboard().text(
    t('buttons.back', lang),
    aiMenuCallback(personId),
  );

  if (featureFlags.isEnabled('gifts')) {
    keyboard.text(t('buttons.gifts', lang), personCallback('gifts', personId));
  }

  return keyboard;
}
