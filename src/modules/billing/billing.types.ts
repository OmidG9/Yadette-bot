import type { PlanOffer } from './plan.catalog.js';

export const PLAN_IDS = ['free', 'plus', 'family'] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type PaidPlanId = Exclude<PlanId, 'free'>;

export const BILLING_PERIODS = ['monthly', 'yearly'] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

export const PAYMENT_METHODS = ['sandbox', 'zarinpal', 'card', 'crypto', 'stars'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'canceled' | 'expired';

export interface SubscriptionRecord {
  id: string;
  userId: string;
  plan: PaidPlanId;
  status: 'active' | 'expired' | 'canceled';
  currentPeriodEnd: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  plan: PaidPlanId;
  billingPeriod: BillingPeriod;
  amount: number;
  currency: 'IRT' | 'XTR' | 'USDT';
  method: PaymentMethod;
  status: PaymentStatus;
  providerRef: string | null;
  authority: string | null;
  receiptText: string | null;
  metadata: unknown;
  expiresAt: Date;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FamilyMemberRecord {
  memberUserId: string;
  telegramId: string;
  firstName: string | null;
  username: string | null;
  createdAt: Date;
}

export interface BillingRepository {
  findSubscription(userId: string): Promise<SubscriptionRecord | null>;
  findMembership(memberUserId: string): Promise<{ ownerUserId: string; createdAt: Date } | null>;
  findFamilyMembers(ownerUserId: string): Promise<FamilyMemberRecord[]>;
  countFamilyMembers(ownerUserId: string): Promise<number>;
  createMembership(ownerUserId: string, memberUserId: string): Promise<void>;
  deleteMembership(memberUserId: string): Promise<boolean>;
  deleteFamilyMember(ownerUserId: string, memberUserId: string): Promise<boolean>;
  findUserByInviteCode(code: string): Promise<{ id: string } | null>;
  getInviteCode(userId: string): Promise<string | null>;
  setInviteCode(userId: string, code: string): Promise<void>;

  findPaymentById(paymentId: string): Promise<PaymentRecord | null>;
  findPaymentByAuthority(authority: string): Promise<PaymentRecord | null>;
  findPaymentByProviderRef(providerRef: string): Promise<PaymentRecord | null>;
  createPayment(input: {
    userId: string;
    plan: PaidPlanId;
    billingPeriod: BillingPeriod;
    amount: number;
    currency: PaymentRecord['currency'];
    method: PaymentMethod;
    expiresAt: Date;
  }): Promise<PaymentRecord>;
  updatePayment(
    paymentId: string,
    input: {
      status?: PaymentStatus;
      providerRef?: string | null;
      authority?: string | null;
      receiptText?: string | null;
      metadata?: unknown;
    },
  ): Promise<PaymentRecord | null>;
  /**
   * Atomically closes a pending payment and extends the subscription.
   * Returns `null` when the payment was already handled, expired or missing.
   */
  finalizePayment(
    paymentId: string,
    now: Date,
    options?: { allowExpired?: boolean },
  ): Promise<{ payment: PaymentRecord; subscription: SubscriptionRecord } | null>;
  listPendingManualPayments(limit: number): Promise<PaymentRecord[]>;
}

export interface PlanEntitlements {
  plan: PlanId;
  source: 'own' | 'family' | 'free';
  currentPeriodEnd: Date | null;
  /** `null` means unlimited. */
  personLimit: number | null;
  /** Whether the user may export a phone-calendar file. */
  calendarExport: boolean;
  family: {
    isOwner: boolean;
    ownerUserId: string | null;
    memberCount: number;
    maxMembers: number;
  } | null;
}

export interface PaymentCheckout {
  payment: PaymentRecord;
  offer: PlanOffer;
}
