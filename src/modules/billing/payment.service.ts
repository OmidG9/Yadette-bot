import { env } from '../../config/env.js';
import { logger } from '../../shared/logger/index.js';
import { ValidationError } from '../../shared/errors/index.js';
import type {
  BillingPeriod,
  BillingRepository,
  PaidPlanId,
  PaymentCheckout,
  PaymentMethod,
  PaymentRecord,
  SubscriptionRecord,
} from './billing.types.js';
import { offerFor, priceFor } from './plan.catalog.js';

export interface ZarinpalCheckout {
  url: string;
}

export interface ZarinpalCallbackResult {
  ok: boolean;
  paymentId?: string;
  alreadyHandled?: boolean;
}

/** Minimal shape checks for an untrusted gateway response. */
function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

export interface PaymentGatewayConfig {
  merchantId: string;
  callbackUrl: string;
}

export class PaymentService {
  private readonly merchantId: string;
  private readonly callbackUrl: string;

  constructor(
    private readonly billing: BillingRepository,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly mode: 'sandbox' | 'live' = env.PAYMENTS_MODE,
    gateway: Partial<PaymentGatewayConfig> = {},
  ) {
    this.merchantId = gateway.merchantId ?? env.ZARINPAL_MERCHANT_ID;
    this.callbackUrl = gateway.callbackUrl ?? env.PAYMENT_CALLBACK_URL;
  }

  isSandbox(): boolean {
    return this.mode === 'sandbox';
  }

  /** The methods the current deployment can actually offer. */
  availableMethods(): PaymentMethod[] {
    if (this.mode === 'sandbox') return ['zarinpal', 'stars', 'card', 'crypto'];

    const methods: PaymentMethod[] = ['stars'];
    if (this.merchantId && this.callbackUrl) methods.push('zarinpal');
    // Manual methods are useless without an admin who can approve them.
    if (env.ADMIN_TELEGRAM_IDS.length > 0 && env.CARD_NUMBER) methods.push('card');
    if (env.ADMIN_TELEGRAM_IDS.length > 0 && env.CRYPTO_WALLET) methods.push('crypto');
    return methods;
  }

  async createPayment(input: {
    userId: string;
    plan: PaidPlanId;
    period: BillingPeriod;
    method: PaymentMethod;
    now?: Date;
  }): Promise<PaymentCheckout> {
    const offer = offerFor(input.plan, input.period);
    if (!offer) throw new ValidationError('Unknown plan or period');

    if (!this.availableMethods().includes(input.method) && input.method !== 'sandbox') {
      throw new ValidationError('Payment method is not configured', { method: input.method });
    }
    if (input.method === 'sandbox' && this.mode !== 'sandbox') {
      throw new ValidationError('Sandbox payments are disabled');
    }

    const now = input.now ?? new Date();
    const manual = input.method === 'card' || input.method === 'crypto';
    const expiresAt = new Date(
      now.getTime() +
        (manual ? env.MANUAL_PAYMENT_EXPIRY_HOURS * 60 : env.PAYMENT_EXPIRY_MINUTES) * 60_000,
    );
    const { amount, currency } = priceFor(offer, input.method);

    const payment = await this.billing.createPayment({
      userId: input.userId,
      plan: input.plan,
      billingPeriod: input.period,
      amount,
      currency,
      method: input.method,
      expiresAt,
    });

    return { payment, offer };
  }

  async findPayment(paymentId: string): Promise<PaymentRecord | null> {
    return this.billing.findPaymentById(paymentId);
  }

  async listPendingManual(limit = 20): Promise<PaymentRecord[]> {
    return this.billing.listPendingManualPayments(limit);
  }

  /**
   * Sandbox checkout: no network, no charge. It goes through exactly the same
   * `finalizePayment` path as a real gateway, so the subscription/period logic
   * and idempotency are covered by the same tests.
   */
  async completeSandbox(
    paymentId: string,
    now: Date = new Date(),
  ): Promise<{ payment: PaymentRecord; subscription: SubscriptionRecord } | null> {
    if (this.mode !== 'sandbox') throw new ValidationError('Sandbox payments are disabled');
    const payment = await this.billing.findPaymentById(paymentId);
    if (!payment) return null;
    return this.billing.finalizePayment(paymentId, now);
  }

  async completeStars(
    paymentId: string,
    chargeId: string,
    now: Date = new Date(),
  ): Promise<{ payment: PaymentRecord; subscription: SubscriptionRecord } | null> {
    const payment = await this.billing.findPaymentById(paymentId);
    if (!payment || payment.method !== 'stars' || payment.currency !== 'XTR') return null;

    // Telegram retries `successful_payment`; the same charge must not extend twice.
    const byRef = await this.billing.findPaymentByProviderRef(chargeId);
    if (byRef) {
      return byRef.status === 'paid'
        ? null
        : this.billing.finalizePayment(paymentId, now, { allowExpired: true });
    }

    await this.billing.updatePayment(paymentId, {
      providerRef: chargeId,
      metadata: { ...asRecord(payment.metadata), starsChargeId: chargeId },
    });
    // Telegram has confirmed the charge; a local checkout timer must not lose it.
    return this.billing.finalizePayment(paymentId, now, { allowExpired: true });
  }

