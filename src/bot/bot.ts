import { Bot, GrammyError, HttpError, InlineKeyboard } from 'grammy';
import { env } from '../config/env.js';
import type { ApiClientOptions } from 'grammy';
import { t } from '../shared/i18n/index.js';
import { featureFlags } from '../config/feature-flags.js';
import { logger } from '../shared/logger/index.js';
import { toError } from '../shared/errors/index.js';
import { AppContext } from './context.js';
import { errorHandler } from './middleware/error.js';
import { hydrateUser } from './middleware/hydrate-user.js';
import { createFlowMiddleware, type FlowDefinition } from './conversations/flow.js';
import type { FlowStore } from './conversations/flow.store.js';
import { createAddPersonFlow, startAddPerson } from './conversations/add-person.js';
import { createEditPersonFlow } from './conversations/edit-person.js';
import { createAddInterestFlow } from './conversations/add-interest.js';
import { createSearchFlow } from './conversations/search.js';
import { createPaymentReceiptFlow } from './conversations/payment-receipt.js';
import { createGiftFlow } from './conversations/gift.js';
import {
  createChecklistAddFlow,
  createChecklistRemoveFlow,
  createDatesAddFlow,
  createDatesRemoveFlow,
} from './conversations/planner.flows.js';
import { createGroupMiddleware, registerGroupUpdates } from './conversations/group.js';
import { handleStart } from './commands/start.js';
import { handleCancel } from './commands/cancel.js';
import { mainMenuLabels, mainMenuKeyboard } from './keyboards/main.js';
import { adminStatsKeyboard, settingsKeyboard } from './keyboards/settings.js';
import { parseCallbackData } from './callbacks/data.js';
import {
  handleNavCallback,
  handleSettingsCallback,
  showCalendar,
  showUpcomingList,
} from './callbacks/nav.callbacks.js';
import { handlePersonCallback } from './callbacks/person.callbacks.js';
import { handleFlowCallback, handleInterestDelete } from './callbacks/flow.callbacks.js';
import { handleReminderToggle } from './callbacks/reminder.callbacks.js';
import { handleSnoozeCallback } from './callbacks/snooze.callbacks.js';
import { handleGiftCallback } from './callbacks/gift.callbacks.js';
import { handleAICallback } from './callbacks/ai.callbacks.js';
import { handleChecklistCallback, handleDatesCallback } from './callbacks/planner.callbacks.js';
import {
  handleBillingCallback,
  isAdminTelegramId,
  showPlans,
} from './callbacks/billing.callbacks.js';
import { adminPaymentKeyboard, plansKeyboard } from './keyboards/billing.js';
import { paymentAdminText, paymentSuccessText } from './views/billing.views.js';
import { PLAN_OFFERS } from '../modules/billing/plan.catalog.js';
import { settingsText } from './views/settings.views.js';
import { helpText, aboutText } from './views/menu.views.js';
import { analyticsText } from './views/analytics.views.js';
import { healthText } from '../modules/health/health.service.js';
import { ackCallback, editOrSend, sendText } from './helpers.js';
import type { Services } from '../container.js';

export interface CreateBotDeps {
  token: string;
  services: Services;
  flowStore: FlowStore;
  /** Passed to grammY; tests use it to answer Telegram calls without a network. */
  client?: ApiClientOptions;
}

/**
 * Telegram layer: it only orchestrates. All business logic lives in the
 * services under `src/modules`, and all persistence in the repositories.
 */
export function createBot({ token, services, flowStore, client }: CreateBotDeps): Bot<AppContext> {
  // `ContextConstructor` is required: grammY never creates `ctx.state` itself.
  const bot = new Bot<AppContext>(token, { ContextConstructor: AppContext, client });

  const flows: FlowDefinition[] = [
    createAddPersonFlow(flowStore),
    createEditPersonFlow(services, flowStore),
    createAddInterestFlow(services, flowStore),
    createSearchFlow(flowStore, services),
    createPaymentReceiptFlow(services, flowStore),
    createGiftFlow(services, flowStore),
    createChecklistAddFlow(services, flowStore),
    createChecklistRemoveFlow(services, flowStore),
    createDatesAddFlow(services, flowStore),
    createDatesRemoveFlow(services, flowStore),
  ];

  bot.use(errorHandler());
  // Group updates have no private user; they are intercepted before hydration
  // so the private flow middleware can never read a group message as an answer.
  registerGroupUpdates(bot, services);
  bot.use(createGroupMiddleware(services));
  bot.use(hydrateUser(services));
  bot.use(createFlowMiddleware(flowStore, flows));

  registerCommands(bot, services, flowStore);
  registerMenuButtons(bot, services, flowStore);
  registerCallbackHandler(bot, services, flowStore);
  registerPaymentHandlers(bot, services);
  registerFallbacks(bot);
  registerCatch(bot);

  return bot;
}

