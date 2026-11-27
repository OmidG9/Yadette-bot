import type { PersonWithReminders } from '../people/person.types.js';
import type { InterestHistoryRecorder } from '../people/person.types.js';

export interface InterestChangeRecord {
  id: string;
  personId: string;
  added: string[];
  removed: string[];
  changedAt: Date;
}

/** One past gift grouped under a known Jalali year (§9.1). */
export interface GiftInYear {
  title: string;
  notes: string | null;
}

export interface GiftYearGroup {
  year: number;
  gifts: GiftInYear[];
}

/** The combined birthday profile and history (§9.4). */
export interface PersonalizationHistory {
  person: PersonWithReminders;
  /** Years with at least one recorded gift, newest first. */
  years: GiftYearGroup[];
  /** Gifts recorded without a year, shown after the known years. */
  unknownYearGifts: GiftInYear[];
  /** Interest timeline, newest first (§9.2). */
  changes: InterestChangeRecord[];
  /** Current gift budget, rendered by the view (§9.4). */
  budget: { min: number | null; max: number | null } | null;
}

export interface PersonalizationRepository extends InterestHistoryRecorder {
  /** Newest-first interest changes for one person. */
  listInterestChanges(personId: string, limit: number): Promise<InterestChangeRecord[]>;
  /** Titles of every recorded gift for one person, for similarity checks. */
  listGiftTitles(personId: string): Promise<string[]>;
}
