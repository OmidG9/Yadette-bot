import type { Bot } from 'grammy';
import { env } from '../config/env.js';
import { logger } from '../shared/logger/index.js';
import { toError } from '../shared/errors/index.js';
import { groupAnnouncementText } from '../bot/views/group.views.js';
import type { AppContext } from '../bot/context.js';
import type { ScheduledTask } from '../modules/reminders/reminder.scheduler.js';
import type { GroupService } from '../modules/groups/group.service.js';

export interface GroupBirthdayJobDeps {
  groups: GroupService;
  bot: Bot<AppContext>;
}

/**
 * Posts "today is X's birthday" once per group birthday per Jalali year.
 *
 * The claim lives in the database (unique birthday + year), so two workers or
 * two ticks cannot produce two messages. A failed Telegram send releases the
 * claim and the next tick retries instead of losing the announcement.
 */
export class GroupBirthdayJob implements ScheduledTask {
  readonly name = 'group-birthday';

  constructor(private readonly deps: GroupBirthdayJobDeps) {}

  async run(): Promise<void> {
    const due = await this.deps.groups.dueAnnouncements();
    if (due.length === 0) return;

    for (const item of due) {
      try {
        await this.deps.bot.api.sendMessage(
          item.group.telegramChatId,
          groupAnnouncementText(item.birthday.name, env.DEFAULT_LANGUAGE),
          { parse_mode: 'HTML' },
        );
        logger.info(
          {
            event: 'group.announcement.sent',
            groupId: item.group.id,
            birthdayId: item.birthday.id,
            jalaliYear: item.jalaliYear,
          },
          'group birthday announced',
        );
      } catch (error) {
        await this.deps.groups.releaseAnnouncement(item.logId).catch((releaseError: unknown) => {
          logger.error(
            {
              event: 'group.announcement.release.failed',
              logId: item.logId,
              err: toError(releaseError),
            },
            'could not release group announcement claim',
          );
        });
        logger.warn(
          {
            event: 'group.announcement.failed',
            groupId: item.group.id,
            err: toError(error),
          },
          'group birthday announcement failed',
        );
      }
    }
  }
}
