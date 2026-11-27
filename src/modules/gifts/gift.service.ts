import {
  MAX_GIFT_NOTE_LENGTH,
  MAX_GIFT_PRICE,
  MAX_GIFT_RECORDS,
  MAX_GIFT_TITLE_LENGTH,
  MAX_WISHLIST_ITEMS,
  MAX_BIRTH_YEAR_JALALI,
  MIN_BIRTH_YEAR_JALALI,
} from '../../shared/constants/index.js';
import { NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { cleanText, truncate } from '../../shared/utils/text.js';
import { suggestGifts } from './gift.catalog.js';
import type { PersonService } from '../people/person.service.js';
import type {
  AddGiftInput,
  AddWishlistInput,
  GiftOverview,
  GiftRepository,
  SetGiftBudgetInput,
} from './gift.types.js';

/**
 * §4.2–4.5 — wishlist, gift history, budget and static ideas.
 *
 * The service owns validation and ownership; the bot only collects text. This is
 * the same boundary the people module uses, so a handler can never write a gift
 * for somebody else's person.
 */
export class GiftService {
  constructor(
    private readonly gifts: GiftRepository,
    private readonly people: PersonService,
  ) {}

  /** Everything the gift screen renders, in one ownership-checked read. */
  async getOverview(userId: string, personId: string): Promise<GiftOverview> {
    const person = await this.people.getForUser(userId, personId);
    const [wishlist, history, budget] = await Promise.all([
      this.gifts.listWishlist(person.id),
      this.gifts.listGifts(person.id),
      this.gifts.getBudget(person.id),
    ]);

    return {
      person,
      wishlist,
      history,
      budget,
      ideas: suggestGifts(person.interests.map((interest) => interest.title)),
    };
  }

  async addWishlist(
    userId: string,
    personId: string,
    input: AddWishlistInput,
  ): Promise<GiftOverview> {
    const person = await this.people.getForUser(userId, personId);
    const title = requiredTitle(input.title);
    const price = normalizePrice(input.price);

    if ((await this.gifts.countWishlist(person.id)) >= MAX_WISHLIST_ITEMS) {
      throw new ValidationError('Wishlist is full', { personId });
    }

    await this.gifts.addWishlist(person.id, { title, price });
    return this.getOverview(userId, personId);
  }

  async removeWishlist(userId: string, personId: string, itemId: string): Promise<GiftOverview> {
    const person = await this.people.getForUser(userId, personId);
    if (!(await this.gifts.removeWishlist(itemId, person.id))) {
      throw new NotFoundError('Wishlist item', { personId, itemId });
    }
    return this.getOverview(userId, personId);
  }

  async addGift(userId: string, personId: string, input: AddGiftInput): Promise<GiftOverview> {
    const person = await this.people.getForUser(userId, personId);
    const title = requiredTitle(input.title);
    const year = normalizeYear(input.year);
    const notes = optionalNotes(input.notes);

    if ((await this.gifts.countGifts(person.id)) >= MAX_GIFT_RECORDS) {
      throw new ValidationError('Gift history is full', { personId });
    }

    await this.gifts.addGift(person.id, { title, year, notes });
    return this.getOverview(userId, personId);
  }

  async removeGift(userId: string, personId: string, giftId: string): Promise<GiftOverview> {
    const person = await this.people.getForUser(userId, personId);
    if (!(await this.gifts.removeGift(giftId, person.id))) {
      throw new NotFoundError('Gift', { personId, giftId });
    }
    return this.getOverview(userId, personId);
  }

  async setBudget(
    userId: string,
    personId: string,
    input: SetGiftBudgetInput,
  ): Promise<GiftOverview> {
    const person = await this.people.getForUser(userId, personId);
    const min = normalizeBudget(input.min, 'min');
    const max = normalizeBudget(input.max, 'max');

    if (min !== null && max !== null && min > max) {
      throw new ValidationError('Budget minimum is greater than maximum', { personId });
    }

    if (min === null && max === null) {
      await this.gifts.clearBudget(person.id);
    } else {
      await this.gifts.setBudget(person.id, { min, max });
    }

    return this.getOverview(userId, personId);
  }
}

function requiredTitle(raw: string): string {
  const value = truncate(cleanText(raw), MAX_GIFT_TITLE_LENGTH);
  if (!value) throw new ValidationError('Gift title is required');
  return value;
}

function optionalNotes(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const value = truncate(cleanText(raw), MAX_GIFT_NOTE_LENGTH);
  return value.length > 0 ? value : null;
}

function normalizePrice(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isInteger(value) || value < 0 || value > MAX_GIFT_PRICE) {
    throw new ValidationError('Invalid gift price', { value });
  }
  return value === 0 ? null : value;
}

function normalizeYear(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isInteger(value) || value < MIN_BIRTH_YEAR_JALALI || value > MAX_BIRTH_YEAR_JALALI) {
    throw new ValidationError('Invalid gift year', { value });
  }
  return value;
}

function normalizeBudget(value: number | null, field: 'min' | 'max'): number | null {
  if (value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > MAX_GIFT_PRICE) {
    throw new ValidationError(`Invalid budget ${field}`, { value });
  }
  return value;
}

export { suggestGifts } from './gift.catalog.js';
export type { GiftSuggestion } from './gift.types.js';
