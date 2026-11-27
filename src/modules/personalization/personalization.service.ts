import { cleanText } from '../../shared/utils/text.js';
import type { GiftService } from '../gifts/gift.service.js';
import type { PersonService } from '../people/person.service.js';
import type {
  GiftYearGroup,
  PersonalizationHistory,
  PersonalizationRepository,
} from './personalization.types.js';

/** How many timeline rows the profile screen shows. */
export const INTEREST_CHANGES_LIMIT = 10;
/** How many similar past gifts a warning lists. */
export const SIMILAR_GIFTS_LIMIT = 5;
/** Shared tokens shorter than this ("کتاب", "و") never count as similarity. */
export const SIMILARITY_TOKEN_MIN_LENGTH = 3;

/**
 * Phase 7 — smart personalization.
 *
 * §9.1/9.4: birthday history and the combined profile are a read over the gift
 * history plus the interest timeline. §9.2 is written by the people module
 * through `InterestHistoryRecorder`. §9.3 is a deterministic title similarity
 * check — no AI involved.
 */
export class PersonalizationService {
  constructor(
    private readonly personalization: PersonalizationRepository,
    private readonly people: PersonService,
    private readonly gifts: GiftService,
  ) {}

  async getHistory(userId: string, personId: string): Promise<PersonalizationHistory> {
    const person = await this.people.getForUser(userId, personId);
    const overview = await this.gifts.getOverview(userId, personId);
    const changes = await this.personalization.listInterestChanges(
      person.id,
      INTEREST_CHANGES_LIMIT,
    );

    const groups = new Map<number, GiftYearGroup>();
    const unknownYearGifts: GiftYearGroup['gifts'] = [];

    for (const gift of overview.history) {
      const entry = { title: gift.title, notes: gift.notes };
      if (gift.year === null) {
        unknownYearGifts.push(entry);
        continue;
      }
      const group = groups.get(gift.year) ?? { year: gift.year, gifts: [] };
      group.gifts.push(entry);
      groups.set(gift.year, group);
    }

    const years = [...groups.values()].sort((left, right) => right.year - left.year);

    return { person, years, unknownYearGifts, changes, budget: overview.budget };
  }

  /**
   * Past gifts similar to `title` (§9.3). The exact same title is not
   * "similar" — it is a deliberate re-gift and the user has already seen it.
   */
  async similarGifts(userId: string, personId: string, title: string): Promise<string[]> {
    const person = await this.people.getForUser(userId, personId);
    const titles = await this.personalization.listGiftTitles(person.id);

    return titles
      .filter((past) => past.trim() !== title.trim() && isSimilarTitle(title, past))
      .slice(0, SIMILAR_GIFTS_LIMIT);
  }
}

/**
 * Two titles are similar when they share a meaningful token, or one contains
 * the other. Persian has no cheap stemmer; this catches the practical cases
 * ("هدفون بلوتوثی" ↔ "هدفون سونی") without pretending to understand semantics.
 */
export function isSimilarTitle(left: string, right: string): boolean {
  const a = normalizeTitle(left);
  const b = normalizeTitle(right);
  if (a.length === 0 || b.length === 0) return false;

  if (a.includes(b) || b.includes(a)) return true;

  const aTokens = new Set(tokenize(a));
  const bTokens = tokenize(b);
  return bTokens.some((token) => aTokens.has(token));
}

function normalizeTitle(raw: string): string {
  return cleanText(raw).toLocaleLowerCase('fa');
}

function tokenize(normalized: string): string[] {
  return normalized
    .split(/\s+/)
    .map((token) => token.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((token) => token.length >= SIMILARITY_TOKEN_MIN_LENGTH);
}
