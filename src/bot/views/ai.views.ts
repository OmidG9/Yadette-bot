import { t, type Language } from '../../shared/i18n/index.js';
import { toPersianDigits } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { formatAmount } from './gift.views.js';
import type {
  AIGiftResult,
  AIGiftSuggestion,
  AIStoryCaptionResult,
  AITone,
} from '../../modules/ai/ai.types.js';

function safe(value: string): string {
  return escapeHtml(value);
}

export function aiMenuText(personName: string, lang: Language): string {
  return [
    t('ai.title', lang, { name: safe(personName) }),
    '',
    t('ai.subtitle', lang),
    '',
    t('ai.privacy', lang),
  ].join('\n');
}

/** Copy of the privacy policy gate, reused by settings and the person screen. */
export function aiConsentText(lang: Language): string {
  return [t('ai.consentTitle', lang), '', t('ai.consentBody', lang)].join('\n');
}

export function aiToneText(personName: string, lang: Language): string {
  return [
    t('ai.toneTitle', lang, { name: safe(personName) }),
    '',
    t('ai.tonePrompt', lang),
  ].join('\n');
}

export function aiWorkingText(lang: Language): string {
  return t('ai.working', lang);
}

function budgetLine(
  budget: { min: number | null; max: number | null } | null,
  lang: Language,
): string | null {
  if (!budget || (budget.min === null && budget.max === null)) return null;

  const value =
    budget.min !== null && budget.max !== null
      ? t('gifts.budgetRange', lang, {
          min: formatAmount(budget.min),
          max: formatAmount(budget.max),
        })
      : budget.min !== null
        ? t('gifts.budgetFrom', lang, { min: formatAmount(budget.min) })
        : t('gifts.budgetTo', lang, { max: formatAmount(budget.max as number) });

  return t('ai.giftBudgetNote', lang, { value: escapeHtml(value) });
}

function suggestionLine(suggestion: AIGiftSuggestion, index: number, lang: Language): string {
  const price =
    suggestion.estimatedPrice === null
      ? ''
      : t('ai.giftPrice', lang, { price: formatAmount(suggestion.estimatedPrice) });

  return t('ai.giftItem', lang, {
    index: toPersianDigits(index + 1),
    title: safe(truncate(suggestion.title, 80)),
    reason: safe(truncate(suggestion.reason, 180)),
    price,
  });
}

/** §5.2 — the suggestions, the budget they respect, and what was filtered. */
export function aiGiftText(result: AIGiftResult, lang: Language): string {
  const lines = [t('ai.giftTitle', lang, { name: safe(result.personName) }), ''];

  const budgetText = budgetLine(result.budget, lang);
  if (budgetText) lines.push(budgetText, '');

  result.suggestions.forEach((suggestion, index) => {
    lines.push(suggestionLine(suggestion, index, lang));
  });

  lines.push('', t('ai.giftHint', lang));

  const filtered = result.droppedOverBudget + result.droppedDuplicates;
  if (filtered > 0) {
    lines.push(t('ai.giftFiltered', lang, { count: toPersianDigits(filtered) }));
  }

  return lines.join('\n');
}

/** §5.3 — the generated message, escaped and visually separated from the UI. */
export function aiMessageText(personName: string, message: string, tone: AITone, lang: Language): string {
  return [
    t('ai.messageTitle', lang, { name: safe(personName) }),
    t(`ai.tone.${tone}` as const, lang),
    '',
    `<blockquote>${safe(message)}</blockquote>`,
    '',
    t('ai.messageHint', lang, { name: safe(personName) }),
  ].join('\n');
}

/** §5.4 — all three caption variants in one readable screen. */
export function aiStoryText(
  personName: string,
  result: AIStoryCaptionResult,
  lang: Language,
): string {
  return [
    t('ai.storyTitle', lang, { name: safe(personName) }),
    '',
    t('ai.storyLabel', lang, { value: safe(result.story) }),
    '',
    t('ai.statusLabel', lang, { value: safe(result.status) }),
    '',
    t('ai.captionLabel', lang, { value: safe(result.caption) }),
  ].join('\n');
}
