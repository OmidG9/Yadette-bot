import { z } from 'zod';
import { env } from '../../config/env.js';
import { t } from '../../shared/i18n/index.js';
import { logger } from '../../shared/logger/index.js';
import { toError } from '../../shared/errors/index.js';
import { editOrSend, sendText } from '../helpers.js';
import { adminPaymentKeyboard } from '../keyboards/billing.js';
import { cancelKeyboard } from '../keyboards/reminder.js';
import { navCallback } from '../callbacks/data.js';
import { paymentAdminText } from '../views/billing.views.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';
import type { FlowDefinition, FlowState } from './flow.js';
import type { FlowStore } from './flow.store.js';

const dataSchema = z.object({ paymentId: z.string().min(1) });

export const PAYMENT_RECEIPT_FLOW = 'payment-receipt';

function readData(state: FlowState): z.infer<typeof dataSchema> {
  const parsed = dataSchema.safeParse(state.data);
  if (!parsed.success) throw new Error('Corrupt payment receipt flow state');
  return parsed.data;
}

/** Asks a user for the card/transaction receipt of a manual payment. */
export async function startReceipt(
  ctx: AppContext,
  store: FlowStore,
  paymentId: string,
): Promise<void> {
  const lang = ctx.state.lang;
  await store.save({
    userId: ctx.state.user.id,
    flow: PAYMENT_RECEIPT_FLOW,
    step: 'receipt',
    data: { paymentId },
    messageId: null,
  });
  await editOrSend(
    ctx,
    t('payment.receiptPrompt', lang),
    cancelKeyboard(navCallback('settings'), lang),
  );
}

export function createPaymentReceiptFlow(services: Services, store: FlowStore): FlowDefinition {
  async function notifyAdmins(ctx: AppContext, paymentId: string): Promise<void> {
    if (env.ADMIN_TELEGRAM_IDS.length === 0) return;
    const payment = await services.payments.findPayment(paymentId);
    if (!payment) return;

    const text = paymentAdminText(payment, ctx.state.lang);
    for (const adminId of env.ADMIN_TELEGRAM_IDS) {
      await ctx.api
        .sendMessage(adminId, text, {
          parse_mode: 'HTML',
          reply_markup: adminPaymentKeyboard(payment.id, ctx.state.lang),
        })
        .catch((error: unknown) => {
          logger.warn(
            { event: 'payment.admin.notify.failed', adminId, err: toError(error) },
            'could not notify payment admin',
          );
        });
    }
  }

  return {
    name: PAYMENT_RECEIPT_FLOW,
    initialStep: 'receipt',
    menuSteps: ['receipt'],
    onCancel: async (ctx) => {
      await store.clear(ctx.state.user.id);
      await sendText(ctx, t('flow.cancelled', ctx.state.lang));
    },

    steps: {
      receipt: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const { paymentId } = readData(state);

        const saved = await services.payments.submitReceipt(
          paymentId,
          ctx.state.user.id,
          text,
        );
        if (!saved) {
          await editOrSend(
            ctx,
            t('payment.notPending', lang),
            cancelKeyboard(navCallback('settings'), lang),
          );
          return {};
        }

        await store.clear(ctx.state.user.id);
        await notifyAdmins(ctx, paymentId);
        await sendText(ctx, t('payment.receiptSaved', lang));
        return { next: null };
      },
    },
  };
}
