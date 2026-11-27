import { beforeEach, describe, expect, it } from 'vitest';
import { GroupPoolService } from '../../src/modules/groups/group-pool.service.js';
import { GroupService } from '../../src/modules/groups/group.service.js';
import { FakeGroupPoolRepository } from '../helpers/fake-group-pool.repository.js';
import { FakeGroupRepository } from '../helpers/fake-group.repository.js';

const CHAT = '-1001234567890';
const TITLE = 'گروه خانواده';

function setup(): { groups: GroupService; pools: GroupPoolService } {
  const groups = new GroupService(new FakeGroupRepository(), 'Asia/Tehran');
  const pools = new GroupPoolService(new FakeGroupPoolRepository(), groups);
  return { groups, pools };
}

describe('GroupPoolService', () => {
  let groups: GroupService;
  let pools: GroupPoolService;

  beforeEach(async () => {
    ({ groups, pools } = setup());
    await groups.register(CHAT, TITLE);
  });

  it('creates one pool per group with a target and a default privacy mode', async () => {
    const overview = await pools.create(CHAT, {
      title: 'کادوی تولد علی',
      targetAmount: 6_000_000,
    });

    expect(overview.pool?.title).toBe('کادوی تولد علی');
    expect(overview.pool?.targetAmount).toBe(6_000_000);
    expect(overview.pool?.privacy).toBe('NAME_AMOUNT');
    expect(overview.total).toBe(0);
    expect(overview.progressPercent).toBe(0);
  });

  it('refuses a second pool until the first one is deleted', async () => {
    await pools.create(CHAT, { title: 'کادوی علی', targetAmount: 1_000_000 });

    await expect(
      pools.create(CHAT, { title: 'کادوی سارا', targetAmount: 2_000_000 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    await pools.delete(CHAT);
    const next = await pools.create(CHAT, { title: 'کادوی سارا', targetAmount: 2_000_000 });
    expect(next.pool?.title).toBe('کادوی سارا');
  });

  it('records and updates one share per member', async () => {
    await pools.create(CHAT, { title: 'کادوی علی', targetAmount: 4_000_000 });

    const first = await pools.contribute(CHAT, {
      contributorTelegramId: '1',
      displayName: 'سارا',
      amount: 1_000_000,
    });
    const updated = await pools.contribute(CHAT, {
      contributorTelegramId: '1',
      displayName: 'سارا',
      amount: 1_500_000,
    });

    expect(first.created).toBe(true);
    expect(updated.created).toBe(false);
    expect(updated.overview.contributorCount).toBe(1);
    expect(updated.overview.total).toBe(1_500_000);
    expect(updated.overview.progressPercent).toBe(38);
  });

  it('shows names and amounts only in the chosen mode', async () => {
    await pools.create(CHAT, {
      title: 'کادوی علی',
      targetAmount: 2_000_000,
      privacy: 'NAME_ONLY',
    });
    await pools.contribute(CHAT, {
      contributorTelegramId: '1',
      displayName: 'سارا',
      amount: 500_000,
    });

    const named = await pools.getOverview(CHAT);
    expect(named?.contributions).toEqual([{ name: 'سارا', amount: null }]);
    // Amounts are hidden from rows but the total still drives progress.
    expect(named?.total).toBe(500_000);
    expect(named?.progressPercent).toBe(25);

    await pools.setPrivacy(CHAT, 'ANONYMOUS');
    const anonymous = await pools.getOverview(CHAT);
    expect(anonymous?.contributions).toEqual([]);
    expect(anonymous?.contributorCount).toBe(1);
    expect(anonymous?.total).toBe(500_000);
  });

  it('marks the target as reached and never reports a negative remainder', async () => {
    await pools.create(CHAT, { title: 'کادوی علی', targetAmount: 1_000_000 });
    const { overview } = await pools.contribute(CHAT, {
      contributorTelegramId: '1',
      displayName: 'سارا',
      amount: 1_200_000,
    });

    expect(overview.reached).toBe(true);
    expect(overview.remaining).toBe(0);
    expect(overview.progressPercent).toBe(120);
  });

  it('lets a member remove only their own share', async () => {
    await pools.create(CHAT, { title: 'کادوی علی', targetAmount: 1_000_000 });
    await pools.contribute(CHAT, {
      contributorTelegramId: '1',
      displayName: 'سارا',
      amount: 400_000,
    });
    await pools.contribute(CHAT, {
      contributorTelegramId: '2',
      displayName: 'رضا',
      amount: 100_000,
    });

    expect(await pools.removeContribution(CHAT, '1')).toBe(true);
    expect(await pools.removeContribution(CHAT, '1')).toBe(false);

    const overview = await pools.getOverview(CHAT);
    expect(overview?.contributorCount).toBe(1);
    expect(overview?.total).toBe(100_000);
  });

  it('rejects contributions and mutations when no pool exists', async () => {
    await expect(
      pools.contribute(CHAT, {
        contributorTelegramId: '1',
        displayName: 'سارا',
        amount: 1,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(pools.delete(CHAT)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('returns null for a chat that has never registered', async () => {
    expect(await pools.getOverview('-100999')).toBeNull();
  });
});
