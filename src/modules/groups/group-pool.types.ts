import type { GroupRecord } from './group.types.js';

/** Phase 5 — how much of a contribution is visible to the whole group. */
export type GroupPoolPrivacy = 'NAME_AMOUNT' | 'NAME_ONLY' | 'ANONYMOUS';

export interface GroupGiftPoolRecord {
  id: string;
  groupId: string;
  title: string;
  /** Target in Toman. */
  targetAmount: number;
  privacy: GroupPoolPrivacy;
  createdByTelegramId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface GroupContributionRecord {
  id: string;
  poolId: string;
  contributorTelegramId: string;
  displayName: string;
  amount: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The only projection a group is allowed to see.
 *
 * `amount` is null when the pool hides amounts; both fields are null-shaped for
 * anonymous pools because those rows are not exposed at all. Keeping this type
 * separate from the record makes it hard to render a private field by accident.
 */
export interface VisibleGroupContribution {
  name: string | null;
  amount: number | null;
}

export interface GroupPoolOverview {
  group: GroupRecord;
  pool: GroupGiftPoolRecord | null;
  contributions: VisibleGroupContribution[];
  total: number;
  contributorCount: number;
  progressPercent: number;
  /** Toman still missing; zero once the target is reached. */
  remaining: number;
  reached: boolean;
}

export interface CreateGroupPoolInput {
  title: string;
  targetAmount: number;
  privacy: GroupPoolPrivacy;
  createdByTelegramId?: string | null;
}

export interface UpsertContributionInput {
  contributorTelegramId: string;
  displayName: string;
  amount: number;
}

export interface UpsertContributionResult {
  record: GroupContributionRecord;
  /** False when the member already had a share and it was updated. */
  created: boolean;
}

/**
 * Persistence boundary for group gift pools.
 *
 * A group has at most one pool (`groupId` is unique). Deleting the pool is the
 * way to start a new one, which keeps `/pool` unambiguous in a chat.
 */
export interface GroupPoolRepository {
  findByGroupId(groupId: string): Promise<GroupGiftPoolRecord | null>;
  create(groupId: string, input: CreateGroupPoolInput): Promise<GroupGiftPoolRecord>;
  updatePrivacy(poolId: string, privacy: GroupPoolPrivacy): Promise<GroupGiftPoolRecord>;
  deleteByGroupId(groupId: string): Promise<boolean>;

  listContributions(poolId: string): Promise<GroupContributionRecord[]>;
  findContribution(
    poolId: string,
    contributorTelegramId: string,
  ): Promise<GroupContributionRecord | null>;
  countContributions(poolId: string): Promise<number>;
  upsertContribution(
    poolId: string,
    input: UpsertContributionInput,
  ): Promise<UpsertContributionResult>;
  removeContribution(poolId: string, contributorTelegramId: string): Promise<boolean>;
}