function registerCommands(bot: Bot<AppContext>, services: Services, flowStore: FlowStore): void {
  // Every command is an escape hatch, not an answer to the open question.
  // `/start` in the middle of add-person used to leave the flow armed, so the
  // next typed message was still eaten as an answer.
  const leaveFlow = async (ctx: AppContext): Promise<void> => {
    await flowStore.clear(ctx.state.user.id);
  };

  bot.command('start', async (ctx) => {
    await leaveFlow(ctx);
    await handleStart(ctx, { services, flowStore });
  });

  // A one-tap entry point that also works when the client hides the menu button.
  bot.command('app', async (ctx) => {
    if (!env.WEBAPP_BASE_URL) {
      await sendText(ctx, t('errors.invalidInput', ctx.state.lang));
      return;
    }
    await leaveFlow(ctx);
    await sendText(
      ctx,
      t('menu.app', ctx.state.lang),
      new InlineKeyboard().webApp(t('menu.app', ctx.state.lang), env.WEBAPP_BASE_URL),
    );
  });

  // Group features have no meaning in a private chat. Without these explicit
  // handlers the text fell through to the generic help reply, which made it look
  // as if `/pool` did not exist at all.
  bot.command('group', async (ctx) => {
    if (ctx.chat?.type !== 'private') return;
    await leaveFlow(ctx);
    await sendText(ctx, t('group.groupOnly', ctx.state.lang));
  });

  bot.command('pool', async (ctx) => {
    if (ctx.chat?.type !== 'private') return;
    await leaveFlow(ctx);
    await sendText(ctx, t('pool.groupOnly', ctx.state.lang));
  });

  bot.command('help', async (ctx) => {
    await leaveFlow(ctx);
    await sendText(ctx, helpText(ctx.state.lang), mainMenuKeyboard(ctx.state.lang));
  });

  bot.command('about', async (ctx) => {
    await leaveFlow(ctx);
    await sendText(ctx, aboutText(ctx.state.lang), mainMenuKeyboard(ctx.state.lang));
  });

  // Registered here, before the `message:text` fallback: a command added from
  // main.ts would be registered after that catch-all and therefore never run.
  if (featureFlags.isEnabled('healthCheck')) {
    bot.command('health', async (ctx) => {
      if (ctx.chat?.type !== 'private') return;
      await flowStore.clear(ctx.state.user.id);
      const report = await services.health.check();
      logger.info(
        { event: 'health.checked', state: report.state, userId: ctx.from?.id },
        'health check requested',
      );
      await sendText(ctx, healthText(report, ctx.state.lang ?? 'fa'));
    });
  }

  bot.command('plans', async (ctx) => {
    if (!featureFlags.isEnabled('payments')) {
      await sendText(ctx, t('errors.invalidInput', ctx.state.lang));
      return;
    }
    await leaveFlow(ctx);
    await showPlans(ctx, services);
  });

  // Self-check for an operator: shows the numeric Telegram id and whether the
  // running process actually loaded it from ADMIN_TELEGRAM_IDS.
  bot.command('admin', async (ctx) => {
    const id = ctx.from?.id;
    const isAdmin = isAdminTelegramId(id);
    await sendText(
      ctx,
      t(isAdmin ? 'analytics.adminYes' : 'analytics.adminNo', ctx.state.lang, {
        id: String(id ?? ''),
      }),
    );
  });

  // Admin report. The command is advertised only in the admin's scoped menu,
  // but typing it as a non-admin still explains the numeric id.
  bot.command('stats', async (ctx) => {
    if (!isAdminTelegramId(ctx.from?.id)) {
      await sendText(
        ctx,
        t('analytics.notAdmin', ctx.state.lang, { id: String(ctx.from?.id ?? '') }),
      );
      return;
    }
    await leaveFlow(ctx);
    const report = await services.analytics.report();
    await sendText(ctx, analyticsText(report, ctx.state.lang), adminStatsKeyboard(ctx.state.lang));
  });

  // Visible only to admins; a non-admin gets a polite refusal, not the queue.
  bot.command('payments', async (ctx) => {
    if (!isAdminTelegramId(ctx.from?.id)) {
      await sendText(
        ctx,
        t('analytics.notAdmin', ctx.state.lang, { id: String(ctx.from?.id ?? '') }),
      );
      return;
    }

    await flowStore.clear(ctx.state.user.id);
    const pending = await services.payments.listPendingManual(20);
    if (pending.length === 0) {
      await sendText(ctx, t('payment.noPending', ctx.state.lang));
      return;
    }

    for (const payment of pending) {
      await sendText(
        ctx,
        paymentAdminText(payment, ctx.state.lang),
        adminPaymentKeyboard(payment.id, ctx.state.lang),
      );
    }
  });
}

