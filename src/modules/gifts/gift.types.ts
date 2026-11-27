import type { PersonWithReminders } from '../people/person.types.js';

/** §4.3 — one wishlist entry for a person. */
export interface WishlistItemRecord {
  id: string;
  personId: string;
  title: string;
  /** Price in Toman; null when the user did not give one. */
  price: number | null;
  createdAt: Date;
}

/** §4.2 — one gift already given, kept for next year's decisions. */
export interface GiftRecord {
  id: string;
  personId: string;
  title: string;
  /** Jalali year the gift was given; null when unknown. */
  year: number | null;
  notes: string | null;
  createdAt: Date;
}

/** §4.4 — the range the user intends to spend on this person. */
export interface GiftBudgetRecord {
  personId: string;
  min: number | null;
  max: number | null;
  updatedAt: Date;
}

/** A rule-based suggestion; no AI is involved. */
export interface GiftSuggestion {
  title: string;
  reason: string;
}

/** Everything the gift screen needs in one read. */
export interface GiftOverview {
  person: PersonWithReminders;
  wishlist: WishlistItemRecord[];
  history: GiftRecord[];
  budget: GiftBudgetRecord | null;
  ideas: GiftSuggestion[];
}

export interface AddWishlistInput {
  title: string;
  price?: number | null;
}

export interface AddGiftInput {
  title: string;
  year?: number | null;
  notes?: string | null;
}

export interface SetGiftBudgetInput {
  min: number | null;
  max: number | null;
}

/**
 * Persistence boundary for the gift module.
 *
 * Every method is scoped by `personId`; ownership is checked by the service
 * before a repository call, exactly like the people module.
 */
export interface GiftRepository {
  countWishlist(personId: string): Promise<number>;
  listWishlist(personId: string): Promise<WishlistItemRecord[]>;
  addWishlist(personId: string, input: AddWishlistInput): Promise<WishlistItemRecord>;
  removeWishlist(itemId: string, personId: string): Promise<boolean>;

  countGifts(personId: string): Promise<number>;
  listGifts(personId: string): Promise<GiftRecord[]>;
  addGift(personId: string, input: AddGiftInput): Promise<GiftRecord>;
  removeGift(giftId: string, personId: string): Promise<boolean>;

  getBudget(personId: string): Promise<GiftBudgetRecord | null>;
  setBudget(personId: string, input: SetGiftBudgetInput): Promise<GiftBudgetRecord>;
  clearBudget(personId: string): Promise<void>;
}
