import { describe, expect, it } from 'vitest';
import { PaymentService } from '../../src/modules/billing/payment.service.js';
import { offerFor } from '../../src/modules/billing/plan.catalog.js';
import { FakeBillingRepository } from '../helpers/fakes.js';

const NOW = new Date('2026-11-25T10:00:00.000Z');

function sandbox(): { payments: PaymentService; billing: FakeBillingRepository } {
  const billing = new FakeBillingRepository();
  return { payments: new PaymentService(billing, fetch, 'sandbox'), billing };
}

describe('PaymentService — sandbox', () => {
  it('creates a Toman checkout and activates the plan after the test payment', async () => {
    const { payments } = sandbox();
    const offer = offerFor('plus', 'monthly')!;

    const { payment } = await payments.createPayment({
      userId: 'user1',
      plan: 'plus',
      period: 'monthly',
      method: 'zarinpal',
      now: NOW,
    });

    expect(payment.amount).toBe(offer.priceToman);
    expect(payment.currency).toBe('IRT');
    expect(payment.status).toBe('pending');

    const result = await payments.completeSandbox(payment.id, NOW);
    expect(result?.subscription.plan).toBe('plus');
    expect(result?.subscription.currentPeriodEnd.getTime()).toBeGreaterThan(
      NOW.getTime() + 29 * 86_400_000,
    );
  });

  it('never activates the same payment twice', async () => {
    const { payments } = sandbox();
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'card', now: NOW,
    });

    expect(await payments.completeSandbox(payment.id, NOW)).not.toBeNull();
    expect(await payments.completeSandbox(payment.id, NOW)).toBeNull();
  });

  it('extends an existing same-plan subscription instead of replacing its end date', async () => {
    const { payments } = sandbox();
    const first = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'card', now: NOW,
    });
    const one = await payments.completeSandbox(first.payment.id, NOW);
    const second = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'card', now: NOW,
    });
    const two = await payments.completeSandbox(second.payment.id, NOW);

    expect(two!.subscription.currentPeriodEnd.getTime()).toBeGreaterThan(
      one!.subscription.currentPeriodEnd.getTime() + 29 * 86_400_000,
    );
  });

  it('marks an expired checkout expired instead of activating it', async () => {
    const { payments } = sandbox();
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'card', now: NOW,
    });

    const later = new Date(NOW.getTime() + 25 * 60 * 60_000);
    expect(await payments.completeSandbox(payment.id, later)).toBeNull();
    expect((await payments.findPayment(payment.id))?.status).toBe('expired');
  });

  it('offers all four methods in sandbox and only Stars in an unconfigured live deployment', () => {
    expect(sandbox().payments.availableMethods()).toEqual([
      'zarinpal',
      'stars',
      'card',
      'crypto',
    ]);
    expect(new PaymentService(new FakeBillingRepository(), fetch, 'live').availableMethods()).toEqual([
      'stars',
    ]);
  });

  it('uses Stars and USDT prices for their methods', async () => {
    const { payments } = sandbox();
    const plus = offerFor('plus', 'yearly')!;

    const stars = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'yearly', method: 'stars', now: NOW,
    });
    const crypto = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'yearly', method: 'crypto', now: NOW,
    });

    expect(stars.payment.amount).toBe(plus.priceStars);
    expect(stars.payment.currency).toBe('XTR');
    expect(crypto.payment.amount).toBe(plus.priceUsdtCents);
    expect(crypto.payment.currency).toBe('USDT');
  });
});

describe('PaymentService — Stars', () => {
  it('activates once per Telegram charge id', async () => {
    const { payments } = sandbox();
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'stars', now: NOW,
    });

    const first = await payments.completeStars(payment.id, 'charge-1', NOW);
    expect(first?.subscription.plan).toBe('plus');
    expect((await payments.findPayment(payment.id))?.providerRef).toBe('charge-1');

    expect(await payments.completeStars(payment.id, 'charge-1', NOW)).toBeNull();
  });

  it('does not lose a Stars payment confirmed after the local timer expired', async () => {
    const { payments } = sandbox();
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'stars', now: NOW,
    });

    const late = new Date(NOW.getTime() + 2 * 60 * 60_000);
    expect(await payments.completeStars(payment.id, 'charge-late', late)).not.toBeNull();
    expect((await payments.findPayment(payment.id))?.status).toBe('paid');
  });
});

