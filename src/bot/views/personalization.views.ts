import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { currentJalaliDate, formatJalali, toPersianDigits } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { personCallback } from '../callbacks/data.js';
import { formatAmount } from './gift.views.js';
import type { PersonalizationHistory } from '../../modules/personalization/personalization.types.js';

function budgetLine(history: PersonalizationHistory, lang: Language): string {
  const { budget } = history;
  if (!budget || (budget.min === null && budget.max === null)) {
    return t('gifts.budgetUnset', lang);
  }
  if (budget.min !== null && budget.max !== null) {
    return t('gifts.budgetRange', lang, {
      min: formatAmount(budget.min),
      max: formatAmount(budget.max),
    });
  }
  if (budget.min !== null) return t('gifts.budgetFrom', lang, { min: formatAmount(budget.min) });
  return t('gifts.budgetTo', lang, { max: formatAmount(budget.max as number) });
}

function giftItems(history: PersonalizationHistory, lang: Language): string[] {
  const lines: string[] = [];

  for (const group of history.years) {
    lines.push(
      t('personalization.giftsYear', lang, {
        year: toPersianDigits(group.year),
        items: group.gifts
          .map((gift) =>
            t('personalization.giftsItem', lang, {
              title: escapeHtml(truncate(gift.title, 60)),
              notes: gift.notes
                ? t('personalization.giftsNotes', lang, {
                    notes: escapeHtml(truncate(gift.notes, 120)),
                  })
                : '',
            }),
          )
          .join(' · '),
      }),
    );
  }

  if (history.unknownYearGifts.length > 0) {
    lines.push(
      t('personalization.giftsUnknownYear', lang, {
        items: history.unknownYearGifts
          .map((gift) => escapeHtml(truncate(gift.title, 60)))
          .join(' · '),
      }),
    );
  }

  return lines;
}

function changeDetails(change: PersonalizationHistory['changes'][number], lang: Language): string {
  const added = change.added.map((title) => escapeHtml(truncate(title, 40))).join('، ');
  const removed = change.removed.map((title) => escapeHtml(truncate(title, 40))).join('، ');

  if (added.length > 0 && removed.length > 0) {
    return t('personalization.changesBoth', lang, { added, removed });
  }
  if (added.length > 0) return t('personalization.changesAdded', lang, { titles: added });
  return t('personalization.changesRemoved', lang, { titles: removed });
}

/** §9.4 — the combined profile: birthday, interests, notes, budget, history. */
export function historyText(
  history: PersonalizationHistory,
  lang: Language,
  timeZone: string,
): string {
  const parts = [
    t('personalization.historyTitle', lang, { name: escapeHtml(history.person.name) }),
    t('personalization.historyBirthday', lang, {
      date: formatJalali(
        history.person.birthMonth,
        history.person.birthDay,
        history.person.birthYear,
      ),
    }),
    history.person.interests.length > 0
      ? t('personalization.historyInterests', lang, {
          list: history.person.interests
            .map((interest) => escapeHtml(truncate(interest.title, 40)))
            .join('، '),
        })
      : t('personalization.historyNoInterests', lang),
    t('personalization.historyBudget', lang, { value: budgetLine(history, lang) }),
  ];

  if (history.person.notes) {
    parts.push(
      t('personalization.historyNotes', lang, {
        notes: escapeHtml(truncate(history.person.notes, 120)),
      }),
    );
  }

  parts.push('', t('personalization.giftsTitle', lang));
  const gifts = giftItems(history, lang);
  parts.push(...(gifts.length > 0 ? gifts : [t('personalization.giftsEmpty', lang)]));

  parts.push('', t('personalization.changesTitle', lang));
  if (history.changes.length === 0) {
    parts.push(t('personalization.changesEmpty', lang));
  } else {
    for (const change of history.changes) {
      const date = currentJalaliDate(timeZone, change.changedAt);
      parts.push(
        t('personalization.changesItem', lang, {
          date: `${toPersianDigits(date.jy)}/${toPersianDigits(date.jm)}/${toPersianDigits(date.jd)}`,
          details: changeDetails(change, lang),
        }),
      );
    }
  }

  return parts.join('\n');
}

export function historyKeyboard(personId: string, lang: Language): InlineKeyboard {
  return new InlineKeyboard().text(t('buttons.back', lang), personCallback('view', personId));
}
