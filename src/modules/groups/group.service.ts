import { GROUP_ANNOUNCEMENT_HOUR, MAX_GROUP_BIRTHDAYS } from '../../shared/constants/index.js';
import { NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { cleanName } from '../../shared/utils/text.js';
import { currentJalaliDate, type JalaliDate } from '../../shared/utils/date.js';
import {
  isValidBirthdayRule,
  nextOccurrence,
  type BirthdayRule,
} from '../birthdays/birthday.calc.js';
import type {
  AddGroupBirthdayInput,
  GroupBirthdayRecord,
  GroupRecord,
  GroupRepository,
  GroupWithBirthdays,
} from './group.types.js';

export interface GroupOverviewItem {
  birthday: GroupBirthdayRecord;
  rule: BirthdayRule;
  occurrence: ReturnType<typeof nextOccurrence>;
  daysUntil: number;
}

export interface GroupOverview {
  group: GroupRecord;
  today: JalaliDate;
  items: GroupOverviewItem[];
}

export interface DueGroupAnnouncement {
  group: GroupRecord;
  birthday: GroupBirthdayRecord;
  jalaliYear: number;
  logId: string;
}

/**
 * Phase 4 — group birthdays.
 *
 * The group list is intentionally not a view over private `Person` rows: a
 * group admin adds public entries and only those are ever shown or announced.
 */
export class GroupService {
  constructor(
    private readonly groups: GroupRepository,
    private readonly defaultTimezone: string,
  ) {}

  register(
    telegramChatId: string,
    title: string,
    timezone = this.defaultTimezone,
  ): Promise<GroupRecord> {
    return this.groups.upsert(telegramChatId, title.trim() || 'گروه', timezone);
  }

  async get(telegramChatId: string): Promise<GroupRecord | null> {
    return this.groups.findByChatId(telegramChatId);
  }

  async setAnnouncements(telegramChatId: string, enabled: boolean): Promise<GroupRecord> {
    const group = await this.groups.findByChatId(telegramChatId);
    if (!group) throw new NotFoundError('Group', { telegramChatId });
    return this.groups.setAnnouncements(group.id, enabled);
  }

  async addBirthday(
    telegramChatId: string,
    title: string,
    input: AddGroupBirthdayInput,
  ): Promise<GroupBirthdayRecord> {
    const group = await this.register(telegramChatId, title);
    const name = cleanName(input.name);
    if (!name) throw new ValidationError('Invalid group birthday name');

    const rule: BirthdayRule = { month: input.month, day: input.day, year: input.year };
    if (!isValidBirthdayRule(rule)) throw new ValidationError('Invalid group birthday');

    const currentYear = currentJalaliDate(group.timezone).jy;
    if (rule.year !== null && rule.year > currentYear) {
      throw new ValidationError('Future group birth year');
    }

    if ((await this.groups.countBirthdays(group.id)) >= MAX_GROUP_BIRTHDAYS) {
      throw new ValidationError('Group birthday list is full');
    }

    return this.groups.addBirthday(group.id, { ...input, name });
  }

  async removeBirthday(telegramChatId: string, index: number): Promise<GroupBirthdayRecord> {
    const group = await this.groups.findByChatId(telegramChatId);
    if (!group) throw new NotFoundError('Group', { telegramChatId });

    const birthdays = await this.groups.listBirthdays(group.id);
    const birthday = birthdays[index - 1];
    if (!birthday) throw new NotFoundError('Group birthday', { index });

    if (!(await this.groups.removeBirthday(group.id, birthday.id))) {
      throw new NotFoundError('Group birthday', { index });
    }
    return birthday;
  }

  async getOverview(telegramChatId: string, now: Date = new Date()): Promise<GroupOverview | null> {
    const group = await this.groups.findByChatId(telegramChatId);
    if (!group) return null;

    const today = currentJalaliDate(group.timezone, now);
    const birthdays = await this.groups.listBirthdays(group.id);
    const items = birthdays
      .map((birthday) => {
        const rule: BirthdayRule = {
          month: birthday.birthMonth,
          day: birthday.birthDay,
          year: birthday.birthYear,
        };
        const occurrence = nextOccurrence(rule, today);
        return { birthday, rule, occurrence, daysUntil: occurrence.daysUntil };
      })
      // Month/day order, not days-until: `/group remove <n>` refers to this
      // numbered list, so the list must not reshuffle as the year progresses.
      .sort(
        (left, right) =>
          left.birthday.birthMonth - right.birthday.birthMonth ||
          left.birthday.birthDay - right.birthday.birthDay ||
          left.birthday.name.localeCompare(right.birthday.name, 'fa'),
      );

    return { group, today, items };
  }

  /**
   * Claims every birthday due for an announcement **now**.
   *
   * The claim happens before the Telegram send; a failed send is released so a
   * later tick can retry it, and the unique (birthday, year) key is what stops
   * two workers posting the same birthday twice.
   */
  async dueAnnouncements(now: Date = new Date()): Promise<DueGroupAnnouncement[]> {
    const groups = await this.groups.findAnnouncementGroups();
    const due: DueGroupAnnouncement[] = [];

    for (const group of groups) {
      if (currentHourInZone(group.timezone, now) < GROUP_ANNOUNCEMENT_HOUR) continue;

      const today = currentJalaliDate(group.timezone, now);
      for (const birthday of group.birthdays) {
        const rule: BirthdayRule = {
          month: birthday.birthMonth,
          day: birthday.birthDay,
          year: birthday.birthYear,
        };
        const occurrence = nextOccurrence(rule, today);
        if (occurrence.daysUntil !== 0) continue;

        const logId = await this.groups.claimAnnouncement(
          group.id,
          birthday.id,
          occurrence.jalaliYear,
        );
        if (!logId) continue;

        due.push({
          group: toPublicGroup(group),
          birthday,
          jalaliYear: occurrence.jalaliYear,
          logId,
        });
      }
    }

    return due;
  }

  async releaseAnnouncement(logId: string): Promise<void> {
    await this.groups.releaseAnnouncement(logId);
  }

  /** Bot removed from a group: group data is deleted rather than retained. */
  async forgetGroup(telegramChatId: string): Promise<void> {
    await this.groups.deleteByChatId(telegramChatId);
  }
}

function toPublicGroup(group: GroupWithBirthdays): GroupRecord {
  return {
    id: group.id,
    telegramChatId: group.telegramChatId,
    title: group.title,
    timezone: group.timezone,
    announcements: group.announcements,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  };
}

function currentHourInZone(timeZone: string, now: Date): number {
  try {
    const value = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now);
    return Number(value);
  } catch {
    return 0;
  }
}
