import type { Gift, GiftBudget, PrismaClient, WishlistItem } from '@prisma/client';
import type {
  AddGiftInput,
  AddWishlistInput,
  GiftBudgetRecord,
  GiftRecord,
  GiftRepository,
  SetGiftBudgetInput,
  WishlistItemRecord,
} from './gift.types.js';

function toWishlistItem(row: WishlistItem): WishlistItemRecord {
  return {
    id: row.id,
    personId: row.personId,
    title: row.title,
    price: row.price,
    createdAt: row.createdAt,
  };
}

function toGift(row: Gift): GiftRecord {
  return {
    id: row.id,
    personId: row.personId,
    title: row.title,
    year: row.year,
    notes: row.notes,
    createdAt: row.createdAt,
  };
}

function toBudget(row: GiftBudget): GiftBudgetRecord {
  return { personId: row.personId, min: row.min, max: row.max, updatedAt: row.updatedAt };
}

export class PrismaGiftRepository implements GiftRepository {
  constructor(private readonly db: PrismaClient) {}

  async countWishlist(personId: string): Promise<number> {
    return this.db.wishlistItem.count({ where: { personId } });
  }

  async listWishlist(personId: string): Promise<WishlistItemRecord[]> {
    const rows = await this.db.wishlistItem.findMany({
      where: { personId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toWishlistItem);
  }

  async addWishlist(personId: string, input: AddWishlistInput): Promise<WishlistItemRecord> {
    const row = await this.db.wishlistItem.create({
      data: { personId, title: input.title, price: input.price ?? null },
    });
    return toWishlistItem(row);
  }

  async removeWishlist(itemId: string, personId: string): Promise<boolean> {
    const result = await this.db.wishlistItem.deleteMany({ where: { id: itemId, personId } });
    return result.count > 0;
  }

  async countGifts(personId: string): Promise<number> {
    return this.db.gift.count({ where: { personId } });
  }

  async listGifts(personId: string): Promise<GiftRecord[]> {
    const rows = await this.db.gift.findMany({
      where: { personId },
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map(toGift);
  }

  async addGift(personId: string, input: AddGiftInput): Promise<GiftRecord> {
    const row = await this.db.gift.create({
      data: {
        personId,
        title: input.title,
        year: input.year ?? null,
        notes: input.notes ?? null,
      },
    });
    return toGift(row);
  }

  async removeGift(giftId: string, personId: string): Promise<boolean> {
    const result = await this.db.gift.deleteMany({ where: { id: giftId, personId } });
    return result.count > 0;
  }

  async getBudget(personId: string): Promise<GiftBudgetRecord | null> {
    const row = await this.db.giftBudget.findUnique({ where: { personId } });
    return row ? toBudget(row) : null;
  }

  async setBudget(personId: string, input: SetGiftBudgetInput): Promise<GiftBudgetRecord> {
    const row = await this.db.giftBudget.upsert({
      where: { personId },
      create: { personId, min: input.min, max: input.max },
      update: { min: input.min, max: input.max },
    });
    return toBudget(row);
  }

  async clearBudget(personId: string): Promise<void> {
    await this.db.giftBudget.deleteMany({ where: { personId } });
  }
}
