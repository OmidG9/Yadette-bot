import { randomBytes } from 'node:crypto';
import type {
  BillingRepository,
  FamilyMemberRecord,
  PaidPlanId,
  PlanEntitlements,
} from './billing.types.js';
import { FAMILY_MAX_MEMBERS, FREE_PERSON_LIMIT } from './plan.catalog.js';

export interface FamilyInvite {
  code: string;
  link: string;
}

export type JoinFamilyResult =
  | { ok: true; ownerUserId: string }
  | { ok: false; reason: 'invalid_code' | 'owner' | 'already_member' | 'own_plan' | 'full' };

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/**
 * Entitlements are derived, never stored.
 *
 * A subscription is active only while `currentPeriodEnd` is in the future, so
 * expiry needs no cron. A family member inherits the owner's *family* plan for
 * exactly as long as it is active; the moment it lapses they fall back to Free.
 */
export class PlanService {
  constructor(
    private readonly billing: BillingRepository,
    private readonly freePersonLimit: number = FREE_PERSON_LIMIT,
    private readonly familyMaxMembers: number = FAMILY_MAX_MEMBERS,
  ) {}

  async getEntitlements(userId: string, now: Date = new Date()): Promise<PlanEntitlements> {
    const own = await this.billing.findSubscription(userId);
    const ownActive = own && own.status === 'active' && own.currentPeriodEnd > now;

    if (ownActive) {
      const isFamily = own.plan === 'family';
      return {
        plan: own.plan,
        source: 'own',
        currentPeriodEnd: own.currentPeriodEnd,
        personLimit: null,
        calendarExport: true,
        family: isFamily
          ? {
              isOwner: true,
              ownerUserId: userId,
              memberCount: await this.billing.countFamilyMembers(userId),
              maxMembers: this.familyMaxMembers,
            }
          : null,
      };
    }

    const membership = await this.billing.findMembership(userId);
    if (membership) {
      const owner = await this.billing.findSubscription(membership.ownerUserId);
      if (owner && owner.status === 'active' && owner.plan === 'family' && owner.currentPeriodEnd > now) {
        return {
          plan: 'family',
          source: 'family',
          currentPeriodEnd: owner.currentPeriodEnd,
          personLimit: null,
          calendarExport: true,
          family: {
            isOwner: false,
            ownerUserId: membership.ownerUserId,
            memberCount: await this.billing.countFamilyMembers(membership.ownerUserId),
            maxMembers: this.familyMaxMembers,
          },
        };
      }
    }

    return {
      plan: 'free',
      source: 'free',
      currentPeriodEnd: null,
      personLimit: this.freePersonLimit,
      calendarExport: false,
      family: null,
    };
  }

  /** `currentCount` is passed in so a caller that already counted does not pay twice. */
  async canAddPerson(userId: string, currentCount: number, now?: Date): Promise<boolean> {
    const entitlements = await this.getEntitlements(userId, now);
    return entitlements.personLimit === null || currentCount < entitlements.personLimit;
  }

  async canExportCalendar(userId: string, now?: Date): Promise<boolean> {
    return (await this.getEntitlements(userId, now)).calendarExport;
  }

  /**
   * A family invite is a capability link. The code lives on the owner's user row
   * so a generated link survives restarts and can be rotated by overwriting it.
   */
  async createInvite(
    userId: string,
    botUsername: string | undefined,
    now?: Date,
  ): Promise<FamilyInvite | null> {
    const entitlements = await this.getEntitlements(userId, now);
    if (
      entitlements.plan !== 'family' ||
      entitlements.source !== 'own' ||
      !entitlements.family?.isOwner
    ) {
      return null;
    }

    let code = await this.billing.getInviteCode(userId);

    if (!code) {
      for (let attempt = 0; attempt < 5 && !code; attempt += 1) {
        const candidate = randomBytes(5).toString('hex');
        try {
          await this.billing.setInviteCode(userId, candidate);
          code = candidate;
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
        }
      }
    }

    if (!code) return null;

    return {
      code,
      link: botUsername
        ? `https://t.me/${botUsername}?start=family_${code}`
        : `family_${code}`,
    };
  }

  async joinFamily(userId: string, rawCode: string, now?: Date): Promise<JoinFamilyResult> {
    const code = rawCode.trim().toLowerCase();
    if (!/^[a-f0-9]{6,32}$/.test(code)) return { ok: false, reason: 'invalid_code' };

    const owner = await this.billing.findUserByInviteCode(code);
    if (!owner) return { ok: false, reason: 'invalid_code' };
    if (owner.id === userId) return { ok: false, reason: 'owner' };

    const existing = await this.billing.findMembership(userId);
    if (existing) return { ok: false, reason: 'already_member' };

    const ownSubscription = await this.billing.findSubscription(userId);
    if (ownSubscription && ownSubscription.status === 'active' && ownSubscription.currentPeriodEnd > (now ?? new Date())) {
      return { ok: false, reason: 'own_plan' };
    }

    const ownerEntitlements = await this.getEntitlements(owner.id, now);
    if (
      ownerEntitlements.plan !== 'family' ||
      ownerEntitlements.source !== 'own' ||
      !ownerEntitlements.family?.isOwner
    ) {
      return { ok: false, reason: 'invalid_code' };
    }

    if (ownerEntitlements.family.memberCount >= this.familyMaxMembers - 1) {
      return { ok: false, reason: 'full' };
    }

    try {
      await this.billing.createMembership(owner.id, userId);
    } catch (error) {
      if (isUniqueViolation(error)) return { ok: false, reason: 'already_member' };
      throw error;
    }

    return { ok: true, ownerUserId: owner.id };
  }

  async leaveFamily(userId: string): Promise<boolean> {
    return this.billing.deleteMembership(userId);
  }

  async listFamily(
    userId: string,
    now?: Date,
  ): Promise<{ isOwner: boolean; ownerUserId: string | null; members: FamilyMemberRecord[] }> {
    const entitlements = await this.getEntitlements(userId, now);
    if (entitlements.plan !== 'family' || !entitlements.family) {
      return { isOwner: false, ownerUserId: null, members: [] };
    }

    if (!entitlements.family.isOwner) {
      return {
        isOwner: false,
        ownerUserId: entitlements.family.ownerUserId,
        members: [],
      };
    }

    return {
      isOwner: true,
      ownerUserId: userId,
      members: await this.billing.findFamilyMembers(userId),
    };
  }

  async removeFamilyMember(ownerUserId: string, memberUserId: string, now?: Date): Promise<boolean> {
    const entitlements = await this.getEntitlements(ownerUserId, now);
    if (
      entitlements.plan !== 'family' ||
      entitlements.source !== 'own' ||
      !entitlements.family?.isOwner
    ) {
      return false;
    }
    return this.billing.deleteFamilyMember(ownerUserId, memberUserId);
  }

  /** Used by the UI to render `۱۰ / ۱۰` and disable the add button. */
  limitLabel(entitlements: PlanEntitlements): string {
    return entitlements.personLimit === null ? '∞' : String(entitlements.personLimit);
  }

  planForDisplay(plan: PlanEntitlements['plan']): string {
    if (plan === 'plus') return 'Plus';
    if (plan === 'family') return 'خانواده';
    return 'رایگان';
  }

  paidPlanOrNull(value: string): PaidPlanId | null {
    return value === 'plus' || value === 'family' ? value : null;
  }
}
