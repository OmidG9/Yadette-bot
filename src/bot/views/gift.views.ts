import { t, type Language } from '../../shared/i18n/index.js';
import { toPersianDigits } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import type { GiftOverview } from '../../modules/gifts/gift.types.js';

/** Keep both the message and the delete-button grid inside comfortable bounds. */
export const WISHLIST_PREVIEW = 8;
export const HISTORY_PREVIEW = 5;

/** `۱٬۲۰۰٬۰۰۰` — amount without the unit; callers add «تومان» through copy. */
export function formatAmount(value: number): string {
  return toPersianDigits(value.toLocaleString('en-US')).replace(/,/g, '٬');
}

function budgetLine(overview: GiftOverview, lang: Language): string {
  const { budget } = overview;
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

function wishlistLines(overview: GiftOverview, lang: Language): string[] {
  if (overview.wishlist.length === 0) return [t('gifts.wishlistEmpty', lang)];

  const shown = overview.wishlist.slice(-WISHLIST_PREVIEW);
  const lines = shown.map((item) =>
    t('gifts.wishlistItem', lang, {
      title: escapeHtml(truncate(item.title, 60)),
      price:
        item.price === null
          ? ''
          : t('gifts.wishlistPrice', lang, { price: formatAmount(item.price) }),
    }),
  );

  const hidden = overview.wishlist.length - shown.length;
  if (hidden > 0) lines.push(t('gifts.moreWishlist', lang, { count: toPersianDigits(hidden) }));

  return lines;
}

function historyLines(overview: GiftOverview, lang: Language): string[] {
  if (overview.history.length === 0) return [t('gifts.historyEmpty', lang)];

  const shown = overview.history.slice(0, HISTORY_PREVIEW);
  const lines = shown.map((gift) => {
    const base =
      gift.year === null
        ? t('gifts.historyNoYear', lang, { title: escapeHtml(truncate(gift.title, 60)) })
        : t('gifts.historyItem', lang, {
            year: toPersianDigits(gift.year),
            title: escapeHtml(truncate(gift.title, 60)),
          });

    return gift.notes
      ? `${base}${t('gifts.historyNotes', lang, { notes: escapeHtml(truncate(gift.notes, 120)) })}`
      : base;
  });

  const hidden = overview.history.length - shown.length;
  if (hidden > 0) lines.push(t('gifts.moreHistory', lang, { count: toPersianDigits(hidden) }));

  return lines;
}

/**
 * The whole gift screen in one message.
 *
 * Ideas come first because that is the question the user came with ("what should
 * I buy?"); the lists below are the memory that makes next year easier. Ideas
 * similar to a past gift carry the §9.3 avoidance warning.
 */
export function giftOverviewText(
  overview: GiftOverview,
  lang: Language,
  similarByIdea?: Map<string, string[]>,
): string {
  const parts = [
    t('gifts.title', lang, { name: escapeHtml(overview.person.name) }),
    t('gifts.budgetLabel', lang, { value: budgetLine(overview, lang) }),
    '',
    t('gifts.ideasTitle', lang),
  ];

  for (const idea of overview.ideas) {
    parts.push(
      t('gifts.idea', lang, {
        title: escapeHtml(idea.title),
        reason: escapeHtml(idea.reason),
      }),
    );
    const similar = similarByIdea?.get(idea.title);
    if (similar && similar.length > 0) {
      parts.push(
        t('personalization.similarTitle', lang, {
          titles: similar.map((title) => escapeHtml(truncate(title, 40))).join('، '),
        }),
      );
    }
  }

  parts.push('', t('gifts.wishlistTitle', lang), ...wishlistLines(overview, lang));
  parts.push('', t('gifts.historyTitle', lang), ...historyLines(overview, lang));

  return parts.join('\n');
}
