import { InlineKeyboard, InputFile } from 'grammy';
import { env } from '../../config/env.js';
import { featureFlags } from '../../config/feature-flags.js';
import { t } from '../../shared/i18n/index.js';
import { logger } from '../../shared/logger/index.js';
import { toError } from '../../shared/errors/index.js';
import { escapeHtml } from '../../shared/utils/text.js';
import { isAdminTelegramId } from '../../shared/utils/admin.js';
import { ackCallback, editOrSend, sendText } from '../helpers.js';
import {
  familyKeyboard,
  manualPayKeyboard,
  paymentMethodsKeyboard,
  plansKeyboard,
  sandboxPayKeyboard,
} from '../keyboards/billing.js';
import {
  navCallback,
  paymentApproveCallback,
  paymentRejectCallback,
} from './data.js';
import { settingsKeyboard } from '../keyboards/settings.js';
import {
  calendarDeniedText,
  familyText,
  paymentAdminText,
  paymentCreatedText,
  paymentFailedText,
  paymentMethodsText,
  paymentSuccessText,
  plansText,
} from '../views/billing.views.js';
import { PLAN_OFFERS, offerFor } from '../../modules/billing/plan.catalog.js';
import { startReceipt } from '../conversations/payment-receipt.js';
import type { FlowStore } from '../conversations/flow.store.js';
import type { Services } from '../../container.js';
import type { AppContext } from '../context.js';
import type { CallbackData } from './data.js';
import type { BillingPeriod, PaidPlanId } from '../../modules/billing/billing.types.js';

export interface BillingDeps {
  services: Services;
  flowStore: FlowStore;
}

export { isAdminTelegramId } from '../../shared/utils/admin.js';

/** The plan picker. */
export async function showPlans(ctx: AppContext, services: Services): Promise<void> {
  const entitlements = await services.plans.getEntitlements(ctx.state.user.id);
  await editOrSend(
    ctx,
    plansText(entitlements, PLAN_OFFERS, ctx.state.lang),
    plansKeyboard(entitlements, PLAN_OFFERS, ctx.state.lang),
  );
}

/** The payment-method picker for one plan/period. */
export async function showPaymentMethods(
  ctx: AppContext,
  plan: PaidPlanId,
  period: BillingPeriod,
  services: Services,
): Promise<void> {
  const offer = offerFor(plan, period);
  if (!offer) {
    await editOrSend(ctx, t('errors.invalidInput', ctx.state.lang));
    return;
  }

  const methods = services.payments.availableMethods();
  await editOrSend(
    ctx,
    paymentMethodsText(offer, ctx.state.lang),
    paymentMethodsKeyboard(plan, period, methods, ctx.state.lang),
  );
}

/** Creates a checkout and renders the method-specific next step. */
export async function createCheckout(
  ctx: AppContext,
  data: CallbackData,
  services: Services,
): Promise<void> {
  const plan = data.plan;
  const period = data.period;
  const method = data.method;
  const lang = ctx.state.lang;

  if (!plan || !period || !method) {
    await editOrSend(ctx, t('errors.invalidInput', lang));
    return;
  }

  const { payment, offer } = await services.payments.createPayment({
    userId: ctx.state.user.id,
    plan,
    period,
    method,
  });

  if (services.payments.isSandbox()) {
    await editOrSend(
      ctx,
      paymentCreatedText(payment, offer, lang, true),
      sandboxPayKeyboard(payment.id, lang),
    );
    return;
  }

  if (method === 'stars') {
    try {
      const link = await ctx.api.createInvoiceLink(
        `Yadette ${plan} ${period}`,
        t('payment.starsBody', lang),
        payment.id,
        '',
        'XTR',
        [{ label: `${plan} ${period}`, amount: offer.priceStars }],
      );
      await editOrSend(
        ctx,
        paymentCreatedText(payment, offer, lang),
        new InlineKeyboard()
          .url(t('payment.method.stars', lang), link)
          .row()
          .text(t('common.cancel', lang), navCallback('settings')),
      );
    } catch (error) {
      logger.error(
        { event: 'payment.stars.invoice.failed', paymentId: payment.id, err: toError(error) },
        'could not create Telegram Stars invoice',
      );
      await editOrSend(ctx, paymentFailedText(lang));
    }
    return;
  }

  if (method === 'zarinpal') {
    try {
      const checkout = await services.payments.startZarinpal(payment);
      await editOrSend(
        ctx,
        paymentCreatedText(payment, offer, lang),
        new InlineKeyboard()
          .url(t('payment.method.zarinpal', lang), checkout.url)
          .row()
          .text(t('common.cancel', lang), navCallback('settings')),
      );
    } catch (error) {
      logger.error(
        { event: 'payment.zarinpal.start.failed', paymentId: payment.id, err: toError(error) },
        'could not start bank gateway',
      );
      await editOrSend(ctx, paymentFailedText(lang));
    }
    return;
  }

  await editOrSend(
    ctx,
    paymentCreatedText(payment, offer, lang),
    manualPayKeyboard(payment.id, false, lang),
  );

  if (env.ADMIN_TELEGRAM_IDS.length > 0) {
    const adminText = paymentAdminText(payment, lang);
    for (const adminId of env.ADMIN_TELEGRAM_IDS) {
      await ctx.api
        .sendMessage(adminId, adminText, {
          parse_mode: 'HTML',
          reply_markup: new InlineKeyboard()
            .text(t('payment.approve', lang), paymentApproveCallback(payment.id))
            .text(t('payment.reject', lang), paymentRejectCallback(payment.id)),
        })
        .catch((error: unknown) => {
          logger.warn(
            { event: 'payment.admin.notify.failed', adminId, err: toError(error) },
            'could not notify payment admin',
          );
        });
    }
  }
}

