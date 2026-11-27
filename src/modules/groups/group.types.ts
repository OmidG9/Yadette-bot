/** Phase 4 — a Telegram group and its deliberately public birthday list. */
export interface GroupRecord {
  id: string;
  telegramChatId: string;
  title: string;
  timezone: string;
  announcements: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface GroupBirthdayRecord {
  id: string;
  groupId: string;
  name: string;
  birthMonth: number;
  birthDay: number;
  birthYear: number | null;
  createdByTelegramId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface GroupWithBirthdays extends GroupRecord {
  birthdays: GroupBirthdayRecord[];
}

export interface AddGroupBirthdayInput {
  name: string;
  month: number;
  day: number;
  year: number | null;
  createdByTelegramId?: string | null;
}

export interface GroupRepository {
  upsert(telegramChatId: string, title: string, timezone: string): Promise<GroupRecord>;
  findByChatId(telegramChatId: string): Promise<GroupRecord | null>;
  deleteByChatId(telegramChatId: string): Promise<void>;
  setAnnouncements(groupId: string, enabled: boolean): Promise<GroupRecord>;

  countBirthdays(groupId: string): Promise<number>;
  listBirthdays(groupId: string): Promise<GroupBirthdayRecord[]>;
  addBirthday(groupId: string, input: AddGroupBirthdayInput): Promise<GroupBirthdayRecord>;
  removeBirthday(groupId: string, birthdayId: string): Promise<boolean>;

  /** Groups with announcements switched on, including their birthday entries. */
  findAnnouncementGroups(): Promise<GroupWithBirthdays[]>;

  /** Atomically claims one (birthday, Jalali year) announcement. */
  claimAnnouncement(
    groupId: string,
    birthdayId: string,
    jalaliYear: number,
  ): Promise<string | null>;
  releaseAnnouncement(logId: string): Promise<void>;
}