describe('PaymentService — Zarinpal live adapter', () => {
  function zarinpal(
    response: { code: number; authority?: string },
  ): { payments: PaymentService; requests: string[]; bodies: unknown[] } {
    const billing = new FakeBillingRepository();
    const requests: string[] = [];
    const bodies: unknown[] = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      requests.push(url);
      bodies.push(
        typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      );
      return Promise.resolve(
        new Response(JSON.stringify({ data: response }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    };
    return {
      payments: new PaymentService(billing, fakeFetch, 'live', {
        merchantId: 'merchant-1',
        callbackUrl: 'https://bot.example.com/payments/zarinpal/callback',
      }),
      requests,
      bodies,
    };
  }

  it('requests a gateway authority with the Rial amount and activates on verify', async () => {
    const { payments, requests, bodies } = zarinpal({ code: 100, authority: 'A0001' });
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'zarinpal', now: NOW,
    });

    const checkout = await payments.startZarinpal(payment);
    expect(checkout.url).toContain('A0001');
    expect(requests[0]).toContain('/pg/v4/payment/request.json');
    expect(bodies[0]).toMatchObject({
      merchant_id: 'merchant-1',
      amount: 390_000,
      callback_url: 'https://bot.example.com/payments/zarinpal/callback',
    });

    const callback = await payments.handleZarinpalCallback('A0001', 'OK', NOW);
    expect(callback.ok).toBe(true);
    expect((await payments.findPayment(payment.id))?.status).toBe('paid');
  });

  it('marks a non-OK callback failed without calling verify', async () => {
    const { payments, requests } = zarinpal({ code: 100, authority: 'A0001' });
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'zarinpal', now: NOW,
    });
    await payments.startZarinpal(payment);
    const before = requests.length;

    expect((await payments.handleZarinpalCallback('A0001', 'NOK', NOW)).ok).toBe(false);
    expect(requests.length).toBe(before);
    expect((await payments.findPayment(payment.id))?.status).toBe('failed');
  });
});

describe('PaymentService — manual methods', () => {
  it('stores a receipt only for its owner and only on a pending manual payment', async () => {
    const { payments } = sandbox();
    const { payment } = await payments.createPayment({
      userId: 'user1', plan: 'family', period: 'monthly', method: 'card', now: NOW,
    });

    expect(await payments.submitReceipt(payment.id, 'stranger', '1234')).toBe(false);
    expect(await payments.submitReceipt(payment.id, 'user1', '1234')).toBe(true);
    expect((await payments.findPayment(payment.id))?.receiptText).toBe('1234');
  });

  it('activates after an admin approves and can be rejected', async () => {
    const { payments } = sandbox();
    const approved = await payments.createPayment({
      userId: 'user1', plan: 'family', period: 'monthly', method: 'card', now: NOW,
    });
    const rejected = await payments.createPayment({
      userId: 'user2', plan: 'plus', period: 'yearly', method: 'crypto', now: NOW,
    });

    expect(await payments.approveManual(approved.payment.id, NOW)).not.toBeNull();
    expect(await payments.rejectManual(rejected.payment.id, 'receipt mismatch')).toBe(true);

    expect((await payments.findPayment(approved.payment.id))?.status).toBe('paid');
    expect((await payments.findPayment(rejected.payment.id))?.status).toBe('failed');
  });

  it('lists exactly the pending manual payments for the admin queue', async () => {
    const { payments } = sandbox();
    await payments.createPayment({
      userId: 'user1', plan: 'plus', period: 'monthly', method: 'card', now: NOW,
    });
    await payments.createPayment({
      userId: 'user2', plan: 'plus', period: 'monthly', method: 'crypto', now: NOW,
    });
    await payments.createPayment({
      userId: 'user3', plan: 'plus', period: 'monthly', method: 'stars', now: NOW,
    });

    const pending = await payments.listPendingManual();
    expect(pending.map((item) => item.method).sort()).toEqual(['card', 'crypto']);
  });
});
