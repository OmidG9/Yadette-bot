import type { GroupBirthday, GroupChat, Prisma, PrismaClient } from '@prisma/client';
import type {
  AddGroupBirthdayInput,
  GroupBirthdayRecord,
  GroupRecord,
  GroupRepository,
  GroupWithBirthdays,
} from './group.types.js';

function toGroup(row: GroupChat): GroupRecord {
  return {
    id: row.id,
    telegramChatId: row.telegramChatId,
    title: row.title,
    timezone: row.timezone,
    announcements: row.announcements,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toBirthday(row: GroupBirthday): GroupBirthdayRecord {
  return {
    id: row.id,
    groupId: row.groupId,
    name: row.name,
    birthMonth: row.birthMonth,
    birthDay: row.birthDay,
    birthYear: row.birthYear,
    createdByTelegramId: row.createdByTelegramId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaGroupRepository implements GroupRepository {
  constructor(private readonly db: PrismaClient) {}

  async upsert(telegramChatId: string, title: string, timezone: string): Promise<GroupRecord> {
    const row = await this.db.groupChat.upsert({
      where: { telegramChatId },
      create: { telegramChatId, title, timezone },
      update: { title },
    });
    return toGroup(row);
  }

  async findByChatId(telegramChatId: string): Promise<GroupRecord | null> {
    const row = await this.db.groupChat.findUnique({ where: { telegramChatId } });
    return row ? toGroup(row) : null;
  }

  async deleteByChatId(telegramChatId: string): Promise<void> {
    await this.db.groupChat.deleteMany({ where: { telegramChatId } });
  }

  async setAnnouncements(groupId: string, enabled: boolean): Promise<GroupRecord> {
    const row = await this.db.groupChat.update({
      where: { id: groupId },
      data: { announcements: enabled },
    });
    return toGroup(row);
  }

  async countBirthdays(groupId: string): Promise<number> {
    return this.db.groupBirthday.count({ where: { groupId } });
  }

  async listBirthdays(groupId: string): Promise<GroupBirthdayRecord[]> {
    const rows = await this.db.groupBirthday.findMany({
      where: { groupId },
      orderBy: [{ birthMonth: 'asc' }, { birthDay: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toBirthday);
  }

  async addBirthday(groupId: string, input: AddGroupBirthdayInput): Promise<GroupBirthdayRecord> {
    const row = await this.db.groupBirthday.create({
      data: {
        groupId,
        name: input.name,
        birthMonth: input.month,
        birthDay: input.day,
        birthYear: input.year,
        createdByTelegramId: input.createdByTelegramId ?? null,
      },
    });
    return toBirthday(row);
  }

  async removeBirthday(groupId: string, birthdayId: string): Promise<boolean> {
    const result = await this.db.groupBirthday.deleteMany({
      where: { id: birthdayId, groupId },
    });
    return result.count > 0;
  }

  async findAnnouncementGroups(): Promise<GroupWithBirthdays[]> {
    const rows = await this.db.groupChat.findMany({
      where: { announcements: true },
      include: { birthdays: { orderBy: [{ birthMonth: 'asc' }, { birthDay: 'asc' }] } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      ...toGroup(row),
      birthdays: row.birthdays.map(toBirthday),
    }));
  }

  async claimAnnouncement(
    groupId: string,
    birthdayId: string,
    jalaliYear: number,
  ): Promise<string | null> {
    try {
      const row = await this.db.groupAnnouncementLog.create({
        data: { groupId, birthdayId, jalaliYear },
        select: { id: true },
      });
      return row.id;
    } catch (error) {
      // P2002 is the unique constraint: another worker posted this year's
      // announcement first. Any other error is a real failure.
      if ((error as Prisma.PrismaClientKnownRequestError).code === 'P2002') return null;
      throw error;
    }
  }

  async releaseAnnouncement(logId: string): Promise<void> {
    await this.db.groupAnnouncementLog.deleteMany({ where: { id: logId } });
  }
}
