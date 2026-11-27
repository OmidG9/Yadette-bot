import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { featureFlags } from '../../config/feature-flags.js';
import { aiMenuCallback, navCallback, personCallback } from '../callbacks/data.js';
import type { UpcomingBirthday } from '../../modules/birthdays/birthday.types.js';

/** Buttons of the person details screen (§16). */
export function personDetailsKeyboard(
  personId: string,
  lang: Language = 'fa',
  hasInterests: boolean,
  aiAvailable = false,
): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text(t('buttons.editName', lang), personCallback('edit', personId))
    .text(t('buttons.editBirthday', lang), personCallback('edit:birthday', personId))
    .row();

  if (hasInterests) {
    keyboard.text(t('buttons.editInterests', lang), personCallback('interests', personId));
  }
  // Notes are a first-class field in the copy, so they need a way in and out —
  // previously a person could be created with notes but never edited or added.
  keyboard.text(t('buttons.editNotes', lang), personCallback('edit:notes', personId)).row();

  // §4 — the flag is checked where the button is drawn, so a disabled gift
  // phase leaves no dead entry point behind.
  let hasOptionalRow = false;
  if (featureFlags.isEnabled('gifts')) {
    keyboard.text(t('buttons.gifts', lang), personCallback('gifts', personId));
    hasOptionalRow = true;
  }

  // Phase 3 — only when a provider is actually configured. A feature flag alone
  // is not enough: an assistant with no key would be a button that always fails.
  if (featureFlags.isEnabled('ai') && aiAvailable) {
    keyboard.text(t('buttons.ai', lang), aiMenuCallback(personId));
    hasOptionalRow = true;
  }
  if (hasOptionalRow) keyboard.row();

  // Phase 6 — the birthday planner lives next to the gift screen.
  if (featureFlags.isEnabled('planner')) {
    keyboard
      .text(t('buttons.checklist', lang), personCallback('checklist', personId))
      .text(t('buttons.dates', lang), personCallback('dates', personId))
      .row();
  }

  // Phase 7 — the combined profile: birthday history and interest timeline.
  if (featureFlags.isEnabled('personalization')) {
    keyboard.text(t('buttons.history', lang), personCallback('history', personId)).row();
  }

  keyboard
    .text(t('buttons.editReminders', lang), personCallback('reminders', personId))
    .row()
    .text(t('buttons.delete', lang), personCallback('del:ask', personId))
    .text(t('buttons.back', lang), navCallback('upcoming'));

  return keyboard;
}

/** Edit field chooser (§17). */
export function personEditKeyboard(personId: string, lang: Language = 'fa'): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('buttons.editName', lang), personCallback('edit', personId))
    .text(t('buttons.editBirthday', lang), personCallback('edit:birthday', personId))
    .row()
    .text(t('buttons.editInterests', lang), personCallback('interests', personId))
    .text(t('buttons.editNotes', lang), personCallback('edit:notes', personId))
    .row()
    .text(t('buttons.editReminders', lang), personCallback('reminders', personId))
    .row()
    .text(t('buttons.back', lang), personCallback('view', personId));
}

/** Compact keyboard for lists of people. */
export function listKeyboard(items: UpcomingBirthday[]): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  if (items.length > 0) {
    for (const item of items) {
      keyboard.text(`🎂 ${item.person.name}`, personCallback('view', item.person.id));
    }
    keyboard.row();
  }

  return keyboard.text(t('buttons.home'), navCallback('menu'));
}
