import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { calendarMonthCallback, navCallback } from '../callbacks/data.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { toPersianDigits, type JalaliDate } from '../../shared/utils/date.js';
import { monthName, shiftMonth, type BirthdayMonth } from '../../modules/birthdays/calendar.js';
import { featureFlags, type FeatureFlags } from '../../config/feature-flags.js';

/**
 * Longest message Telegram accepts is 4096 characters. Leave room for the
 * legend and the "more days" line instead of discovering the limit as a 400.
 */
const CALENDAR_TEXT_BUDGET = 3600;

/** Names shown for one day before the rest are collapsed into a count. */
const MAX_NAMES_PER_DAY = 4;

/** §3.2 — one Jalali month, listed day by day. */
export function calendarText(month: BirthdayMonth, lang: Language): string {
  const parts: string[] = [
    t('calendar.title', lang),
    t('calendar.monthHeading', lang, {
      monthName: monthName(month.jalaliMonth),
      year: toPersianDigits(month.jalaliYear),
    }),
    '',
  ];

  if (month.days.length === 0) {
    parts.push(t('calendar.empty', lang));
  } else {
    let used = parts.join('\n').length;

    for (const [index, day] of month.days.entries()) {
      const shown = day.names.slice(0, MAX_NAMES_PER_DAY);
      const hidden = day.names.length - shown.length;
      const names = shown.map((name) => escapeHtml(truncate(name, 30)));

      if (hidden > 0) {
        names.push(t('calendar.moreNames', lang, { count: toPersianDigits(hidden) }));
      }

      const line = t('calendar.day', lang, {
        day: toPersianDigits(day.day),
        monthName: monthName(month.jalaliMonth),
        names: names.join('، '),
      });

      // A user can have hundreds of birthdays in one month; the message still
      // has to fit in one Telegram send. Stop before the limit and say how many
      // days were left out instead of throwing a 400 the user cannot act on.
      if (used + line.length + 1 > CALENDAR_TEXT_BUDGET) {
        const remaining = month.days.length - index;
        parts.push(t('calendar.moreDays', lang, { count: toPersianDigits(remaining) }));
        break;
      }

      parts.push(line);
      used += line.length + 1;
    }
  }

  parts.push('', t('calendar.legend', lang));
  return parts.join('\n');
}

/**
 * Month paging.
 *
 * The current month gets a shortcut button, and paging back stops at the
 * current month: a birthday calendar has no use for the year the user was born.
 *
 * The shortcut points at the dashboard, which is behind its own flag and can be
 * off while the calendar is on. A flag is checked where the UI is built, so the
 * button disappears with it rather than answering "invalid input" when tapped.
 */
export function calendarKeyboard(
  month: BirthdayMonth,
  today: JalaliDate,
  lang: Language,
  flags: FeatureFlags = featureFlags,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const previous = shiftMonth(month.jalaliYear, month.jalaliMonth, -1);
  const isCurrentMonth = month.jalaliYear === today.jy && month.jalaliMonth === today.jm;

  if (isCurrentMonth) {
    if (flags.isEnabled('dashboard')) {
      keyboard.text(t('calendar.thisMonth', lang), navCallback('dashboard'));
    }
  } else {
    keyboard.text(t('calendar.prevMonth', lang), calendarMonthCallback(previous.jy, previous.jm));
  }

  const next = shiftMonth(month.jalaliYear, month.jalaliMonth, 1);
  keyboard.text(t('calendar.nextMonth', lang), calendarMonthCallback(next.jy, next.jm));

  return keyboard.row().text(t('buttons.home'), navCallback('menu'));
}
