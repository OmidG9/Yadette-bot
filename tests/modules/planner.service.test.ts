import { describe, expect, it } from 'vitest';
import { PersonService } from '../../src/modules/people/person.service.js';
import { PlannerService, DEFAULT_CHECKLIST } from '../../src/modules/planner/planner.service.js';
import { FakePersonRepository } from '../helpers/fake-person.repository.js';
import { FakePlannerRepository } from '../helpers/fake-planner.repository.js';
import type { JalaliDate } from '../../src/shared/utils/date.js';

const TODAY: JalaliDate = { jy: 1405, jm: 7, jd: 1 };

async function setup(): Promise<{
  service: PlannerService;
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
    interests: [],
  });
  const service = new PlannerService(new FakePlannerRepository(), new PersonService(people));
  return { service, people, personId: person.id };
}

describe('PlannerService checklist', () => {
  it('seeds the §8.1 template exactly once and toggles tasks', async () => {
    const { service, personId } = await setup();

    const seeded = await service.seedTemplate('user1', personId);
    expect(seeded.items.map((item) => item.title)).toEqual(DEFAULT_CHECKLIST);
    expect(seeded.doneCount).toBe(0);
    expect(seeded.total).toBe(6);

    await expect(service.seedTemplate('user1', personId)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    const toggled = await service.toggleTask('user1', seeded.items[0]!.id);
    expect(toggled.doneCount).toBe(1);
    expect(toggled.items[0]?.done).toBe(true);

    const toggledBack = await service.toggleTask('user1', seeded.items[0]!.id);
    expect(toggledBack.doneCount).toBe(0);
  });

  it('adds and removes tasks by their 1-based index', async () => {
    const { service, personId } = await setup();

    await service.addTask('user1', personId, 'خرید کیک');
    const added = await service.addTask('user1', personId, 'رزرو رستوران');

    expect(added.items.map((item) => item.title)).toEqual(['خرید کیک', 'رزرو رستوران']);

    const removed = await service.removeTaskByIndex('user1', personId, 1);
    expect(removed.items.map((item) => item.title)).toEqual(['رزرو رستوران']);

    await expect(service.removeTaskByIndex('user1', personId, 5)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('refuses to touch another user person', async () => {
    const { service, personId } = await setup();

    await expect(service.getChecklist('user2', personId)).rejects.toThrow();
    await expect(service.addTask('user2', personId, 'کار')).rejects.toThrow();
  });
});

describe('PlannerService important dates', () => {
  it('resolves yearly occurrences and counts years since the start year', async () => {
    const { service, personId } = await setup();

    const overview = await service.addDate(
      'user1',
      personId,
      {
        type: 'WEDDING',
        title: null,
        month: 7,
        day: 18,
        year: 1390,
        recurrence: 'YEARLY',
      },
      TODAY,
    );

    const entry = overview.entries[0];
    expect(entry).toBeDefined();
    expect(entry?.daysUntil).toBe(17);
    expect(entry?.years).toBe(15);
    expect(entry?.past).toBe(false);
  });

  it('marks a one-time date in the past and sorts it last', async () => {
    const { service, personId } = await setup();

    const overview = await service.addDate(
      'user1',
      personId,
      {
        type: 'CUSTOM',
        title: 'جشن خانه',
        month: 1,
        day: 1,
        year: 1400,
        recurrence: 'NONE',
      },
      TODAY,
    );

    expect(overview.entries[0]?.past).toBe(true);
    expect(overview.entries[0]?.daysUntil).toBeLessThan(0);
  });

  it('requires a label for custom events and a year for one-time events', async () => {
    const { service, personId } = await setup();

    await expect(
      service.addDate(
        'user1',
        personId,
        {
          type: 'CUSTOM',
          title: null,
          month: 2,
          day: 3,
          year: null,
          recurrence: 'YEARLY',
        },
        TODAY,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    await expect(
      service.addDate(
        'user1',
        personId,
        {
          type: 'WEDDING',
          title: null,
          month: 2,
          day: 3,
          year: null,
          recurrence: 'NONE',
        },
        TODAY,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('removes dates by their 1-based index', async () => {
    const { service, personId } = await setup();

    await service.addDate(
      'user1',
      personId,
      {
        type: 'ANNIVERSARY',
        title: null,
        month: 3,
        day: 4,
        year: null,
        recurrence: 'YEARLY',
      },
      TODAY,
    );
    await service.addDate(
      'user1',
      personId,
      {
        type: 'FRIENDSHIP',
        title: null,
        month: 5,
        day: 6,
        year: 1401,
        recurrence: 'YEARLY',
      },
      TODAY,
    );

    const overview = await service.removeDateByIndex('user1', personId, 1, TODAY);
    expect(overview.entries).toHaveLength(1);
    expect(overview.entries[0]?.record.type).toBe('FRIENDSHIP');
  });
});
