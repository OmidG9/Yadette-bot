import type { PrismaClient } from '@prisma/client';
import type { AIUsageRecord, AIUsageRepository } from './ai.types.js';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/**
 * Phase 3 — daily AI counters.
 *
 * The request reservation is a single conditional UPDATE, so two simultaneous
 * taps cannot both pass the same last request. A first tap races on the unique
 * `(userId, day)` key; the loser re-runs the conditional update.
 *
 * No prompt, completion, person id or Telegram id is stored here.
 */
export class PrismaAIUsageRepository implements AIUsageRepository {
  constructor(private readonly db: PrismaClient) {}

  async consumeRequest(input: {
    userId: string;
    day: string;
    requestLimit: number;
    tokenLimit: number;
  }): Promise<boolean> {
    try {
      await this.db.aiUsage.create({
        data: { userId: input.userId, day: input.day, requests: 1 },
      });
      return true;
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
    }

    const updated = await this.db.$queryRaw<{ requests: number }[]>`
      UPDATE "AiUsage"
      SET "requests" = "requests" + 1,
          "updatedAt" = NOW()
      WHERE "userId" = ${input.userId}
        AND "day" = ${input.day}
        AND "requests" < ${input.requestLimit}
        AND ("inputTokens" + "outputTokens") < ${input.tokenLimit}
      RETURNING "requests"
    `;

    return updated.length > 0;
  }

  async recordTokens(
    userId: string,
    day: string,
    inputTokens: number,
    outputTokens: number,
  ): Promise<void> {
    if (inputTokens <= 0 && outputTokens <= 0) return;

    await this.db.aiUsage.updateMany({
      where: { userId, day },
      data: {
        inputTokens: { increment: Math.max(0, inputTokens) },
        outputTokens: { increment: Math.max(0, outputTokens) },
      },
    });
  }

  async findForDay(userId: string, day: string): Promise<AIUsageRecord | null> {
    const row = await this.db.aiUsage.findUnique({
      where: { userId_day: { userId, day } },
      select: {
        userId: true,
        day: true,
        requests: true,
        inputTokens: true,
        outputTokens: true,
      },
    });
    return row ?? null;
  }
}
