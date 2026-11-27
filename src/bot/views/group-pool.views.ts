import { t, type Language } from '../../shared/i18n/index.js';
import { toPersianDigits } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { formatAmount } from './gift.views.js';
import type { GroupPoolOverview, GroupPoolPrivacy } from '../../modules/groups/group-pool.types.js';

const BAR_CELLS = 10;
/** A Telegram message stays readable even when a pool has many members. */
export const CONTRIBUTOR_PREVIEW = 20;

export function poolProgressBar(percent: number): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((clamped / 100) * BAR_CELLS);
  return `${'█'.repeat(filled)}${'░'.repeat(BAR_CELLS - filled)}`;
}

export function privacyLabel(privacy: GroupPoolPrivacy, lang: Language): string {
  if (privacy === 'NAME_ONLY') return t('pool.privacyName', lang);
  if (privacy === 'ANONYMOUS') return t('pool.privacyAnonymous', lang);
  return t('pool.privacyAmount', lang);
}

/** The aggregate line, safe to post after a contribution without naming anyone. */
export function poolProgressText(overview: GroupPoolOverview, lang: Language): string {
  if (!overview.pool) return t('pool.none', lang);

  return [
    t('pool.progress', lang, {
      bar: poolProgressBar(overview.progressPercent),
      percent: toPersianDigits(overview.progressPercent),
    }),
    t('pool.total', lang, {
      total: formatAmount(overview.total),
      target: formatAmount(overview.pool.targetAmount),
    }),
  ].join('\n');
}

function contributorLines(overview: GroupPoolOverview, lang: Language): string[] {
  if (overview.contributorCount === 0) return [t('pool.empty', lang)];

  if (overview.pool?.privacy === 'ANONYMOUS') {
    return [
      t('pool.anonymousSummary', lang, {
        count: toPersianDigits(overview.contributorCount),
      }),
    ];
  }

  const shown = overview.contributions.slice(0, CONTRIBUTOR_PREVIEW);
  const lines = shown.map((contribution) =>
    contribution.amount === null
      ? t('pool.contributorName', lang, {
          name: escapeHtml(truncate(contribution.name ?? '', 60)),
        })
      : t('pool.contributorAmount', lang, {
          name: escapeHtml(truncate(contribution.name ?? '', 60)),
          amount: formatAmount(contribution.amount),
        }),
  );

  const hidden = overview.contributorCount - shown.length;
  if (hidden > 0) {
    lines.push(t('pool.moreContributors', lang, { count: toPersianDigits(hidden) }));
  }
  return lines;
}

/**
 * The whole pool screen.
 *
 * Everything rendered here comes from `overview.contributions`, which the
 * service has already filtered according to the pool's privacy mode. The view
 * never receives raw contributor rows.
 */
export function poolOverviewText(overview: GroupPoolOverview, lang: Language): string {
  if (!overview.pool) return t('pool.none', lang);

  const parts = [
    t('pool.title', lang, { title: escapeHtml(truncate(overview.pool.title, 80)) }),
    t('pool.privacyLabel', lang, {
      privacy: privacyLabel(overview.pool.privacy, lang),
    }),
    t('pool.target', lang, { amount: formatAmount(overview.pool.targetAmount) }),
    '',
    poolProgressText(overview, lang),
  ];

  if (overview.reached) {
    parts.push(t('pool.reached', lang));
    if (overview.total > overview.pool.targetAmount) {
      parts.push(
        t('pool.over', lang, {
          amount: formatAmount(overview.total - overview.pool.targetAmount),
        }),
      );
    }
  } else {
    parts.push(t('pool.remaining', lang, { amount: formatAmount(overview.remaining) }));
  }

  parts.push('', t('pool.contributorsTitle', lang), ...contributorLines(overview, lang));
  parts.push('', t('pool.payUsage', lang));
  return parts.join('\n');
}

export function poolHelpText(lang: Language): string {
  return t('pool.help', lang);
}
