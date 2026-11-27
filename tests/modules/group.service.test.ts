import { describe, expect, it } from 'vitest';
import { GroupService } from '../../src/modules/groups/group.service.js';
import { currentJalaliDate } from '../../src/shared/utils/date.js';
import { FakeGroupRepository } from '../helpers/fake-group.repository.js';

function setup(): GroupService {
  return new GroupService(new FakeGroupRepository(), 'Asia/Tehran');
}

const CHAT = '-1001234567890';
const TITLE = 'گروه خانواده';

describe('GroupService', () => {
  it('registers a group and adds a birthday to the public list', async () => {
    const service = setup();

    await service.register(CHAT, TITLE);
    await service.addBirthday(CHAT, TITLE, {
      name: 'رضا',
      month: 7,
      day: 18,
      year: 1380,
    });

    const overview = await service.getOverview(CHAT);
    expect(overview?.group.telegramChatId).toBe(CHAT);
    expect(overview?.items[0]?.birthday.name).toBe('رضا');
    expect(overview?.items[0]?.rule.month).toBe(7);
  });

  it('removes entries by their 1-based list index', async () => {
    const service = setup();
    await service.addBirthday(CHAT, TITLE, { name: 'اول', month: 1, day: 1, year: null });
    await service.addBirthday(CHAT, TITLE, { name: 'دوم', month: 2, day: 1, year: null });

    const removed = await service.removeBirthday(CHAT, 2);

    expect(removed.name).toBe('دوم');
    expect((await service.getOverview(CHAT))?.items).toHaveLength(1);
  });

  it('rejects an invalid or future date', async () => {
    const service = setup();
    const future = currentJalaliDate('Asia/Tehran').jy + 1;

    await expect(
      service.addBirthday(CHAT, TITLE, { name: 'رضا', month: 13, day: 1, year: null }),
    ).rejects.toThrow();

    await expect(
      service.addBirthday(CHAT, TITLE, { name: 'رضا', month: 1, day: 1, year: future }),
    ).rejects.toThrow();
  });

  it('toggles announcements and claims each birthday once per year', async () => {
    const service = setup();
    const now = new Date('2026-11-27T08:00:00.000Z'); // 11:30 in Tehran
    const today = currentJalaliDate('Asia/Tehran', now);

    await service.addBirthday(CHAT, TITLE, {
      name: 'رضا',
      month: today.jm,
      day: today.jd,
      year: null,
    });
    await service.setAnnouncements(CHAT, true);

    const first = await service.dueAnnouncements(now);
    expect(first).toHaveLength(1);
    expect(first[0]?.birthday.name).toBe('رضا');

    // The unique claim prevents a second post for the same year.
    expect(await service.dueAnnouncements(now)).toEqual([]);

    // A failed send releases the claim, so a later tick can retry.
    await service.releaseAnnouncement(first[0]!.logId);
    expect(await service.dueAnnouncements(now)).toHaveLength(1);
  });

  it('does not announce before 9am in the group timezone', async () => {
    const service = setup();
    const now = new Date('2026-11-27T03:00:00.000Z'); // 06:30 in Tehran
    const today = currentJalaliDate('Asia/Tehran', now);

    await service.addBirthday(CHAT, TITLE, {
      name: 'رضا',
      month: today.jm,
      day: today.jd,
      year: null,
    });
    await service.setAnnouncements(CHAT, true);

    expect(await service.dueAnnouncements(now)).toEqual([]);
  });

  it('deletes group data when the bot is removed', async () => {
    const service = setup();
    await service.addBirthday(CHAT, TITLE, { name: 'رضا', month: 1, day: 1, year: null });

    await service.forgetGroup(CHAT);

    expect(await service.get(CHAT)).toBeNull();
    expect(await service.getOverview(CHAT)).toBeNull();
  });
});
