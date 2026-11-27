import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { PrismaAIUsageRepository } from '../../src/modules/ai/ai.repository.js';
import { aiUsageDay } from '../../src/modules/ai/ai.service.js';
import {
  db,
  disconnectTestDatabase,
  repositories,
  resetDatabase,
  seedUser,
} from './helpers/database.js';

const { users, settings } = repositories();
const usage = new PrismaAIUsageRepository(db);
const DAY = aiUsageDay(new Date('2026-11-27T10:00:00.000Z'));

afterAll(disconnectTestDatabase);
beforeEach(resetDatabase);

describe('PrismaAIUsageRepository (real database)', () => {
  it('lets exactly one of many concurrent calls use the last daily request', async () => {
    const user = await seedUser(users);

    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        usage.consumeRequest({
          userId: user.id,
          day: DAY,
          requestLimit: 1,
          tokenLimit: 50_000,
        }),
      ),
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await usage.findForDay(user.id, DAY))?.requests).toBe(1);
  });

  it('stops new requests once the token budget is exhausted', async () => {
    const user = await seedUser(users);
    await usage.consumeRequest({
      userId: user.id,
      day: DAY,
      requestLimit: 20,
      tokenLimit: 100,
    });
    await usage.recordTokens(user.id, DAY, 80, 20);

    const allowed = await usage.consumeRequest({
      userId: user.id,
      day: DAY,
      requestLimit: 20,
      tokenLimit: 100,
    });

    expect(allowed).toBe(false);
    expect((await usage.findForDay(user.id, DAY))?.requests).toBe(1);
  });

  it('records token counts without exposing prompt or completion text', async () => {
    const user = await seedUser(users);
    await usage.consumeRequest({
      userId: user.id,
      day: DAY,
      requestLimit: 20,
      tokenLimit: 50_000,
    });

    await usage.recordTokens(user.id, DAY, 12, 7);

    expect(await usage.findForDay(user.id, DAY)).toMatchObject({
      userId: user.id,
      day: DAY,
      requests: 1,
      inputTokens: 12,
      outputTokens: 7,
    });

    // The schema has no content column at all, by design.
    const columns = await db.$queryRaw<{ column_name: string }[]>`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = 'AiUsage'
    `;
    expect(columns.map((column) => column.column_name).sort()).toEqual([
      'createdAt',
      'day',
      'id',
      'inputTokens',
      'outputTokens',
      'requests',
      'updatedAt',
      'userId',
    ]);
  });

  it('cascades usage rows when the user erases their account', async () => {
    const user = await seedUser(users);
    await usage.consumeRequest({
      userId: user.id,
      day: DAY,
      requestLimit: 20,
      tokenLimit: 50_000,
    });

    await users.delete(user.id);

    expect(await db.aiUsage.count()).toBe(0);
  });
});

describe('AI consent persistence (real database)', () => {
  it('stores and revokes consent with its policy version', async () => {
    const user = await seedUser(users);
    const at = new Date('2026-11-27T09:00:00.000Z');

    await settings.updateSettings(user.id, { aiConsentAt: at, aiConsentVersion: 1 });
    expect(await settings.findSettings(user.id)).toMatchObject({
      aiConsentAt: at,
      aiConsentVersion: 1,
    });

    await settings.updateSettings(user.id, { aiConsentAt: null, aiConsentVersion: null });
    expect(await settings.findSettings(user.id)).toMatchObject({
      aiConsentAt: null,
      aiConsentVersion: null,
    });
  });
});