function registerMenuButtons(bot: Bot<AppContext>, services: Services, flowStore: FlowStore): void {
  bot.hears(mainMenuLabels(), async (ctx) => {
    const lang = ctx.state.lang;
    // grammY sets `ctx.match` to the whole matched string for string triggers,
    // and to a RegExp match array for regex triggers.
    const pressed = typeof ctx.match === 'string' ? ctx.match : (ctx.match[0] ?? '');

    if (pressed === t('menu.addPerson', lang)) {
      await startAddPerson(ctx, flowStore, services);
      return;
    }

    if (pressed === t('menu.upcoming', lang)) {
      await showUpcomingList(ctx, services);
      return;
    }

    if (pressed === t('menu.settings', lang)) {
      const settings = await services.settings.get(ctx.state.user.id);
      await sendText(
        ctx,
        settingsText(settings, lang, undefined, undefined, services.ai.available),
        settingsKeyboard(settings, lang, undefined, false, services.ai.available),
      );
      return;
    }

    if (pressed === t('menu.home', lang)) {
      await sendText(ctx, t('menu.title', lang), mainMenuKeyboard(lang));
      return;
    }

    await sendText(ctx, helpText(lang), mainMenuKeyboard(lang));
  });

  // `/cancel` must work even when no flow is active.
  bot.command('cancel', async (ctx) => {
    await flowStore.clear(ctx.state.user.id);
    await handleCancel(ctx);
  });
}

function registerCallbackHandler(
  bot: Bot<AppContext>,
  services: Services,
  flowStore: FlowStore,
): void {
  bot.on('callback_query', async (ctx) => {
    const data = parseCallbackData(ctx.callbackQuery.data);

    if (!data) {
      await ackCallback(ctx);
      logger.warn(
        { event: 'bot.callback.invalid', userId: ctx.state.user.id, raw: ctx.callbackQuery.data },
        'rejected invalid callback data',
      );
      return;
    }

    const handled = await dispatchCallback(ctx, data, services, flowStore);

    if (!handled) {
      await ackCallback(ctx);
      await editOrSend(ctx, t('errors.invalidInput', ctx.state.lang));
    }
  });
}

/** Callback kinds that are answers *inside* the open conversation. */
function keepsConversation(kind: string): boolean {
  return (
    kind.startsWith('bd:') ||
    kind.startsWith('qp:') ||
    kind === 'reminder:pending' ||
    kind === 'reminder:defaults' ||
    kind.startsWith('flow:person:')
  );
}

