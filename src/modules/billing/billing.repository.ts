import type { Prisma, PrismaClient, Payment, Subscription } from '@prisma/client';
import type {
  BillingPeriod,
  BillingRepository,
  FamilyMemberRecord,
  PaidPlanId,
  PaymentRecord,
  PaymentStatus,
  SubscriptionRecord,
} from './billing.types.js';
import { addPeriod } from './plan.catalog.js';

function toSubscriptionRecord(row: Subscription): SubscriptionRecord {
  return {
    id: row.id,
    userId: row.userId,
    plan: row.plan as PaidPlanId,
    status: row.status as SubscriptionRecord['status'],
    currentPeriodEnd: row.currentPeriodEnd,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toPaymentRecord(row: Payment): PaymentRecord {
  return {
    id: row.id,
    userId: row.userId,
    plan: row.plan as PaidPlanId,
    billingPeriod: row.billingPeriod as BillingPeriod,
    amount: row.amount,
    currency: row.currency as PaymentRecord['currency'],
    method: row.method as PaymentRecord['method'],
    status: row.status as PaymentStatus,
    providerRef: row.providerRef,
    authority: row.authority,
    receiptText: row.receiptText,
    metadata: row.metadata,
    expiresAt: row.expiresAt,
    paidAt: row.paidAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaBillingRepository implements BillingRepository {
  constructor(private readonly db: PrismaClient) {}

  async findSubscription(userId: string): Promise<SubscriptionRecord | null> {
    const row = await this.db.subscription.findUnique({ where: { userId } });
    return row ? toSubscriptionRecord(row) : null;
  }

  async findMembership(
    memberUserId: string,
  ): Promise<{ ownerUserId: string; createdAt: Date } | null> {
    const row = await this.db.familyMembership.findUnique({
      where: { memberUserId },
      select: { ownerUserId: true, createdAt: true },
    });
    return row ?? null;
  }

  async findFamilyMembers(ownerUserId: string): Promise<FamilyMemberRecord[]> {
    const rows = await this.db.familyMembership.findMany({
      where: { ownerUserId },
      orderBy: { createdAt: 'asc' },
      select: {
        memberUserId: true,
        createdAt: true,
        member: {
          select: { telegramId: true, firstName: true, username: true },
        },
      },
    });

    return rows.map((row) => ({
      memberUserId: row.memberUserId,
      telegramId: row.member.telegramId,
      firstName: row.member.firstName,
      username: row.member.username,
      createdAt: row.createdAt,
    }));
  }

  async countFamilyMembers(ownerUserId: string): Promise<number> {
    return this.db.familyMembership.count({ where: { ownerUserId } });
  }

  async createMembership(ownerUserId: string, memberUserId: string): Promise<void> {
    await this.db.familyMembership.create({ data: { ownerUserId, memberUserId } });
  }

  async deleteMembership(memberUserId: string): Promise<boolean> {
    const result = await this.db.familyMembership.deleteMany({ where: { memberUserId } });
    return result.count > 0;
  }

  async deleteFamilyMember(ownerUserId: string, memberUserId: string): Promise<boolean> {
    const result = await this.db.familyMembership.deleteMany({
      where: { ownerUserId, memberUserId },
    });
    return result.count > 0;
  }

  async findUserByInviteCode(code: string): Promise<{ id: string } | null> {
    return this.db.user.findUnique({ where: { familyInviteCode: code }, select: { id: true } });
  }

  async getInviteCode(userId: string): Promise<string | null> {
    const row = await this.db.user.findUnique({
      where: { id: userId },
      select: { familyInviteCode: true },
    });
    return row?.familyInviteCode ?? null;
  }

  async setInviteCode(userId: string, code: string): Promise<void> {
    await this.db.user.update({ where: { id: userId }, data: { familyInviteCode: code } });
  }

  async findPaymentById(paymentId: string): Promise<PaymentRecord | null> {
    const row = await this.db.payment.findUnique({ where: { id: paymentId } });
    return row ? toPaymentRecord(row) : null;
  }

  async findPaymentByAuthority(authority: string): Promise<PaymentRecord | null> {
    const row = await this.db.payment.findFirst({ where: { authority } });
    return row ? toPaymentRecord(row) : null;
  }

  async findPaymentByProviderRef(providerRef: string): Promise<PaymentRecord | null> {
    const row = await this.db.payment.findUnique({ where: { providerRef } });
    return row ? toPaymentRecord(row) : null;
  }

  async createPayment(input: {
    userId: string;
    plan: PaidPlanId;
    billingPeriod: BillingPeriod;
    amount: number;
    currency: PaymentRecord['currency'];
    method: PaymentRecord['method'];
    expiresAt: Date;
  }): Promise<PaymentRecord> {
    const row = await this.db.payment.create({ data: input });
    return toPaymentRecord(row);
  }

  async updatePayment(
    paymentId: string,
    input: {
      status?: PaymentStatus;
      providerRef?: string | null;
      authority?: string | null;
      receiptText?: string | null;
      metadata?: unknown;
    },
  ): Promise<PaymentRecord | null> {
    const updated = await this.db.payment.updateMany({
      where: { id: paymentId },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.providerRef !== undefined ? { providerRef: input.providerRef } : {}),
        ...(input.authority !== undefined ? { authority: input.authority } : {}),
        ...(input.receiptText !== undefined ? { receiptText: input.receiptText } : {}),
        ...(input.metadata !== undefined
          ? { metadata: input.metadata as Prisma.InputJsonValue }
          : {}),
      },
    });
    if (updated.count === 0) return null;
    return this.findPaymentById(paymentId);
  }

  /**
   * The payment and subscription change happen in one transaction.
   *
   * `updateMany` on `status = pending` is the idempotency guard: two concurrent
   * successful-payment callbacks can both read the row, but only one can flip
   * it, so nobody gets two subscription periods for one charge.
   */
  async finalizePayment(
    paymentId: string,
    now: Date,
    options: { allowExpired?: boolean } = {},
  ): Promise<{ payment: PaymentRecord; subscription: SubscriptionRecord } | null> {
    return this.db.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment || payment.status !== 'pending') return null;

      // A gateway/Stars confirmation can legitimately arrive after our local
      // checkout timer; the user's money has already moved. Only local
      // simulation/manual approval is blocked by the timer.
      if (payment.expiresAt.getTime() <= now.getTime() && options.allowExpired !== true) {
        await tx.payment.updateMany({
          where: { id: paymentId, status: 'pending' },
          data: { status: 'expired' },
        });
        return null;
      }

      const claimed = await tx.payment.updateMany({
        where: { id: paymentId, status: 'pending' },
        data: { status: 'paid', paidAt: now },
      });
      if (claimed.count === 0) return null;

      const existing = await tx.subscription.findUnique({ where: { userId: payment.userId } });
      const base =
        existing &&
        existing.status === 'active' &&
        existing.plan === payment.plan &&
        existing.currentPeriodEnd.getTime() > now.getTime()
          ? existing.currentPeriodEnd
          : now;

      const subscription = await tx.subscription.upsert({
        where: { userId: payment.userId },
        create: {
          userId: payment.userId,
          plan: payment.plan,
          status: 'active',
          currentPeriodEnd: addPeriod(base, payment.billingPeriod as BillingPeriod),
        },
        update: {
          plan: payment.plan,
          status: 'active',
          currentPeriodEnd: addPeriod(base, payment.billingPeriod as BillingPeriod),
        },
      });

      const paid = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      return {
        payment: toPaymentRecord(paid),
        subscription: toSubscriptionRecord(subscription),
      };
    });
  }

  async listPendingManualPayments(limit: number): Promise<PaymentRecord[]> {
    const rows = await this.db.payment.findMany({
      where: { status: 'pending', method: { in: ['card', 'crypto'] } },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows.map(toPaymentRecord);
  }
}