/** Sandbox "pay" button. */
export async function completeSandboxPayment(
  ctx: AppContext,
  paymentId: string,
  services: Services,
): Promise<void> {
  const payment = await services.payments.findPayment(paymentId);
  if (!payment || payment.userId !== ctx.state.user.id) {
    await editOrSend(ctx, t('payment.notPending', ctx.state.lang));
    return;
  }

  const result = await services.payments.completeSandbox(paymentId);
  if (!result) {
    await editOrSend(ctx, t('payment.notPending', ctx.state.lang));
    return;
  }

  void services.analytics.track(ctx.state.user.id, 'payment_succeeded', {
    plan: result.subscription.plan,
  });
  const entitlements = await services.plans.getEntitlements(ctx.state.user.id);
  await editOrSend(
    ctx,
    paymentSuccessText(result.subscription.plan, result.subscription.currentPeriodEnd, ctx.state.lang),
    plansKeyboard(entitlements, PLAN_OFFERS, ctx.state.lang),
  );
}

/** `📅 تقویم گوشی` / `calendar:export`. */
export async function exportCalendar(ctx: AppContext, services: Services): Promise<void> {
  const lang = ctx.state.lang;

  // A stale button must not hand out a link the feed server is not running for.
  if (!featureFlags.isEnabled('calendar')) {
    await editOrSend(ctx, t('errors.invalidInput', lang));
    return;
  }

  const allowed = await services.plans.canExportCalendar(ctx.state.user.id);

  if (!allowed) {
    void services.analytics.track(ctx.state.user.id, 'paywall_seen', { reason: 'calendar' });
    await editOrSend(ctx, calendarDeniedText(lang), plansKeyboard(
      await services.plans.getEntitlements(ctx.state.user.id),
      PLAN_OFFERS,
      lang,
    ));
    return;
  }

  const exported = await services.calendar.exportForUser(ctx.state.user.id);
  if (!exported || exported.people === 0) {
    await editOrSend(ctx, t('calendar.emptyExport', lang));
    return;
  }

  // With a public hostname the user gets the same calendar as a plain https
  // link: Safari hands it to the phone Calendar, which the Telegram document
  // preview on iOS does not. Without one, the file is still the fallback.
  const links = services.calendarFeed.linksFor(ctx.state.user.id);
  if (links) {
    await editOrSend(
      ctx,
      t('calendar.linkReady', lang),
      new InlineKeyboard()
        .url(t('calendar.addToPhone', lang), links.importUrl)
        .row()
        .url(t('calendar.subscribeAction', lang), links.pageUrl),
    );
    return;
  }

  const file = new InputFile(Buffer.from(exported.content, 'utf8'), exported.filename);
  await ctx.api.sendDocument(ctx.chat?.id ?? ctx.state.user.telegramId, file, {
    caption: t('calendar.exported', lang),
    parse_mode: 'HTML',
  });
}

/** Family screen. */
export async function showFamily(ctx: AppContext, services: Services): Promise<void> {
  const entitlements = await services.plans.getEntitlements(ctx.state.user.id);
  const family = await services.plans.listFamily(ctx.state.user.id);
  await editOrSend(
    ctx,
    familyText(entitlements, family.members, ctx.state.lang),
    familyKeyboard(entitlements, family.members, ctx.state.lang),
  );
}

