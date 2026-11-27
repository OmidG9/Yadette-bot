import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { formatDaysUntil, toPersianDigits } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import {
  checklistAddCallback,
  checklistRemoveCallback,
  checklistSeedCallback,
  checklistToggleCallback,
  datesAddCallback,
  datesRemoveCallback,
  personCallback,
} from '../callbacks/data.js';
import type {
  ChecklistOverview,
  ImportantDateRecord,
  ImportantDatesOverview,
} from '../../modules/planner/planner.types.js';

/** Toggle buttons stay short and readable; the rest is listed text-only. */
export const CHECKLIST_TOGGLE_LIMIT = 8;

const DATE_ICONS = {
  ANNIVERSARY: '❤️',
  WEDDING: '💍',
  FRIENDSHIP: '🤝',
  CUSTOM: '📅',
} as const;

export function dateLabel(
  record: Pick<ImportantDateRecord, 'type' | 'title'>,
  lang: Language,
): string {
  if (record.type === 'ANNIVERSARY') return t('planner.labelAnniversary', lang);
  if (record.type === 'WEDDING') return t('planner.labelWedding', lang);
  if (record.type === 'FRIENDSHIP') return t('planner.labelFriendship', lang);
  return t('planner.labelCustom', lang, {
    title: escapeHtml(truncate(record.title ?? '', 60)),
  });
}

/** Numbered task list, shared by the screen and the remove prompt. */
export function checklistListText(items: ChecklistOverview['items'], lang: Language): string[] {
  return items.map((item, index) =>
    t('planner.checklistItem', lang, {
      index: toPersianDigits(index + 1),
      check: t(item.done ? 'planner.checklistItemDone' : 'planner.checklistItemTodo', lang),
      title: escapeHtml(truncate(item.title, 60)),
    }),
  );
}

export function checklistText(overview: ChecklistOverview, lang: Language): string {
  const parts = [
    t('planner.checklistTitle', lang, { name: escapeHtml(overview.person.name) }),
    t('planner.checklistProgress', lang, {
      done: toPersianDigits(overview.doneCount),
      total: toPersianDigits(overview.total),
    }),
    '',
  ];

  if (overview.items.length === 0) {
    parts.push(t('planner.checklistEmpty', lang));
  } else {
    parts.push(...checklistListText(overview.items, lang));
  }

  return parts.join('\n');
}

export function datesText(overview: ImportantDatesOverview, lang: Language): string {
  const parts = [t('planner.datesTitle', lang, { name: escapeHtml(overview.person.name) }), ''];

  if (overview.entries.length === 0) {
    parts.push(t('planner.datesEmpty', lang));
  } else {
    for (const [index, entry] of overview.entries.entries()) {
      const countdown = entry.past
        ? t('planner.datesPast', lang)
        : formatDaysUntil(entry.daysUntil, lang);
      const years =
        entry.years !== null && entry.years >= 0
          ? t('planner.datesYears', lang, { count: toPersianDigits(entry.years) })
          : '';

      parts.push(
        t('planner.datesItem', lang, {
          index: toPersianDigits(index + 1),
          icon: DATE_ICONS[entry.record.type],
          label: dateLabel(entry.record, lang),
          date: `${toPersianDigits(entry.record.month)}/${toPersianDigits(entry.record.day)}`,
          countdown,
          years,
        }),
      );
    }
  }

  return parts.join('\n');
}

/** Rows of toggle buttons for the first items; the rest is text-only. */
export function checklistKeyboard(
  personId: string,
  items: ChecklistOverview['items'],
  lang: Language,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const [index, item] of items.slice(0, CHECKLIST_TOGGLE_LIMIT).entries()) {
    const mark = item.done
      ? t('planner.checklistItemDone', lang)
      : t('planner.checklistItemTodo', lang);
    keyboard
      .text(
        `${mark} ${toPersianDigits(index + 1)}. ${truncate(item.title, 18)}`,
        checklistToggleCallback(item.id),
      )
      .row();
  }

  keyboard.text(t('planner.checklistAddButton', lang), checklistAddCallback(personId));
  if (items.length === 0) {
    keyboard.text(t('planner.checklistSeedButton', lang), checklistSeedCallback(personId)).row();
  } else {
    keyboard
      .text(t('planner.checklistRemoveButton', lang), checklistRemoveCallback(personId))
      .row();
  }
  keyboard.text(t('buttons.back', lang), personCallback('view', personId));

  return keyboard;
}

export function datesKeyboard(personId: string, lang: Language): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('planner.datesAddButton', lang), datesAddCallback(personId))
    .row()
    .text(t('planner.datesRemoveButton', lang), datesRemoveCallback(personId))
    .row()
    .text(t('buttons.back', lang), personCallback('view', personId));
}
