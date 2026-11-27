import type { AIUsageRecord, AIUsageRepository } from '../../src/modules/ai/ai.types.js';

/** In-memory daily counters, with the same atomic check-and-increment contract. */
export class FakeAIUsageRepository implements AIUsageRepository {
  private readonly rows = new Map<string, AIUsageRecord>();

  async consumeRequest(input: {
    userId: string;
    day: string;
    requestLimit: number;
    tokenLimit: number;
  }): Promise<boolean> {
    const key = `${input.userId}:${input.day}`;
    const existing = this.rows.get(key) ?? {
      userId: input.userId,
      day: input.day,
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
    };

    if (existing.requests >= input.requestLimit) return false;
    if (existing.inputTokens + existing.outputTokens >= input.tokenLimit) return false;

    existing.requests += 1;
    this.rows.set(key, existing);
    return true;
  }

  async recordTokens(
    userId: string,
    day: string,
    inputTokens: number,
    outputTokens: number,
  ): Promise<void> {
    const key = `${userId}:${day}`;
    const existing = this.rows.get(key) ?? {
      userId,
      day,
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
    existing.inputTokens += Math.max(0, inputTokens);
    existing.outputTokens += Math.max(0, outputTokens);
    this.rows.set(key, existing);
  }

  async findForDay(userId: string, day: string): Promise<AIUsageRecord | null> {
    return this.rows.get(`${userId}:${day}`) ?? null;
  }
}
