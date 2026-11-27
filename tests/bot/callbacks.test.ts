import { describe, expect, it } from 'vitest';
import {
  addInterestCallback,
  aiActionCallback,
  aiConsentAnswerCallback,
  aiConsentCallback,
  aiMenuCallback,
  aiToneCallback,
  calendarExportCallback,
  deleteDataCallback,
  familyInviteCallback,
  familyLeaveCallback,
  familyRemoveCallback,
  giftActionCallback,
  giftRemoveCallback,
  interestDeleteCallback,
  navCallback,
  parseCallbackData,
  paymentApproveCallback,
  paymentCreateCallback,
  paymentReceiptCallback,
  paymentRejectCallback,
  paymentSandboxCallback,
  personCallback,
  planBuyCallback,
  planViewCallback,
  reminderPendingCallback,
  reminderToggleCallback,
  settingsAiCallback,
  settingsCallback,
  timezoneCallback,
} from '../../src/bot/callbacks/data.js';

const personId = 'clx1234567890abcdefghijklm';

describe('callback data round-trip', () => {
  it('parses simple person actions', () => {
    expect(parseCallbackData(personCallback('view', personId))).toEqual({
      kind: 'person:view',
      personId,
    });
    expect(parseCallbackData(personCallback('del:ask', personId))).toEqual({
      kind: 'person:del:ask',
      personId,
    });
  });

  it('keeps the edit field out of the person id', () => {
    expect(parseCallbackData(personCallback('edit:birthday', personId))).toEqual({
      kind: 'person:edit:birthday',
      personId,
    });
    expect(parseCallbackData(personCallback('edit:name', personId))).toEqual({
      kind: 'person:edit:name',
      personId,
    });
  });

  it('parses the admin report target', () => {
    expect(parseCallbackData(navCallback('stats'))).toEqual({ kind: 'nav:stats' });
  });

  it('parses timezones that contain a slash', () => {
    expect(parseCallbackData(timezoneCallback('Asia/Tehran'))).toEqual({
      kind: 'settings:tz:set',
      timezone: 'Asia/Tehran',
    });
    expect(parseCallbackData(timezoneCallback('America/New_York'))).toEqual({
      kind: 'settings:tz:set',
      timezone: 'America/New_York',
    });
  });

  it('parses reminder toggles and pending days', () => {
    expect(parseCallbackData(reminderToggleCallback('person1', 7))).toEqual({
      kind: 'reminder:toggle',
      personId: 'person1',
      days: 7,
    });
    expect(parseCallbackData('reminder:pending:14')).toEqual({ kind: 'reminder:pending', days: 14 });
    expect(parseCallbackData('reminder:def')).toEqual({ kind: 'reminder:defaults' });
    expect(parseCallbackData(reminderPendingCallback(0))).toEqual({
      kind: 'reminder:pending',
      days: 0,
    });
  });

  it('parses the gift screen actions', () => {
    expect(parseCallbackData(personCallback('gifts', personId))).toEqual({
      kind: 'person:gifts',
      personId,
    });

    for (const action of ['wishlist', 'add', 'budget', 'remove'] as const) {
      expect(parseCallbackData(giftActionCallback(action, personId))).toEqual({
        kind: `gift:${action}`,
        personId,
      });
    }

    expect(parseCallbackData(giftRemoveCallback(personId, 'item123'))).toEqual({
      kind: 'gift:del',
      personId,
      itemId: 'item123',
    });

    expect(parseCallbackData(`gift:del:${personId}`)).toBeNull();
    expect(parseCallbackData(`gift:unknown:${personId}`)).toBeNull();
  });

  it('parses interest deletion and flow callbacks', () => {
    expect(parseCallbackData(interestDeleteCallback(personId, 'int123'))).toEqual({
      kind: 'interest:del',
      personId,
      interestId: 'int123',
    });
    expect(parseCallbackData(addInterestCallback(personId))).toEqual({
      kind: 'flow:interest:add',
      personId,
    });
    expect(parseCallbackData('flow:person:save')).toEqual({ kind: 'flow:person:save' });
    expect(parseCallbackData('flow:person:back')).toEqual({ kind: 'flow:person:back' });
    expect(parseCallbackData('flow:person:next')).toEqual({ kind: 'flow:person:next' });
    expect(parseCallbackData('flow:person:keep')).toEqual({ kind: 'flow:person:keep' });
  });

  it('parses navigation', () => {
    expect(parseCallbackData(navCallback('people'))).toEqual({ kind: 'nav:people' });
  });

  it('parses the data deletion confirmation, keeping the step in the kind', () => {
    expect(parseCallbackData(deleteDataCallback('ask'))).toEqual({ kind: 'settings:data:ask' });
    expect(parseCallbackData(deleteDataCallback('yes'))).toEqual({ kind: 'settings:data:yes' });
    expect(parseCallbackData(deleteDataCallback('no'))).toEqual({ kind: 'settings:data:no' });
  });

  /**
   * Regression: the allow-list was compared against the *whole* kind
   * (`settings:reminders`) instead of the part after the prefix, so every
   * settings button was rejected as unknown and the whole screen was dead.
   */
  it('parses every settings action', () => {
    expect(parseCallbackData('settings:reminders')).toEqual({ kind: 'settings:reminders' });
    expect(parseCallbackData('settings:timezone')).toEqual({ kind: 'settings:timezone' });
    expect(parseCallbackData('settings:language')).toEqual({ kind: 'settings:language' });
  });
});