/** All billing callbacks. */
export async function handleBillingCallback(
  ctx: AppContext,
  data: CallbackData,
  deps: BillingDeps,
): Promise<boolean> {
  const { services, flowStore } = deps;
  const lang = ctx.state.lang;

  if (!featureFlags.isEnabled('payments')) return false;

  if (data.kind === 'plan:view') {
    await ackCallback(ctx);
    await showPlans(ctx, services);
    return true;
  }

  if (data.kind === 'plan:buy') {
    await ackCallback(ctx);
    if (!data.plan || !data.period) return false;
    void services.analytics.track(ctx.state.user.id, 'upgrade_clicked', { plan: data.plan });
    await showPaymentMethods(ctx, data.plan, data.period, services);
    return true;
  }

  if (data.kind === 'pay:create') {
    await ackCallback(ctx);
    await createCheckout(ctx, data, services);
    return true;
  }

  if (data.kind === 'pay:sandbox') {
    await ackCallback(ctx);
    if (!data.paymentId) return false;
    await completeSandboxPayment(ctx, data.paymentId, services);
    return true;
  }

  if (data.kind === 'pay:receipt') {
    await ackCallback(ctx);
    if (!data.paymentId) return false;
    const payment = await services.payments.findPayment(data.paymentId);
    if (!payment || payment.userId !== ctx.state.user.id) {
      await editOrSend(ctx, t('payment.notPending', lang));
      return true;
    }
    await startReceipt(ctx, flowStore, data.paymentId);
    return true;
  }

  if (data.kind === 'pay:approve' || data.kind === 'pay:reject') {
    await ackCallback(ctx);
    if (!isAdminTelegramId(ctx.from?.id)) {
      await editOrSend(ctx, t('payment.adminOnly', lang));
      return true;
    }
    if (!data.paymentId) return false;
    const payment = await services.payments.findPayment(data.paymentId);
    if (!payment) {
      await editOrSend(ctx, t('payment.notPending', lang));
      return true;
    }

    if (data.kind === 'pay:approve') {
      const result = await services.payments.approveManual(payment.id);
      if (!result) {
        await editOrSend(ctx, t('payment.notPending', lang));
        return true;
      }
      const user = await services.users.findById(payment.userId);
      if (user) {
        await ctx.api
          .sendMessage(
            user.telegramId,
            paymentSuccessText(
              result.subscription.plan,
              result.subscription.currentPeriodEnd,
              lang,
            ),
            { parse_mode: 'HTML' },
          )
          .catch(() => undefined);
      }
      await editOrSend(
        ctx,
        `${t('payment.approve', lang)} · ${payment.id}`,
      );
    } else {
      await services.payments.rejectManual(payment.id, 'rejected by admin');
      const user = await services.users.findById(payment.userId);
      if (user) {
        await ctx.api
          .sendMessage(user.telegramId, paymentFailedText(lang), { parse_mode: 'HTML' })
          .catch(() => undefined);
      }
      await editOrSend(ctx, `${t('payment.reject', lang)} · ${payment.id}`);
    }
    return true;
  }

  if (data.kind === 'family:invite') {
    await ackCallback(ctx);
    const invite = await services.plans.createInvite(ctx.state.user.id, ctx.me.username);
    if (!invite) {
      await editOrSend(ctx, t('family.notActive', lang));
      return true;
    }
    await editOrSend(
      ctx,
      t('family.link', lang, { link: escapeHtml(invite.link) }),
      familyKeyboard(
        await services.plans.getEntitlements(ctx.state.user.id),
        (await services.plans.listFamily(ctx.state.user.id)).members,
        lang,
      ),
    );
    return true;
  }

  if (data.kind === 'family:leave') {
    await ackCallback(ctx);
    const left = await services.plans.leaveFamily(ctx.state.user.id);
    await editOrSend(
      ctx,
      left ? t('family.left', lang) : t('family.ownerCannotLeave', lang),
      settingsKeyboard(
        await services.settings.get(ctx.state.user.id),
        lang,
        await services.plans.getEntitlements(ctx.state.user.id),
        false,
        services.ai.available,
      ),
    );
    return true;
  }

  if (data.kind === 'family:remove') {
    await ackCallback(ctx);
    if (!data.memberId) return false;
    const removed = await services.plans.removeFamilyMember(ctx.state.user.id, data.memberId);
    await showFamily(ctx, services);
    if (removed) {
      await sendText(ctx, t('family.removed', lang));
    }
    return true;
  }

  if (data.kind === 'calendar:export') {
    await ackCallback(ctx);
    await exportCalendar(ctx, services);
    return true;
  }

  return false;
}
