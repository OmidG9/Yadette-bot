import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { truncate } from '../../shared/utils/text.js';
import {
  calendarExportCallback,
  familyInviteCallback,
  familyLeaveCallback,
  familyRemoveCallback,
  navCallback,
  paymentApproveCallback,
  paymentCreateCallback,
  paymentReceiptCallback,
  paymentRejectCallback,
  paymentSandboxCallback,
  planBuyCallback,
  planViewCallback,
  type BuyablePeriod,
  type PayMethod,
} from '../callbacks/data.js';
import type {
  FamilyMemberRecord,
  PlanEntitlements,
} from '../../modules/billing/billing.types.js';
import type { PlanOffer } from '../../modules/billing/plan.catalog.js';

function toman(value: number): string {
  return `${value.toLocaleString('en-US')} تومان`;
}

/** The three-plan picker. */
export function plansKeyboard(
  entitlements: PlanEntitlements,
  offers: readonly PlanOffer[],
  lang: Language = 'fa',
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const offer of offers) {
    const suffix = offer.period === 'yearly' ? t('plans.yearly', lang) : t('plans.monthly', lang);
    const current = entitlements.plan === offer.plan ? '✅ ' : '';
    keyboard
      .text(
        `${current}${offer.plan === 'plus' ? '💎 Plus' : '👨‍👩‍👧 Family'} · ${suffix} · ${toman(offer.priceToman)}`,
        planBuyCallback(offer.plan, offer.period),
      )
      .row();
  }

  return keyboard.text(t('buttons.back', lang), navCallback('settings'));
}

/** Payment-method picker after a plan/period was chosen. */
export function paymentMethodsKeyboard(
  plan: 'plus' | 'family',
  period: BuyablePeriod,
  methods: readonly PayMethod[],
  lang: Language = 'fa',
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const labels: Record<PayMethod, string> = {
    zarinpal: t('payment.method.zarinpal', lang),
    stars: t('payment.method.stars', lang),
    card: t('payment.method.card', lang),
    crypto: t('payment.method.crypto', lang),
    sandbox: t('payment.method.sandbox', lang),
  };

  for (const method of methods) {
    keyboard.text(labels[method], paymentCreateCallback(plan, period, method)).row();
  }

  return keyboard.text(t('buttons.back', lang), planViewCallback());
}

/** Sandbox checkout: this button is the test gateway's "pay" action. */
export function sandboxPayKeyboard(paymentId: string, lang: Language = 'fa'): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('payment.sandboxPay', lang), paymentSandboxCallback(paymentId))
    .row()
    .text(t('common.cancel', lang), navCallback('settings'));
}

/** Manual methods need the user to submit a receipt/tx hash. */
export function manualPayKeyboard(
  paymentId: string,
  sandboxMode: boolean,
  lang: Language = 'fa',
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  if (sandboxMode) {
    keyboard.text(t('payment.sandboxPay', lang), paymentSandboxCallback(paymentId)).row();
  } else {
    keyboard.text(t('payment.submitReceipt', lang), paymentReceiptCallback(paymentId)).row();
  }

  return keyboard
    .text(t('payment.status', lang), planViewCallback())
    .row()
    .text(t('common.cancel', lang), navCallback('settings'));
}

/** Admin approve/reject buttons on a manual payment notification. */
export function adminPaymentKeyboard(paymentId: string, lang: Language = 'fa'): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('payment.approve', lang), paymentApproveCallback(paymentId))
    .text(t('payment.reject', lang), paymentRejectCallback(paymentId));
}

/** Family management: invite, list/remove members, or leave. */
export function familyKeyboard(
  entitlements: PlanEntitlements,
  members: readonly FamilyMemberRecord[],
  lang: Language = 'fa',
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  if (entitlements.family?.isOwner) {
    keyboard.text(t('family.invite', lang), familyInviteCallback()).row();
    for (const member of members) {
      const name = member.firstName ?? member.username ?? member.telegramId;
      keyboard
        .text(
          t('family.removeNamed', lang, { name: truncate(name, 24) }),
          familyRemoveCallback(member.memberUserId),
        )
        .row();
    }
  } else if (entitlements.family) {
    keyboard.text(t('family.leave', lang), familyLeaveCallback()).row();
  } else {
    keyboard.text(t('plans.upgrade', lang), planViewCallback()).row();
  }

  return keyboard
    .text(t('calendar.export', lang), calendarExportCallback())
    .row()
    .text(t('buttons.back', lang), navCallback('settings'));
}
