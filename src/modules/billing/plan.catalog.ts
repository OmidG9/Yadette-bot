import { env } from '../../config/env.js';
import type { BillingPeriod, PaidPlanId } from './billing.types.js';

/** One purchasable plan and period, with every currency it can be sold in. */
export interface PlanOffer {
  plan: PaidPlanId;
  period: BillingPeriod;
  priceToman: number;
  priceStars: number;
  priceUsdtCents: number;
  durationDays: number;
}

export const FREE_PERSON_LIMIT = env.FREE_PERSON_LIMIT;
export const FAMILY_MAX_MEMBERS = env.FAMILY_MAX_MEMBERS;

export const PLAN_OFFERS: readonly PlanOffer[] = [
  {
    plan: 'plus',
    period: 'monthly',
    priceToman: env.PLUS_MONTHLY_PRICE,
    priceStars: env.PLUS_MONTHLY_STARS,
    priceUsdtCents: env.PLUS_MONTHLY_USDT_CENTS,
    durationDays: 30,
  },
  {
    plan: 'plus',
    period: 'yearly',
    priceToman: env.PLUS_YEARLY_PRICE,
    priceStars: env.PLUS_YEARLY_STARS,
    priceUsdtCents: env.PLUS_YEARLY_USDT_CENTS,
    durationDays: 365,
  },
  {
    plan: 'family',
    period: 'monthly',
    priceToman: env.FAMILY_MONTHLY_PRICE,
    priceStars: env.FAMILY_MONTHLY_STARS,
    priceUsdtCents: env.FAMILY_MONTHLY_USDT_CENTS,
    durationDays: 30,
  },
  {
    plan: 'family',
    period: 'yearly',
    priceToman: env.FAMILY_YEARLY_PRICE,
    priceStars: env.FAMILY_YEARLY_STARS,
    priceUsdtCents: env.FAMILY_YEARLY_USDT_CENTS,
    durationDays: 365,
  },
];

export function offerFor(plan: PaidPlanId, period: BillingPeriod): PlanOffer | null {
  return (
    PLAN_OFFERS.find((offer) => offer.plan === plan && offer.period === period) ?? null
  );
}

export function addPeriod(start: Date, period: BillingPeriod): Date {
  const days = period === 'yearly' ? 365 : 30;
  return new Date(start.getTime() + days * 86_400_000);
}

/** Amount/currency a method is charged in. */
export function priceFor(
  offer: PlanOffer,
  method: 'stars' | 'crypto' | 'card' | 'zarinpal' | 'sandbox',
): { amount: number; currency: 'IRT' | 'XTR' | 'USDT' } {
  if (method === 'stars') return { amount: offer.priceStars, currency: 'XTR' };
  if (method === 'crypto') return { amount: offer.priceUsdtCents, currency: 'USDT' };
  return { amount: offer.priceToman, currency: 'IRT' };
}

export function planLabel(plan: PaidPlanId): string {
  return plan === 'plus' ? 'Plus' : 'خانواده';
}
