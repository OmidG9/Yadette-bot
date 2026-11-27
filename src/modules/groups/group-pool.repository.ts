import type { GroupContribution, GroupGiftPool, PrismaClient } from '@prisma/client';
import type {
  CreateGroupPoolInput,
  GroupContributionRecord,
  GroupGiftPoolRecord,
  GroupPoolPrivacy,
  GroupPoolRepository,
  UpsertContributionInput,
  UpsertContributionResult,
} from './group-pool.types.js';

function toPool(row: GroupGiftPool): GroupGiftPoolRecord {
  return {
    id: row.id,
    groupId: row.groupId,
    title: row.title,
    targetAmount: row.targetAmount,
    privacy: row.privacy,
    createdByTelegramId: row.createdByTelegramId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toContribution(row: GroupContribution): GroupContributionRecord {
  return {
    id: row.id,
    poolId: row.poolId,
    contributorTelegramId: row.contributorTelegramId,
    displayName: row.displayName,
    amount: row.amount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaGroupPoolRepository implements GroupPoolRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByGroupId(groupId: string): Promise<GroupGiftPoolRecord | null> {
    const row = await this.db.groupGiftPool.findUnique({ where: { groupId } });
    return row ? toPool(row) : null;
  }

  async create(groupId: string, input: CreateGroupPoolInput): Promise<GroupGiftPoolRecord> {
    const row = await this.db.groupGiftPool.create({
      data: {
        groupId,
        title: input.title,
        targetAmount: input.targetAmount,
        privacy: input.privacy,
        createdByTelegramId: input.createdByTelegramId ?? null,
      },
    });
    return toPool(row);
  }

  async updatePrivacy(poolId: string, privacy: GroupPoolPrivacy): Promise<GroupGiftPoolRecord> {
    const row = await this.db.groupGiftPool.update({
      where: { id: poolId },
      data: { privacy },
    });
    return toPool(row);
  }

  async deleteByGroupId(groupId: string): Promise<boolean> {
    const result = await this.db.groupGiftPool.deleteMany({ where: { groupId } });
    return result.count > 0;
  }

  async listContributions(poolId: string): Promise<GroupContributionRecord[]> {
    const rows = await this.db.groupContribution.findMany({
      where: { poolId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toContribution);
  }

  async findContribution(
    poolId: string,
    contributorTelegramId: string,
  ): Promise<GroupContributionRecord | null> {
    const row = await this.db.groupContribution.findUnique({
      where: { poolId_contributorTelegramId: { poolId, contributorTelegramId } },
    });
    return row ? toContribution(row) : null;
  }

  async countContributions(poolId: string): Promise<number> {
    return this.db.groupContribution.count({ where: { poolId } });
  }

  async upsertContribution(
    poolId: string,
    input: UpsertContributionInput,
  ): Promise<UpsertContributionResult> {
    const existing = await this.findContribution(poolId, input.contributorTelegramId);
    const row = await this.db.groupContribution.upsert({
      where: {
        poolId_contributorTelegramId: {
          poolId,
          contributorTelegramId: input.contributorTelegramId,
        },
      },
      create: {
        poolId,
        contributorTelegramId: input.contributorTelegramId,
        displayName: input.displayName,
        amount: input.amount,
      },
      update: {
        displayName: input.displayName,
        amount: input.amount,
      },
    });
    return { record: toContribution(row), created: existing === null };
  }

  async removeContribution(poolId: string, contributorTelegramId: string): Promise<boolean> {
    const result = await this.db.groupContribution.deleteMany({
      where: { poolId, contributorTelegramId },
    });
    return result.count > 0;
  }
}
