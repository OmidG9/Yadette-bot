import {
  MAX_GIFT_PRICE,
  MAX_GROUP_POOL_CONTRIBUTIONS,
  MAX_GROUP_POOL_TITLE_LENGTH,
} from '../../shared/constants/index.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { cleanText, truncate } from '../../shared/utils/text.js';
import type { GroupService } from './group.service.js';
import type { GroupRecord } from './group.types.js';
import type {
  CreateGroupPoolInput,
  GroupContributionRecord,
  GroupGiftPoolRecord,
  GroupPoolOverview,
  GroupPoolPrivacy,
  GroupPoolRepository,
  VisibleGroupContribution,
} from './group-pool.types.js';

export interface CreateGroupPoolValues {
  title: string;
  targetAmount: number;
  privacy?: GroupPoolPrivacy;
}

export interface ContributeValues {
  contributorTelegramId: string;
  displayName: string;
  amount: number;
}

/**
 * Phase 5 — one shared gift pool per group.
 *
 * Only a Telegram group admin may create, delete or re-configure a pool (the
 * handler checks that). Any member may record, update or remove their own
 * contribution. Amounts are recorded, never charged: this phase deliberately
 * has no payment gateway.
 *
 * Privacy is enforced here, not in the view: `getOverview` returns the visible
 * projection only, so a handler cannot accidentally render an anonymous name.
 */
export class GroupPoolService {
  constructor(
    private readonly pools: GroupPoolRepository,
    private readonly groups: GroupService,
  ) {}

  async getOverview(telegramChatId: string): Promise<GroupPoolOverview | null> {
    const group = await this.groups.get(telegramChatId);
    if (!group) return null;

    const pool = await this.pools.findByGroupId(group.id);
    if (!pool) {
      return {
        group,
        pool: null,
        contributions: [],
        total: 0,
        contributorCount: 0,
        progressPercent: 0,
        remaining: 0,
        reached: false,
      };
    }

    const rows = await this.pools.listContributions(pool.id);
    return overviewFrom(group, pool, rows);
  }

  async create(
    telegramChatId: string,
    values: CreateGroupPoolValues,
    createdByTelegramId?: string | null,
  ): Promise<GroupPoolOverview> {
    const group = await this.requireGroup(telegramChatId);
    if (await this.pools.findByGroupId(group.id)) {
      throw new ConflictError('Group already has an active gift pool', {
        telegramChatId,
      });
    }

    const title = cleanTitle(values.title);
    const targetAmount = normalizeAmount(values.targetAmount, 'target');
    const input: CreateGroupPoolInput = {
      title,
      targetAmount,
      privacy: values.privacy ?? 'NAME_AMOUNT',
      createdByTelegramId: createdByTelegramId ?? null,
    };

    await this.pools.create(group.id, input);
    return (await this.getOverview(telegramChatId)) as GroupPoolOverview;
  }

  /** Creates the share or replaces the member's previous amount. */
  async contribute(
    telegramChatId: string,
    values: ContributeValues,
  ): Promise<{ overview: GroupPoolOverview; created: boolean }> {
    const group = await this.requireGroup(telegramChatId);
    const pool = await this.requirePool(group.id, telegramChatId);
    const amount = normalizeAmount(values.amount, 'contribution');
    const displayName = cleanDisplayName(values.displayName);

    const existing = await this.pools.findContribution(pool.id, values.contributorTelegramId);
    if (!existing) {
      const count = await this.pools.countContributions(pool.id);
      if (count >= MAX_GROUP_POOL_CONTRIBUTIONS) {
        throw new ValidationError('Group gift pool is full', {
          telegramChatId,
          reason: 'full',
        });
      }
    }

    const result = await this.pools.upsertContribution(pool.id, {
      contributorTelegramId: values.contributorTelegramId,
      displayName,
      amount,
    });

    return {
      overview: (await this.getOverview(telegramChatId)) as GroupPoolOverview,
      created: result.created,
    };
  }

  async removeContribution(
    telegramChatId: string,
    contributorTelegramId: string,
  ): Promise<boolean> {
    const group = await this.requireGroup(telegramChatId);
    const pool = await this.requirePool(group.id, telegramChatId);
    return this.pools.removeContribution(pool.id, contributorTelegramId);
  }

  async setPrivacy(telegramChatId: string, privacy: GroupPoolPrivacy): Promise<GroupPoolOverview> {
    const group = await this.requireGroup(telegramChatId);
    const pool = await this.requirePool(group.id, telegramChatId);
    await this.pools.updatePrivacy(pool.id, privacy);
    return (await this.getOverview(telegramChatId)) as GroupPoolOverview;
  }

  async delete(telegramChatId: string): Promise<void> {
    const group = await this.requireGroup(telegramChatId);
    if (!(await this.pools.deleteByGroupId(group.id))) {
      throw new NotFoundError('Group gift pool', { telegramChatId });
    }
  }

  private async requireGroup(telegramChatId: string): Promise<GroupRecord> {
    const group = await this.groups.get(telegramChatId);
    if (!group) throw new NotFoundError('Group', { telegramChatId });
    return group;
  }

  private async requirePool(groupId: string, telegramChatId: string): Promise<GroupGiftPoolRecord> {
    const pool = await this.pools.findByGroupId(groupId);
    if (!pool) throw new NotFoundError('Group gift pool', { telegramChatId });
    return pool;
  }
}

function overviewFrom(
  group: GroupRecord,
  pool: GroupGiftPoolRecord,
  rows: GroupContributionRecord[],
): GroupPoolOverview {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const progressPercent = pool.targetAmount > 0 ? Math.round((total / pool.targetAmount) * 100) : 0;

  return {
    group,
    pool,
    contributions: visibleContributions(pool.privacy, rows),
    total,
    contributorCount: rows.length,
    progressPercent,
    remaining: Math.max(0, pool.targetAmount - total),
    reached: total >= pool.targetAmount,
  };
}

/** The only place a private contribution becomes group-visible. */
function visibleContributions(
  privacy: GroupPoolPrivacy,
  rows: GroupContributionRecord[],
): VisibleGroupContribution[] {
  if (privacy === 'ANONYMOUS') return [];
  if (privacy === 'NAME_ONLY') {
    return rows.map((row) => ({ name: row.displayName, amount: null }));
  }
  return rows.map((row) => ({ name: row.displayName, amount: row.amount }));
}

function cleanTitle(raw: string): string {
  const value = truncate(cleanText(raw), MAX_GROUP_POOL_TITLE_LENGTH);
  if (!value) throw new ValidationError('Gift pool title is required');
  return value;
}

function cleanDisplayName(raw: string): string {
  const value = truncate(cleanText(raw), 60);
  return value || 'عضو گروه';
}

function normalizeAmount(value: number, field: 'target' | 'contribution'): number {
  if (!Number.isInteger(value) || value <= 0 || value > MAX_GIFT_PRICE) {
    throw new ValidationError(`Invalid group gift pool ${field}`, { value });
  }
  return value;
}
