import type {
  InterestChangeRecord,
  PersonalizationRepository,
} from '../../src/modules/personalization/personalization.types.js';

export class FakePersonalizationRepository implements PersonalizationRepository {
  private changes = new Map<string, InterestChangeRecord>();
  private giftTitles = new Map<string, string[]>();
  private sequence = 0;

  async listInterestChanges(personId: string, limit: number): Promise<InterestChangeRecord[]> {
    return [...this.changes.values()]
      .filter((change) => change.personId === personId)
      .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime())
      .slice(0, limit)
      .map((change) => ({
        ...change,
        added: [...change.added],
        removed: [...change.removed],
      }));
  }

  async listGiftTitles(personId: string): Promise<string[]> {
    return [...(this.giftTitles.get(personId) ?? [])];
  }

  async recordInterestChange(personId: string, added: string[], removed: string[]): Promise<void> {
    if (added.length === 0 && removed.length === 0) return;
    this.sequence += 1;
    this.changes.set(`change${this.sequence}`, {
      id: `change${this.sequence}`,
      personId,
      added,
      removed,
      changedAt: new Date(Date.now() + this.sequence),
    });
  }

  /** Test shortcut: pretend a past gift exists with this title. */
  addGiftTitle(personId: string, title: string): void {
    const titles = this.giftTitles.get(personId) ?? [];
    titles.push(title);
    this.giftTitles.set(personId, titles);
  }
}