describe('callback data rejection', () => {
  it('rejects unknown kinds and missing arguments', () => {
    expect(parseCallbackData('nav:secret-admin')).toBeNull();
    expect(parseCallbackData('person:view')).toBeNull();
    expect(parseCallbackData('settings:tz:set')).toBeNull();
    expect(parseCallbackData('reminder:pending')).toBeNull();
    // A confirmation step that is not one of ask/yes/no must never reach a handler.
    expect(parseCallbackData('settings:data:wipe')).toBeNull();
    // A bare `settings:data` is the read-only confirmation screen, not a wipe.
    expect(parseCallbackData('settings:data')).toEqual({ kind: 'settings:data:ask' });
  });

  it('rejects oversized or empty payloads', () => {
    expect(parseCallbackData(undefined)).toBeNull();
    expect(parseCallbackData('')).toBeNull();
    expect(parseCallbackData(`person:view:${'a'.repeat(70)}`)).toBeNull();
  });

  it('rejects values that do not match the schema', () => {
    expect(parseCallbackData('reminder:toggle:abc:notanumber')).toBeNull();
    expect(parseCallbackData('settings:tz:set:RTE%20ATTACK')).toBeNull();
    expect(parseCallbackData('person:view:id; DROP TABLE Person')).toBeNull();
  });
});

describe('AI callback data', () => {
  it('parses the assistant menu and the three operations', () => {
    expect(parseCallbackData(aiMenuCallback(personId))).toEqual({
      kind: 'ai:menu',
      personId,
    });

    for (const action of ['gift', 'message', 'story'] as const) {
      expect(parseCallbackData(aiActionCallback(action, personId))).toEqual({
        kind: `ai:${action}`,
        personId,
      });
    }
  });

  it('parses all five tones and keeps the tone in the payload', () => {
    for (const tone of ['emotional', 'funny', 'friendly', 'formal', 'short'] as const) {
      expect(parseCallbackData(aiToneCallback(tone, personId))).toEqual({
        kind: 'ai:tone',
        tone,
        personId,
      });
    }
  });

  it('parses consent prompts and both decisions', () => {
    expect(parseCallbackData(aiConsentCallback(personId))).toEqual({
      kind: 'ai:consent',
      personId,
    });
    expect(parseCallbackData(aiConsentAnswerCallback('yes', personId))).toEqual({
      kind: 'ai:consent:yes',
      personId,
    });
    expect(parseCallbackData(aiConsentAnswerCallback('no', personId))).toEqual({
      kind: 'ai:consent:no',
      personId,
    });
  });

  it('parses the settings privacy switch', () => {
    expect(parseCallbackData(settingsAiCallback())).toEqual({ kind: 'settings:ai' });
    expect(parseCallbackData(settingsAiCallback('on'))).toEqual({ kind: 'settings:ai:on' });
    expect(parseCallbackData(settingsAiCallback('off'))).toEqual({ kind: 'settings:ai:off' });
  });

  it('rejects an unknown action or tone and stays inside 64 bytes', () => {
    expect(parseCallbackData(`ai:unknown:${personId}`)).toBeNull();
    expect(parseCallbackData(`ai:tone:angry:${personId}`)).toBeNull();

    for (const payload of [
      aiMenuCallback(personId),
      aiActionCallback('message', personId),
      aiToneCallback('emotional', personId),
      aiConsentAnswerCallback('yes', personId),
      settingsAiCallback('off'),
    ]) {
      expect(payload.length, payload).toBeLessThanOrEqual(64);
    }
  });
});

