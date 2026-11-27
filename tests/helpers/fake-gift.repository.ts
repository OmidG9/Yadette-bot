import type {
  AddGiftInput,
  AddWishlistInput,
  GiftBudgetRecord,
  GiftRecord,
  GiftRepository,
  SetGiftBudgetInput,
  WishlistItemRecord,
} from '../../src/modules/gifts/gift.types.js';

/** In-memory gift repository with the same person-scoped semantics as Prisma. */
export class FakeGiftRepository implements GiftRepository {
  private wishlist = new Map<string, WishlistItemRecord>();
  private gifts = new Map<string, GiftRecord>();
  private budgets = new Map<string, GiftBudgetRecord>();
  private sequence = 0;

  async countWishlist(personId: string): Promise<number> {
    return [...this.wishlist.values()].filter((item) => item.personId === personId).length;
  }

  async listWishlist(personId: string): Promise<WishlistItemRecord[]> {
    return [...this.wishlist.values()]
      .filter((item) => item.personId === personId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async addWishlist(personId: string, input: AddWishlistInput): Promise<WishlistItemRecord> {
    this.sequence += 1;
    const item: WishlistItemRecord = {
      id: `wish${this.sequence}`,
      personId,
      title: input.title,
      price: input.price ?? null,
      createdAt: new Date(),
    };
    this.wishlist.set(item.id, item);
    return item;
  }

  async removeWishlist(itemId: string, personId: string): Promise<boolean> {
    const item = this.wishlist.get(itemId);
    if (!item || item.personId !== personId) return false;
    return this.wishlist.delete(itemId);
  }

  async countGifts(personId: string): Promise<number> {
    return [...this.gifts.values()].filter((gift) => gift.personId === personId).length;
  }

  async listGifts(personId: string): Promise<GiftRecord[]> {
    return [...this.gifts.values()]
      .filter((gift) => gift.personId === personId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async addGift(personId: string, input: AddGiftInput): Promise<GiftRecord> {
    this.sequence += 1;
    const gift: GiftRecord = {
      id: `gift${this.sequence}`,
      personId,
      title: input.title,
      year: input.year ?? null,
      notes: input.notes ?? null,
      createdAt: new Date(),
    };
    this.gifts.set(gift.id, gift);
    return gift;
  }

  async removeGift(giftId: string, personId: string): Promise<boolean> {
    const gift = this.gifts.get(giftId);
    if (!gift || gift.personId !== personId) return false;
    return this.gifts.delete(giftId);
  }

  async getBudget(personId: string): Promise<GiftBudgetRecord | null> {
    return this.budgets.get(personId) ?? null;
  }

  async setBudget(personId: string, input: SetGiftBudgetInput): Promise<GiftBudgetRecord> {
    const budget: GiftBudgetRecord = {
      personId,
      min: input.min,
      max: input.max,
      updatedAt: new Date(),
    };
    this.budgets.set(personId, budget);
    return budget;
  }

  async clearBudget(personId: string): Promise<void> {
    this.budgets.delete(personId);
  }
}
