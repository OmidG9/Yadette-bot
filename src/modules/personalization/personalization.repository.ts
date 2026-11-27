import type { InterestChange, PrismaClient } from '@prisma/client';
import type { InterestChangeRecord, PersonalizationRepository } from './personalization.types.js';

function toChange(row: InterestChange): InterestChangeRecord {
  return {
    id: row.id,
    personId: row.personId,
    added: row.added,
    removed: row.removed,
    changedAt: row.changedAt,
  };
}

export class PrismaPersonalizationRepository implements PersonalizationRepository {
  constructor(private readonly db: PrismaClient) {}

  async listInterestChanges(personId: string, limit: number): Promise<InterestChangeRecord[]> {
    const rows = await this.db.interestChange.findMany({
      where: { personId },
      orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    return rows.map(toChange);
  }

  async listGiftTitles(personId: string): Promise<string[]> {
    const rows = await this.db.gift.findMany({
      where: { personId },
      select: { title: true },
    });
    return rows.map((row) => row.title);
  }

  async recordInterestChange(personId: string, added: string[], removed: string[]): Promise<void> {
    if (added.length === 0 && removed.length === 0) return;
    await this.db.interestChange.create({
      data: { personId, added, removed },
    });
  }
}
