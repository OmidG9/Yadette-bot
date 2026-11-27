import type {
  CreateGroupPoolInput,
  GroupContributionRecord,
  GroupGiftPoolRecord,
  GroupPoolPrivacy,
  GroupPoolRepository,
  UpsertContributionInput,
  UpsertContributionResult,
} from '../../src/modules/groups/group-pool.types.js';

export class FakeGroupPoolRepository implements GroupPoolRepository {
  private pools = new Map<string, GroupGiftPoolRecord>();
  private contributions = new Map<string, GroupContributionRecord>();
  private sequence = 0;

  async findByGroupId(groupId: string): Promise<GroupGiftPoolRecord | null> {
    const pool = [...this.pools.values()].find((item) => item.groupId === groupId);
    return pool ? { ...pool } : null;
  }

  async create(groupId: string, input: CreateGroupPoolInput): Promise<GroupGiftPoolRecord> {
    this.sequence += 1;
    const pool: GroupGiftPoolRecord = {
      id: `pool${this.sequence}`,
      groupId,
      title: input.title,
      targetAmount: input.targetAmount,
      privacy: input.privacy,
      createdByTelegramId: input.createdByTelegramId ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.pools.set(pool.id, pool);
    return { ...pool };
  }

  async updatePrivacy(poolId: string, privacy: GroupPoolPrivacy): Promise<GroupGiftPoolRecord> {
    const pool = this.pools.get(poolId);
    if (!pool) throw new Error('Pool not found');
    pool.privacy = privacy;
    pool.updatedAt = new Date();
    return { ...pool };
  }

  async deleteByGroupId(groupId: string): Promise<boolean> {
    const pool = [...this.pools.values()].find((item) => item.groupId === groupId);
    if (!pool) return false;

    this.pools.delete(pool.id);
    for (const [id, contribution] of this.contributions) {
      if (contribution.poolId === pool.id) this.contributions.delete(id);
    }
    return true;
  }

  async listContributions(poolId: string): Promise<GroupContributionRecord[]> {
    return [...this.contributions.values()]
      .filter((contribution) => contribution.poolId === poolId)
      .sort(
        (left, right) =>
          left.createdAt.getTime() - right.createdAt.getTime() || left.id.localeCompare(right.id),
      )
      .map((contribution) => ({ ...contribution }));
  }

  async findContribution(
    poolId: string,
    contributorTelegramId: string,
  ): Promise<GroupContributionRecord | null> {
    const contribution = [...this.contributions.values()].find(
      (item) => item.poolId === poolId && item.contributorTelegramId === contributorTelegramId,
    );
    return contribution ? { ...contribution } : null;
  }

  async countContributions(poolId: string): Promise<number> {
    return [...this.contributions.values()].filter((contribution) => contribution.poolId === poolId)
      .length;
  }

  async upsertContribution(
    poolId: string,
    input: UpsertContributionInput,
  ): Promise<UpsertContributionResult> {
    const existing = [...this.contributions.values()].find(
      (item) =>
        item.poolId === poolId && item.contributorTelegramId === input.contributorTelegramId,
    );

    if (existing) {
      existing.displayName = input.displayName;
      existing.amount = input.amount;
      existing.updatedAt = new Date();
      return { record: { ...existing }, created: false };
    }

    this.sequence += 1;
    const contribution: GroupContributionRecord = {
      id: `contribution${this.sequence}`,
      poolId,
      contributorTelegramId: input.contributorTelegramId,
      displayName: input.displayName,
      amount: input.amount,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.contributions.set(contribution.id, contribution);
    return { record: { ...contribution }, created: true };
  }

  async removeContribution(poolId: string, contributorTelegramId: string): Promise<boolean> {
    const contribution = [...this.contributions.values()].find(
      (item) => item.poolId === poolId && item.contributorTelegramId === contributorTelegramId,
    );
    if (!contribution) return false;
    return this.contributions.delete(contribution.id);
  }
}
