import { t, type Language } from '../../shared/i18n/index.js';
import { formatDaysUntil, formatJalali, toPersianDigits } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import type { GroupOverview } from '../../modules/groups/group.service.js';

/**
 * The group screen.
 *
 * The banner always names the group and announcement state; entries are numbered
 * because `/group remove <n>` refers to this exact order.
 */
export function groupOverviewText(overview: GroupOverview, lang: Language): string {
  const header = [
    t('group.title', lang, { name: escapeHtml(truncate(overview.group.title, 60)) }),
    overview.group.announcements
      ? t('group.announcementsOn', lang)
      : t('group.announcementsOff', lang),
    '',
  ];

  if (overview.items.length === 0) {
    return [...header, t('group.empty', lang), '', t('group.addUsage', lang)].join('\n');
  }

  const items = overview.items.map((item, index) =>
    t('group.item', lang, {
      index: toPersianDigits(index + 1),
      name: escapeHtml(truncate(item.birthday.name, 60)),
      date: formatJalali(item.rule.month, item.rule.day, item.rule.year),
      countdown: formatDaysUntil(item.daysUntil, lang),
    }),
  );

  return [...header, ...items].join('\n');
}

export function groupAnnouncementText(name: string, lang: Language): string {
  return t('group.announcement', lang, { name: escapeHtml(truncate(name, 60)) });
}