async function dispatchCallback(
  ctx: AppContext,
  data: NonNullable<ReturnType<typeof parseCallbackData>>,
  services: Services,
  flowStore: FlowStore,
): Promise<boolean> {
  // Any button that is not an answer inside the current flow leaves it. This
  // used to be handled per handler, which meant one forgotten branch let an old
  // button swallow the user's next message as a flow answer.
  if (!keepsConversation(data.kind)) {
    await flowStore.clear(ctx.state.user.id);
  }

  const deps = { services, flowStore, health: services.health };

  if (data.kind.startsWith('nav:')) {
    return handleNavCallback(ctx, data.kind.slice(4), deps);
  }

  if (data.kind.startsWith('gift:')) {
    return handleGiftCallback(ctx, data, { services, store: flowStore });
  }

  if (data.kind.startsWith('ai:')) {
    return handleAICallback(ctx, data, { services, flowStore });
  }

  if (data.kind.startsWith('ck:')) {
    return handleChecklistCallback(ctx, data, { services, flowStore });
  }

  if (data.kind.startsWith('dt:')) {
    return handleDatesCallback(ctx, data, { services, flowStore });
  }

  if (
    data.kind.startsWith('plan:') ||
    data.kind.startsWith('pay:') ||
    data.kind.startsWith('family:') ||
    data.kind === 'calendar:export'
  ) {
    return handleBillingCallback(ctx, data, { services, flowStore });
  }

  // `person:edit` and `person:edit:<field>` must be matched before the
  // `person:` prefix below, which would otherwise swallow them.
  if (data.kind === 'person:edit' || data.kind.startsWith('person:edit:')) {
    return handleFlowCallback(ctx, data, { services, store: flowStore });
  }

  if (data.kind.startsWith('person:')) {
    return handlePersonCallback(ctx, data, {
      services,
      flowStore,
      showUpcomingList: (context) => showUpcomingList(context, services),
    });
  }

  if (data.kind === 'interest:del') {
    return handleInterestDelete(ctx, data, services);
  }

  if (data.kind === 'reminder:toggle') {
    return handleReminderToggle(ctx, data, services);
  }

  // §3.2 — month paging. An absolute year/month, so it survives «قبلی»/«بعدی».
  if (data.kind === 'cal:month') {
    await ackCallback(ctx);
    await showCalendar(ctx, services, { year: data.year as number, month: data.month as number });
    return true;
  }

  if (data.kind.startsWith('snooze:')) {
    return handleSnoozeCallback(ctx, data, services);
  }

  if (data.kind.startsWith('settings:')) {
    return handleSettingsCallback(ctx, data, { services, flowStore });
  }

  return handleFlowCallback(ctx, data, { services, store: flowStore });
}

/**
 * Telegram Stars is a two-event payment flow: approve the pre-checkout, then
 * activate only after `successful_payment`. The invoice payload is our own
 * payment id, never a Telegram-controlled value.
 */
function registerPaymentHandlers(bot: Bot<AppContext>, services: Services): void {
  bot.on('pre_checkout_query', async (ctx) => {
    const payment = await services.payments.findPayment(ctx.preCheckoutQuery.invoice_payload);
    if (!payment || payment.status !== 'pending' || payment.method !== 'stars') {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: t('payment.notPending', ctx.state.lang),
      });
      return;
    }
    await ctx.answerPreCheckoutQuery(true);
  });

  bot.on('message:successful_payment', async (ctx) => {
    const successful = ctx.message.successful_payment;
    const result = await services.payments.completeStars(
      successful.invoice_payload,
      successful.telegram_payment_charge_id,
    );

    if (!result) {
      await sendText(ctx, t('payment.alreadyPaid', ctx.state.lang));
      return;
    }

    const entitlements = await services.plans.getEntitlements(ctx.state.user.id);
    await sendText(
      ctx,
      paymentSuccessText(
        result.subscription.plan,
        result.subscription.currentPeriodEnd,
        ctx.state.lang,
      ),
      plansKeyboard(entitlements, PLAN_OFFERS, ctx.state.lang),
    );
  });
}

/** Anything not understood ends up here, with the main menu restored. */
function registerFallbacks(bot: Bot<AppContext>): void {
  bot.on('message:text', async (ctx) => {
    await sendText(ctx, helpText(ctx.state.lang), mainMenuKeyboard(ctx.state.lang));
  });
}

/** Last line of defence: a crash must never take the process down (§23). */
function registerCatch(bot: Bot<AppContext>): void {
  bot.catch(async (err) => {
    const error = err.error;
    const ctx = err.ctx;

    if (error instanceof GrammyError || error instanceof HttpError) {
      logger.error(
        {
          event: 'bot.telegram.error',
          userId: ctx.state?.user?.id,
          errorCode: telegramErrorCode(error),
          description: telegramErrorDescription(error),
        },
        'telegram api error',
      );
      // Nothing can be delivered right now, but the button still has to stop
      // spinning once Telegram is reachable again. Failure is ignored: a
      // Telegram outage must not turn into a second, unhandled rejection.
      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery().catch(() => undefined);
      }
      return;
    }

    logger.error(
      { event: 'bot.update.crashed', userId: ctx.state?.user?.id, err: toError(error) },
      'unhandled bot error',
    );

    if (ctx.callbackQuery) {
      void ctx.answerCallbackQuery().catch(() => undefined);
    }
    void sendText(ctx, t('errors.generic', ctx.state?.lang ?? 'fa')).catch(() => undefined);
  });
}

function telegramErrorCode(error: GrammyError | HttpError): string | undefined {
  return 'error_code' in error ? String(error.error_code) : undefined;
}

function telegramErrorDescription(error: GrammyError | HttpError): string | undefined {
  return 'description' in error ? String(error.description) : undefined;
}
