import { describe, expect, it } from 'vitest';
import { PersonService } from '../../src/modules/people/person.service.js';
import { GiftService } from '../../src/modules/gifts/gift.service.js';
import { suggestGifts } from '../../src/modules/gifts/gift.catalog.js';
import { ValidationError } from '../../src/shared/errors/index.js';
import { FakePersonRepository } from '../helpers/fake-person.repository.js';
import { FakeGiftRepository } from '../helpers/fake-gift.repository.js';

async function setup(): Promise<{
  service: GiftService;
  people: FakePersonRepository;
  personId: string;
}> {
  const people = new FakePersonRepository();
  const person = await people.create({
    userId: 'user1',
    name: 'سارا',
    birthMonth: 7,
    birthDay: 18,
    birthYear: null,
    interests: ['گیم', 'قهوه'],
  });

  return {
    service: new GiftService(new FakeGiftRepository(), new PersonService(people)),
    people,
    personId: person.id,
  };
}

describe('GiftService', () => {
  describe('overview', () => {
    it('returns ideas derived from the person interests', async () => {
      const { service, personId } = await setup();

      const overview = await service.getOverview('user1', personId);

      expect(overview.person.name).toBe('سارا');
      expect(overview.wishlist).toEqual([]);
      expect(overview.history).toEqual([]);
      expect(overview.budget).toBeNull();
      expect(overview.ideas.map((idea) => idea.title)).toEqual(
        expect.arrayContaining(['گیفت کارت فروشگاه بازی']),
      );
    });

    it('will not read another user person', async () => {
      const { service, personId } = await setup();

      await expect(service.getOverview('user2', personId)).rejects.toThrow();
    });
  });

  describe('wishlist', () => {
    it('adds and removes an item, scoped to the owner', async () => {
      const { service, personId } = await setup();

      const added = await service.addWishlist('user1', personId, {
        title: 'کتاب',
        price: 500_000,
      });
      expect(added.wishlist).toHaveLength(1);
      expect(added.wishlist[0]).toMatchObject({ title: 'کتاب', price: 500_000 });

      const itemId = added.wishlist[0]!.id;
      await expect(service.removeWishlist('user2', personId, itemId)).rejects.toThrow();
      expect((await service.getOverview('user1', personId)).wishlist).toHaveLength(1);

      const removed = await service.removeWishlist('user1', personId, itemId);
      expect(removed.wishlist).toEqual([]);
    });

    it('rejects an empty title and a negative price', async () => {
      const { service, personId } = await setup();

      await expect(service.addWishlist('user1', personId, { title: '  ' })).rejects.toThrow(
        ValidationError,
      );
      await expect(
        service.addWishlist('user1', personId, { title: 'کتاب', price: -1 }),
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('gift history', () => {
    it('records the title, year and notes', async () => {
      const { service, personId } = await setup();

      const overview = await service.addGift('user1', personId, {
        title: 'کتاب',
        year: 1404,
        notes: 'دوست داشت',
      });

      expect(overview.history[0]).toMatchObject({
        title: 'کتاب',
        year: 1404,
        notes: 'دوست داشت',
      });
    });

    it('rejects a year outside the Jalali range', async () => {
      const { service, personId } = await setup();

      await expect(
        service.addGift('user1', personId, { title: 'کتاب', year: 900 }),
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('budget', () => {
    it('stores a range and clears it', async () => {
      const { service, personId } = await setup();

      const withRange = await service.setBudget('user1', personId, {
        min: 500_000,
        max: 2_000_000,
      });
      expect(withRange.budget).toMatchObject({ min: 500_000, max: 2_000_000 });

      const cleared = await service.setBudget('user1', personId, { min: null, max: null });
      expect(cleared.budget).toBeNull();
    });

    it('refuses a minimum above the maximum', async () => {
      const { service, personId } = await setup();

      await expect(
        service.setBudget('user1', personId, { min: 2_000_000, max: 500_000 }),
      ).rejects.toThrow(ValidationError);
    });
  });
});

describe('suggestGifts', () => {
  it('matches interests regardless of Arabic/Persian spelling', () => {
    const ideas = suggestGifts(['كتاب']);

    expect(ideas.map((idea) => idea.title)).toContain('کتاب چاپی');
  });

  it('falls back to generic ideas when interests do not match', () => {
    const ideas = suggestGifts(['چیز نامعلوم']);

    expect(ideas.length).toBeGreaterThan(0);
    expect(ideas.map((idea) => idea.title)).toContain('کارت هدیه');
  });

  it('never returns more than the requested number', () => {
    expect(suggestGifts(['گیم', 'کتاب', 'موسیقی', 'سفر'], 3)).toHaveLength(3);
  });
});
