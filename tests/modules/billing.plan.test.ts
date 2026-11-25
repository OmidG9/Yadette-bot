import { describe, expect, it } from 'vitest';
import { PlanService } from '../../src/modules/billing/plan.service.js';
import { FakeBillingRepository } from '../helpers/fakes.js';

const NOW = new Date('2026-11-25T10:00:00.000Z');

function service(freeLimit = 10, familyMax = 5): {
  plans: PlanService;
  billing: FakeBillingRepository;
} {
  const billing = new FakeBillingRepository();
  return { plans: new PlanService(billing, freeLimit, familyMax), billing };
}

describe('PlanService entitlements', () => {
  it('gives a user without a subscription the free limit and no calendar export', async () => {
    const { plans } = service();

    const entitlements = await plans.getEntitlements('user1', NOW);

    expect(entitlements.plan).toBe('free');
    expect(entitlements.source).toBe('free');
    expect(entitlements.personLimit).toBe(10);
    expect(entitlements.calendarExport).toBe(false);
    expect(await plans.canAddPerson('user1', 9, NOW)).toBe(true);
    expect(await plans.canAddPerson('user1', 10, NOW)).toBe(false);
  });

  it('treats an expired subscription as free', async () => {
    const { plans, billing } = service();
    billing.setSubscription('user1', 'plus', new Date('2026-11-24T10:00:00.000Z'));

    const entitlements = await plans.getEntitlements('user1', NOW);

    expect(entitlements.plan).toBe('free');
    expect(entitlements.personLimit).toBe(10);
  });

  it('unlocks unlimited people and calendar export for an active paid plan', async () => {
    const { plans, billing } = service();
    billing.setSubscription('user1', 'plus', new Date('2026-12-25T10:00:00.000Z'));

    const entitlements = await plans.getEntitlements('user1', NOW);

    expect(entitlements.plan).toBe('plus');
    expect(entitlements.source).toBe('own');
    expect(entitlements.personLimit).toBeNull();
    expect(entitlements.calendarExport).toBe(true);
    expect(await plans.canAddPerson('user1', 10_000, NOW)).toBe(true);
  });
});

describe('PlanService family', () => {
  it('lets a family owner create an invite and a member inherit the family plan', async () => {
    const { plans, billing } = service();
    billing.setSubscription('owner', 'family', new Date('2026-12-25T10:00:00.000Z'));

    const invite = await plans.createInvite('owner', 'yadetteBot', NOW);
    expect(invite?.link).toContain('start=family_');

    const joined = await plans.joinFamily('member', invite!.code, NOW);
    expect(joined).toEqual({ ok: true, ownerUserId: 'owner' });

    const member = await plans.getEntitlements('member', NOW);
    expect(member.plan).toBe('family');
    expect(member.source).toBe('family');
    expect(member.personLimit).toBeNull();
    expect(member.calendarExport).toBe(true);

    const family = await plans.listFamily('owner', NOW);
    expect(family.isOwner).toBe(true);
    expect(family.members.map((item) => item.memberUserId)).toEqual(['member']);
  });

  it('does not let a family exceed its seat count', async () => {
    const { plans, billing } = service(10, 2);
    billing.setSubscription('owner', 'family', new Date('2026-12-25T10:00:00.000Z'));
    const invite = await plans.createInvite('owner', 'yadetteBot', NOW);

    expect((await plans.joinFamily('member1', invite!.code, NOW)).ok).toBe(true);
    const second = await plans.joinFamily('member2', invite!.code, NOW);

    expect(second).toEqual({ ok: false, reason: 'full' });
  });

  it('does not let a member join twice or an owner join their own family', async () => {
    const { plans, billing } = service();
    billing.setSubscription('owner', 'family', new Date('2026-12-25T10:00:00.000Z'));
    const invite = await plans.createInvite('owner', 'yadetteBot', NOW);

    expect(await plans.joinFamily('owner', invite!.code, NOW)).toEqual({
      ok: false,
      reason: 'owner',
    });

    expect((await plans.joinFamily('member', invite!.code, NOW)).ok).toBe(true);
    expect(await plans.joinFamily('member', invite!.code, NOW)).toEqual({
      ok: false,
      reason: 'already_member',
    });
  });

  it('removes a member and lets them fall back to free', async () => {
    const { plans, billing } = service();
    billing.setSubscription('owner', 'family', new Date('2026-12-25T10:00:00.000Z'));
    const invite = await plans.createInvite('owner', 'yadetteBot', NOW);
    await plans.joinFamily('member', invite!.code, NOW);

    expect(await plans.removeFamilyMember('owner', 'member', NOW)).toBe(true);
    expect((await plans.getEntitlements('member', NOW)).plan).toBe('free');
  });

  it('does not create an invite without an active family subscription', async () => {
    const { plans } = service();
    expect(await plans.createInvite('user1', 'yadetteBot', NOW)).toBeNull();
  });
});
