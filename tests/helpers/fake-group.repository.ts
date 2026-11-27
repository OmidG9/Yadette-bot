import type {
  AddGroupBirthdayInput,
  GroupBirthdayRecord,
  GroupRecord,
  GroupRepository,
  GroupWithBirthdays,
} from '../../src/modules/groups/group.types.js';

export class FakeGroupRepository implements GroupRepository {
  private groups = new Map<string, GroupRecord>();
  private birthdays = new Map<string, GroupBirthdayRecord>();
  private claims = new Map<string, string>();
  private sequence = 0;

  async upsert(telegramChatId: string, title: string, timezone: string): Promise<GroupRecord> {
    const existing = [...this.groups.values()].find(
      (group) => group.telegramChatId === telegramChatId,
    );
    if (existing) {
      existing.title = title;
      existing.updatedAt = new Date();
      return { ...existing };
    }

    this.sequence += 1;
    const group: GroupRecord = {
      id: `group${this.sequence}`,
      telegramChatId,
      title,
      timezone,
      announcements: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.groups.set(group.id, group);
    return { ...group };
  }

  async findByChatId(telegramChatId: string): Promise<GroupRecord | null> {
    const group = [...this.groups.values()].find((item) => item.telegramChatId === telegramChatId);
    return group ? { ...group } : null;
  }

  async deleteByChatId(telegramChatId: string): Promise<void> {
    const group = [...this.groups.values()].find((item) => item.telegramChatId === telegramChatId);
    if (!group) return;
    this.groups.delete(group.id);
    for (const [id, birthday] of this.birthdays) {
      if (birthday.groupId === group.id) this.birthdays.delete(id);
    }
  }

  async setAnnouncements(groupId: string, enabled: boolean): Promise<GroupRecord> {
    const group = this.groups.get(groupId);
    if (!group) throw new Error('Group not found');
    group.announcements = enabled;
    group.updatedAt = new Date();
    return { ...group };
  }

  async countBirthdays(groupId: string): Promise<number> {
    return [...this.birthdays.values()].filter((birthday) => birthday.groupId === groupId).length;
  }

  async listBirthdays(groupId: string): Promise<GroupBirthdayRecord[]> {
    return [...this.birthdays.values()]
      .filter((birthday) => birthday.groupId === groupId)
      .sort(
        (a, b) =>
          a.birthMonth - b.birthMonth ||
          a.birthDay - b.birthDay ||
          a.name.localeCompare(b.name, 'fa'),
      )
      .map((birthday) => ({ ...birthday }));
  }

  async addBirthday(groupId: string, input: AddGroupBirthdayInput): Promise<GroupBirthdayRecord> {
    this.sequence += 1;
    const birthday: GroupBirthdayRecord = {
      id: `birthday${this.sequence}`,
      groupId,
      name: input.name,
      birthMonth: input.month,
      birthDay: input.day,
      birthYear: input.year,
      createdByTelegramId: input.createdByTelegramId ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.birthdays.set(birthday.id, birthday);
    return { ...birthday };
  }

  async removeBirthday(groupId: string, birthdayId: string): Promise<boolean> {
    const birthday = this.birthdays.get(birthdayId);
    if (!birthday || birthday.groupId !== groupId) return false;
    return this.birthdays.delete(birthdayId);
  }

  async findAnnouncementGroups(): Promise<GroupWithBirthdays[]> {
    return [...this.groups.values()]
      .filter((group) => group.announcements)
      .map((group) => ({
        ...group,
        birthdays: [...this.birthdays.values()]
          .filter((birthday) => birthday.groupId === group.id)
          .map((birthday) => ({ ...birthday })),
      }));
  }

  async claimAnnouncement(
    _groupId: string,
    birthdayId: string,
    jalaliYear: number,
  ): Promise<string | null> {
    const key = `${birthdayId}:${jalaliYear}`;
    if (this.claims.has(key)) return null;
    this.sequence += 1;
    const id = `claim${this.sequence}`;
    this.claims.set(key, id);
    return id;
  }

  async releaseAnnouncement(logId: string): Promise<void> {
    for (const [key, id] of this.claims) {
      if (id === logId) this.claims.delete(key);
    }
  }
}