describe('billing callback data', () => {
  const paymentId = 'clx1234567890abcdefghijklm';

  it('parses plans and payment methods', () => {
    expect(parseCallbackData(planViewCallback())).toEqual({ kind: 'plan:view' });
    expect(parseCallbackData(planBuyCallback('family', 'yearly'))).toEqual({
      kind: 'plan:buy',
      plan: 'family',
      period: 'yearly',
    });
    expect(parseCallbackData(paymentCreateCallback('plus', 'monthly', 'zarinpal'))).toEqual({
      kind: 'pay:create',
      plan: 'plus',
      period: 'monthly',
      method: 'zarinpal',
    });
    expect(parseCallbackData(paymentSandboxCallback(paymentId))).toEqual({
      kind: 'pay:sandbox',
      paymentId,
    });
    expect(parseCallbackData(paymentReceiptCallback(paymentId))).toEqual({
      kind: 'pay:receipt',
      paymentId,
    });
    expect(parseCallbackData(paymentApproveCallback(paymentId))).toEqual({
      kind: 'pay:approve',
      paymentId,
    });
    expect(parseCallbackData(paymentRejectCallback(paymentId))).toEqual({
      kind: 'pay:reject',
      paymentId,
    });
  });

  it('parses family and calendar actions', () => {
    expect(parseCallbackData(familyInviteCallback())).toEqual({ kind: 'family:invite' });
    expect(parseCallbackData(familyLeaveCallback())).toEqual({ kind: 'family:leave' });
    expect(parseCallbackData(familyRemoveCallback(paymentId))).toEqual({
      kind: 'family:remove',
      memberId: paymentId,
    });
    expect(parseCallbackData(calendarExportCallback())).toEqual({ kind: 'calendar:export' });
    expect(parseCallbackData(settingsCallback('subscription'))).toEqual({
      kind: 'settings:subscription',
    });
  });

  it('rejects an unknown plan, period or payment method', () => {
    expect(parseCallbackData('plan:buy:gold:monthly')).toBeNull();
    expect(parseCallbackData('plan:buy:plus:weekly')).toBeNull();
    expect(parseCallbackData('pay:create:plus:monthly:bitcoin')).toBeNull();
    expect(parseCallbackData('pay:sandbox')).toBeNull();
  });

  it('keeps every billing payload inside Telegram’s 64-byte limit', () => {
    const payloads = [
      planViewCallback(),
      planBuyCallback('family', 'yearly'),
      paymentCreateCallback('family', 'monthly', 'zarinpal'),
      paymentSandboxCallback(paymentId),
      paymentReceiptCallback(paymentId),
      paymentApproveCallback(paymentId),
      paymentRejectCallback(paymentId),
      familyInviteCallback(),
      familyLeaveCallback(),
      familyRemoveCallback(paymentId),
      calendarExportCallback(),
    ];

    for (const payload of payloads) {
      expect(payload.length, payload).toBeLessThanOrEqual(64);
      expect(parseCallbackData(payload), payload).not.toBeNull();
    }
  });
});
