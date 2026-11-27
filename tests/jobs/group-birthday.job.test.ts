import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupBirthdayJob } from '../../src/jobs/group-birthday.job.js';
import { GroupService } from '../../src/modules/groups/group.service.js';
import { currentJalaliDate } from '../../src/shared/utils/date.js';
import { FakeGroupRepository } from '../helpers/fake-group.repository.js';
import type { Mock } from 'vitest';
import type { Bot } from 'grammy';
import type { AppContext } from '../../src/bot/context.js';

const NOW = new Date('2026-11-27T08:00:00.000Z'); // 11:30 Tehran
const CHAT = '-1001234567890';
const TITLE = 'گروه خانواده';

interface FakeBot {
  bot: Bot<AppContext>;
  sendMessage: Mock;
}

function fakeBot(): FakeBot {
  const sendMessage = vi.fn(async () => ({ message_id: 1 }));
  return {
    bot: { api: { sendMessage } } as unknown as Bot<AppContext>,
    sendMessage,
  };
}

describe('GroupBirthdayJob', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function setup(): Promise<{
    groups: GroupService;
    today: ReturnType<typeof currentJalaliDate>;
  }> {
    const groups = new GroupService(new FakeGroupRepository(), 'Asia/Tehran');
    const today = currentJalaliDate('Asia/Tehran', NOW);
    await groups.addBirthday(CHAT, TITLE, {
      name: 'رضا',
      month: today.jm,
      day: today.jd,
      year: null,
    });
    await groups.setAnnouncements(CHAT, true);
    return { groups, today };
  }

  it('announces a birthday exactly once', async () => {
    const { groups } = await setup();
    const { bot, sendMessage } = fakeBot();
    const job = new GroupBirthdayJob({ groups, bot });

    await job.run();
    await job.run();

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith(
      CHAT,
      expect.stringContaining('امروز تولد رضا'),
      expect.objectContaining({ parse_mode: 'HTML' }),
    );
  });

  it('releases the claim when Telegram send fails, so a later tick retries', async () => {
    const { groups } = await setup();
    const { bot, sendMessage } = fakeBot();
    sendMessage
      .mockRejectedValueOnce(new Error('telegram down'))
      .mockResolvedValueOnce({ message_id: 2 });

    const job = new GroupBirthdayJob({ groups, bot });
    await job.run();
    await job.run();

    expect(sendMessage).toHaveBeenCalledTimes(2);
  });
});
