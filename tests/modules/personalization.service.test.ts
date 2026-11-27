import { describe, expect, it } from 'vitest';
import { PersonService } from '../../src/modules/people/person.service.js';
import { GiftService } from '../../src/modules/gifts/gift.service.js';
import {
  PersonalizationService,
  isSimilarTitle,
} from '../../src/modules/personalization/personalization.service.js';
import { FakePersonRepository } from '../helpers/fake-person.repository.js';
import { FakeGiftRepository } from '../helpers/fake-gift.repository.js';
import { FakePersonalizationRepository } from '../helpers/fake-personalization.repository.js';

async function setup(): Promise<{
  service: PersonalizationService;
  people: FakePersonRepository;
  personalization: FakePersonalizationRepository;
  giftService: GiftService;
  personId: string;
}> {
  const people = new FakePersonRepository();
  const personalization = new FakePersonalizationRepository();
  const person = await people.create({
    userId: 'user1',
    name: 'سارا',
    birthMonth: 7,
    birthDay: 18,
    birthYear: null,
    interests: ['گیم'],
  });

  const personService = new PersonService(people, undefined, undefined, personalization);
  const giftService = new GiftService(new FakeGiftRepository(), personService);
  const service = new PersonalizationService(personalization, personService, giftService);

  return { service, people, personalization, giftService, personId: person.id };
}

describe('isSimilarTitle', () => {
  it('matches shared meaningful tokens', () => {
    expect(isSimilarTitle('هدفون بلوتوثی', 'هدفون سونی')).toBe(true);
    expect(isSimilarTitle('کتاب پایتون', 'کتاب جدید پایتون')).toBe(true);
    expect(isSimilarTitle('کیف چرم', 'کوله پشتی')).toBe(false); // no shared token of 3+
  });

  it('matches containment regardless of direction', () => {
    expect(isSimilarTitle('کنسول بازی', 'کنسول')).toBe(true);
    expect(isSimilarTitle('عطر', 'عطر زنانه')).toBe(true);
  });

  it('ignores case and whitespace', () => {
    expect(isSimilarTitle('  گوشی   سامسونگ ', 'گوشی سامسونگ')).toBe(true);
  });
});

describe('PersonalizationService history', () => {
  it('groups gifts by year, newest first, with unknown years last', async () => {
    const { service, giftService, personId } = await setup();

    await giftService.addGift('user1', personId, { title: 'هدفون', year: 1403, notes: null });
    await giftService.addGift('user1', personId, { title: 'کیف', year: 1404, notes: 'چرم' });
    await giftService.addGift('user1', personId, { title: 'ساعت', year: null, notes: null });

    const history = await service.getHistory('user1', personId);

    expect(history.years.map((group) => group.year)).toEqual([1404, 1403]);
    expect(history.years[0]?.gifts[0]?.title).toBe('کیف');
    expect(history.unknownYearGifts.map((gift) => gift.title)).toEqual(['ساعت']);
    expect(history.budget).toBeNull();
  });

  it('lists the interest timeline recorded through the people module', async () => {
    const people = new FakePersonRepository();
    const repo = new FakePersonalizationRepository();
    const person = await people.create({
      userId: 'user1',
      name: 'علی',
      birthMonth: 2,
      birthDay: 3,
      birthYear: null,
      interests: ['گیم'],
    });
    const personService = new PersonService(people, undefined, undefined, repo);
    const giftService = new GiftService(new FakeGiftRepository(), personService);
    const service = new PersonalizationService(repo, personService, giftService);

    await personService.addInterests('user1', person.id, 'عکاسی');
    const gameInterest = person.interests.find((item) => item.title === 'گیم');
    await personService.removeInterest('user1', person.id, gameInterest!.id);
    await personService.replaceInterests('user1', person.id, 'عکاسی، فوتبال');

    const history = await service.getHistory('user1', person.id);

    expect(history.changes).toHaveLength(3);
    expect(history.changes[0]?.added).toContain('فوتبال');
    expect(history.changes[0]?.removed).toHaveLength(0);
    expect(history.changes[1]?.removed).toEqual(['گیم']);
    expect(history.changes[2]?.added).toEqual(['عکاسی']);
  });

  it('refuses to read another user person', async () => {
    const { service, personId } = await setup();

    await expect(service.getHistory('user2', personId)).rejects.toThrow();
    await expect(service.similarGifts('user2', personId, 'هدفون')).rejects.toThrow();
  });
});

describe('PersonalizationService gift avoidance', () => {
  it('returns similar past gifts but never the exact same title', async () => {
    const { service, personalization, personId } = await setup();

    personalization.addGiftTitle(personId, 'هدفون سونی');
    personalization.addGiftTitle(personId, 'هدفون');

    const similar = await service.similarGifts('user1', personId, 'هدفون بلوتوثی');
    expect(similar).toContain('هدفون سونی');
    expect(similar).toContain('هدفون');

    // The exact same title is a deliberate re-gift and is never flagged.
    const exact = await service.similarGifts('user1', personId, 'هدفون');
    expect(exact).toContain('هدفون سونی');
    expect(exact).not.toContain('هدفون');
  });
});
