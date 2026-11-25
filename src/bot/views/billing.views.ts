import { t, type Language } from '../../shared/i18n/index.js';
import { env } from '../../config/env.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { toPersianDigits } from '../../shared/utils/date.js';
import type {
  FamilyMemberRecord,
  PaymentRecord,
  PlanEntitlements,
} from '../../modules/billing/billing.types.js';
import type { PlanOffer } from '../../modules/billing/plan.catalog.js';

function priceToman(value: number): string {
  return `${toPersianDigits(value.toLocaleString('en-US'))} تومان`;
}

function priceStars(value: number): string {
  return `${toPersianDigits(value)} ستاره`;
}

function priceUsdt(cents: number): string {
  return `${toPersianDigits((cents / 100).toFixed(2))} USDT`;
}

function planName(plan: PlanEntitlements['plan']): string {
  if (plan === 'plus') return 'Plus';
  if (plan === 'family') return 'خانواده';
  return 'رایگان';
}

function periodName(period: 'monthly' | 'yearly', lang: Language): string {
  return period === 'yearly' ? t('plans.yearly', lang) : t('plans.monthly', lang);
}

function dateLabel(date: Date): string {
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

/** Plan comparison and current entitlement. */
export function plansText(
  entitlements: PlanEntitlements,
  offers: readonly PlanOffer[],
  lang: Language,
): string {
  const lines: string[] = [
    t('plans.title', lang),
    '',
    t('plans.current', lang, {
      plan: planName(entitlements.plan),
      limit: entitlements.personLimit === null ? '∞' : toPersianDigits(entitlements.personLimit),
    }),
  ];

  if (entitlements.currentPeriodEnd) {
    lines.push(t('plans.expires', lang, { date: dateLabel(entitlements.currentPeriodEnd) }));
  }

  lines.push(
    '',
    t('plans.freeTitle', lang),
    t('plans.freeFeatures', lang, {
      limit: toPersianDigits(entitlements.personLimit ?? 10),
    }),
    '',
    t('plans.plusTitle', lang),
    t('plans.plusFeatures', lang),
    '',
    t('plans.familyTitle', lang),
    t('plans.familyFeatures', lang, { seats: toPersianDigits(env.FAMILY_MAX_MEMBERS) }),
    '',
    t('plans.pricesTitle', lang),
  );

  for (const offer of offers) {
    const label = `${offer.plan === 'plus' ? 'Plus' : t('plans.familyShort', lang)} · ${periodName(offer.period, lang)}`;
    lines.push(
      `${label} — ${priceToman(offer.priceToman)} · ${priceStars(offer.priceStars)} · ${priceUsdt(offer.priceUsdtCents)}`,
    );
  }

  lines.push('', t('plans.chooseHint', lang));
  return lines.join('\n');
}

export function paymentMethodsText(offer: PlanOffer, lang: Language): string {
  return [
    t('payment.title', lang),
    '',
    t('payment.planLine', lang, {
      plan: offer.plan === 'plus' ? 'Plus' : t('plans.familyShort', lang),
      period: periodName(offer.period, lang),
      price: priceToman(offer.priceToman),
    }),
    t('payment.starsLine', lang, { stars: toPersianDigits(offer.priceStars) }),
    t('payment.usdtLine', lang, { usdt: priceUsdt(offer.priceUsdtCents) }),
    '',
    t('payment.chooseMethod', lang),
  ].join('\n');
}

export function paymentCreatedText(
  payment: PaymentRecord,
  offer: PlanOffer,
  lang: Language,
  sandboxMode = false,
): string {
  const lines: string[] = [
    t('payment.created', lang, {
      plan: offer.plan === 'plus' ? 'Plus' : t('plans.familyShort', lang),
      period: periodName(offer.period, lang),
    }),
    '',
  ];

  if (sandboxMode) {
    lines.push(t('payment.sandboxBody', lang));
  } else if (payment.method === 'sandbox') {
    lines.push(t('payment.sandboxBody', lang));
  } else if (payment.method === 'zarinpal') {
    lines.push(t('payment.zarinpalBody', lang));
  } else if (payment.method === 'stars') {
    lines.push(t('payment.starsBody', lang));
  } else if (payment.method === 'card') {
    lines.push(
      t('payment.cardBody', lang, {
        amount: priceToman(payment.amount),
        card: escapeHtml(env.CARD_NUMBER || '—'),
        holder: escapeHtml(env.CARD_HOLDER || '—'),
      }),
    );
  } else {
    lines.push(
      t('payment.cryptoBody', lang, {
        amount: priceUsdt(payment.amount),
        network: escapeHtml(env.CRYPTO_NETWORK || 'TRC20'),
        wallet: escapeHtml(env.CRYPTO_WALLET || '—'),
      }),
    );
  }

  lines.push('', t('payment.expires', lang, { date: dateLabel(payment.expiresAt) }));
  return lines.join('\n');
}

export function paymentSuccessText(plan: PlanEntitlements['plan'], end: Date, lang: Language): string {
  return [
    t('payment.success', lang, { plan: planName(plan) }),
    t('payment.successUntil', lang, { date: dateLabel(end) }),
    '',
    t('payment.successHint', lang),
  ].join('\n');
}

export function paymentFailedText(lang: Language): string {
  return [t('payment.failed', lang), '', t('payment.failedHint', lang)].join('\n');
}

export function familyText(
  entitlements: PlanEntitlements,
  members: readonly FamilyMemberRecord[],
  lang: Language,
): string {
  if (!entitlements.family) {
    return [t('family.notActive', lang), '', t('plans.upgradeHint', lang)].join('\n');
  }

  const lines: string[] = [
    t('family.title', lang),
    '',
    t('family.status', lang, {
      role: entitlements.family.isOwner ? t('family.owner', lang) : t('family.member', lang),
      seats: toPersianDigits(entitlements.family.memberCount + 1),
      max: toPersianDigits(entitlements.family.maxMembers),
    }),
  ];

  if (entitlements.family.isOwner) {
    if (members.length === 0) {
      lines.push('', t('family.empty', lang));
    } else {
      lines.push('', t('family.members', lang));
      for (const member of members) {
        const name = member.firstName ?? member.username ?? member.telegramId;
        lines.push(`• ${escapeHtml(truncate(name, 40))}`);
      }
    }
    lines.push('', t('family.inviteHint', lang));
  } else {
    lines.push('', t('family.memberHint', lang));
  }

  return lines.join('\n');
}

export function paymentAdminText(payment: PaymentRecord, lang: Language): string {
  return [
    t('payment.adminTitle', lang),
    '',
    t('payment.adminLine', lang, {
      plan: payment.plan === 'plus' ? 'Plus' : t('plans.familyShort', lang),
      period: periodName(payment.billingPeriod, lang),
      amount:
        payment.currency === 'IRT'
          ? priceToman(payment.amount)
          : payment.currency === 'USDT'
            ? priceUsdt(payment.amount)
            : priceStars(payment.amount),
    }),
    `🆔 ${payment.id}`,
    payment.receiptText ? `📝 ${escapeHtml(payment.receiptText)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function calendarDeniedText(lang: Language): string {
  return [t('calendar.premiumOnly', lang), '', t('plans.upgradeHint', lang)].join('\n');
}
