import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaBillingRepository } from '../../src/modules/billing/billing.repository.js';
import {
  db,
  disconnectTestDatabase,
  repositories,
  resetDatabase,
  seedUser,
} from './helpers/database.js';

const billing = new PrismaBillingRepository(db);
const { users } = repositories();

afterAll(disconnectTestDatabase);
beforeEach(resetDatabase);

const NOW = new Date('2026-11-25T10:00:00.000Z');

async function payment(
  userId: string,
  overrides: Partial<{
    plan: 'plus' | 'family';
    method: 'card' | 'crypto';
    expiresAt: Date;
  }> = {},
): Promise<string> {
  const created = await billing.createPayment({
    userId,
    plan: overrides.plan ?? 'plus',
    billingPeriod: 'monthly',
    amount: 39_000,
    currency: 'IRT',
    method: overrides.method ?? 'card',
    expiresAt: overrides.expiresAt ?? new Date(NOW.getTime() + 60 * 60_000),
  });
  return created.id;
}

describe('PrismaBillingRepository — real database', () => {
  it('activates exactly one of ten concurrent finalizations', async () => {
    const user = await seedUser(users);
    const paymentId = await payment(user.id);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => billing.finalizePayment(paymentId, NOW)),
    );

    expect(results.filter((result) => result !== null)).toHaveLength(1);
    expect((await billing.findPaymentById(paymentId))?.status).toBe('paid');
    expect((await billing.findSubscription(user.id))?.plan).toBe('plus');
    expect(await db.subscription.count({ where: { userId: user.id } })).toBe(1);
  });

  it('extends a same-plan subscription from its existing end date', async () => {
    const user = await seedUser(users);
    const first = await billing.finalizePayment(await payment(user.id), NOW);
    const second = await billing.finalizePayment(await payment(user.id), NOW);

    expect(first!.subscription.currentPeriodEnd.getTime()).toBeGreaterThan(
      NOW.getTime() + 29 * 86_400_000,
    );
    expect(second!.subscription.currentPeriodEnd.getTime()).toBeGreaterThan(
      first!.subscription.currentPeriodEnd.getTime() + 29 * 86_400_000,
    );
  });

  it('never activates an expired payment', async () => {
    const user = await seedUser(users);
    const paymentId = await payment(user.id, {
      expiresAt: new Date(NOW.getTime() - 60_000),
    });

    expect(await billing.finalizePayment(paymentId, NOW)).toBeNull();
    expect((await billing.findPaymentById(paymentId))?.status).toBe('expired');
    expect(await billing.findSubscription(user.id)).toBeNull();
  });

  it('stores and resolves a unique family invite code', async () => {
    const first = await seedUser(users);
    const second = await seedUser(users);

    await billing.setInviteCode(first.id, 'abc123def4');
    expect(await billing.findUserByInviteCode('abc123def4')).toEqual({ id: first.id });

    await billing.setInviteCode(second.id, 'abc123def5');
    await expect(billing.setInviteCode(second.id, 'abc123def4')).rejects.toThrow();
  });

  it('creates, counts and removes a family membership', async () => {
    const owner = await seedUser(users);
    const member = await seedUser(users);

    await billing.createMembership(owner.id, member.id);

    expect(await billing.findMembership(member.id)).toMatchObject({ ownerUserId: owner.id });
    expect(await billing.countFamilyMembers(owner.id)).toBe(1);
    const members = await billing.findFamilyMembers(owner.id);
    expect(members[0]?.memberUserId).toBe(member.id);

    expect(await billing.deleteFamilyMember(owner.id, member.id)).toBe(true);
    expect(await billing.countFamilyMembers(owner.id)).toBe(0);
  });

  it('cascades billing rows when the user is deleted', async () => {
    const owner = await seedUser(users);
    const member = await seedUser(users);
    await billing.finalizePayment(await payment(owner.id), NOW);
    await billing.createMembership(owner.id, member.id);

    await users.delete(owner.id);

    expect(await db.subscription.count({ where: { userId: owner.id } })).toBe(0);
    expect(await db.familyMembership.count({ where: { ownerUserId: owner.id } })).toBe(0);
    expect(await db.payment.count({ where: { userId: owner.id } })).toBe(0);
  });

  it('lists pending manual payments but not Stars or paid ones', async () => {
    const user = await seedUser(users);
    const card = await payment(user.id, { method: 'card' });
    const crypto = await payment(user.id, { method: 'crypto' });
    await billing.finalizePayment(card, NOW);

    const pending = await billing.listPendingManualPayments(20);

    expect(pending.map((item) => item.id)).toEqual([crypto]);
  });
});