  /**
   * Bank-gateway request. Sandbox mode never calls Zarinpal; the UI simulates.
   * Amounts are stored in Toman, Zarinpal's API expects Rial.
   */
  async startZarinpal(payment: PaymentRecord): Promise<ZarinpalCheckout> {
    if (this.mode !== 'live') throw new ValidationError('Zarinpal is not enabled in sandbox');
    if (!this.merchantId || !this.callbackUrl) {
      throw new ValidationError('Zarinpal is not configured');
    }
    if (payment.method !== 'zarinpal' || payment.currency !== 'IRT') {
      throw new ValidationError('Not a Zarinpal payment');
    }
    if (payment.status !== 'pending') {
      throw new ValidationError('Payment is no longer pending');
    }

    // A second tap reuses the authority instead of creating a second gateway
    // session whose callback could arrive after the first one.
    if (payment.authority) {
      return { url: `https://payment.zarinpal.com/pg/StartPay/${payment.authority}` };
    }

    const response = await this.fetchImpl('https://payment.zarinpal.com/pg/v4/payment/request.json', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        merchant_id: this.merchantId,
        amount: payment.amount * 10,
        callback_url: this.callbackUrl,
        description: `Yadette ${payment.plan} ${payment.billingPeriod}`,
        metadata: { payment_id: payment.id },
      }),
    });
    const body: unknown = await response.json();
    const data = asRecord(asRecord(body)['data']);
    const authority = data['authority'];
    const code = data['code'];

    if (!response.ok || code !== 100 || typeof authority !== 'string') {
      logger.error(
        { event: 'payment.zarinpal.request.failed', status: response.status, body },
        'zarinpal payment request failed',
      );
      throw new ValidationError('Bank gateway rejected the payment request');
    }

    await this.billing.updatePayment(payment.id, {
      authority,
      providerRef: authority,
      metadata: { ...asRecord(payment.metadata), zarinpalAuthority: authority },
    });

    return { url: `https://payment.zarinpal.com/pg/StartPay/${authority}` };
  }

  async handleZarinpalCallback(
    authority: string,
    status: string,
    now: Date = new Date(),
  ): Promise<ZarinpalCallbackResult> {
    if (this.mode !== 'live') return { ok: false };

    const payment = await this.billing.findPaymentByAuthority(authority);
    if (!payment) return { ok: false };
    if (payment.status === 'paid') return { ok: true, paymentId: payment.id, alreadyHandled: true };
    if (payment.status !== 'pending' || payment.method !== 'zarinpal') return { ok: false };
    if (status !== 'OK') {
      await this.billing.updatePayment(payment.id, {
        status: 'failed',
        metadata: { ...asRecord(payment.metadata), callbackStatus: status },
      });
      return { ok: false, paymentId: payment.id };
    }

    const response = await this.fetchImpl('https://payment.zarinpal.com/pg/v4/payment/verify.json', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        merchant_id: this.merchantId,
        amount: payment.amount * 10,
        authority,
      }),
    });
    const body: unknown = await response.json();
    const data = asRecord(asRecord(body)['data']);
    const code = data['code'];

    if (!response.ok || (code !== 100 && code !== 101)) {
      logger.error(
        { event: 'payment.zarinpal.verify.failed', paymentId: payment.id, body },
        'zarinpal verify failed',
      );
      await this.billing.updatePayment(payment.id, { status: 'failed' });
      return { ok: false, paymentId: payment.id };
    }

    const finalized = await this.billing.finalizePayment(payment.id, now, {
      allowExpired: true,
    });
    return { ok: finalized !== null, paymentId: payment.id };
  }

  /** Manual approval by an admin; the handler owns the admin check. */
  async approveManual(
    paymentId: string,
    now: Date = new Date(),
  ): Promise<{ payment: PaymentRecord; subscription: SubscriptionRecord } | null> {
    const payment = await this.billing.findPaymentById(paymentId);
    if (!payment || (payment.method !== 'card' && payment.method !== 'crypto')) return null;
    return this.billing.finalizePayment(paymentId, now);
  }

  async rejectManual(paymentId: string, reason: string): Promise<boolean> {
    const payment = await this.billing.findPaymentById(paymentId);
    if (!payment || payment.status !== 'pending') return false;
    const updated = await this.billing.updatePayment(paymentId, {
      status: 'failed',
      metadata: { ...asRecord(payment.metadata), rejection: reason.slice(0, 200) },
    });
    return updated !== null;
  }

  async submitReceipt(paymentId: string, userId: string, text: string): Promise<boolean> {
    const payment = await this.billing.findPaymentById(paymentId);
    if (
      !payment ||
      payment.userId !== userId ||
      payment.status !== 'pending' ||
      (payment.method !== 'card' && payment.method !== 'crypto')
    ) {
      return false;
    }
    const receipt = text.trim().slice(0, 1_000);
    if (!receipt) return false;
    const updated = await this.billing.updatePayment(paymentId, { receiptText: receipt });
    return updated !== null;
  }
}
