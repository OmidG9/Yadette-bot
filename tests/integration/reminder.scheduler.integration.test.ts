import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { dueTargetsFor, todayFor } from '../../src/modules/birthdays/birthday.calc.js';
import {
  db,
  disconnectTestDatabase,
  repositories,
  resetDatabase,
  seedPerson,
  seedUser,
} from './helpers/database.js';

const { users, persons, reminders } = repositories();

afterAll(disconnectTestDatabase);
beforeEach(resetDatabase);

/** Mehr 18 1405 in Tehran. */
const NOW = new Date('2026-10-10T06:00:00.000Z');

describe('PrismaReminderRepository — scheduler-scale queries', () => {
  it('returns only the reminders due today, in one timezone', async () => {
    const tehran = await seedUser(users, { timezone: 'Asia/Tehran' });
    const utc = await seedUser(users, { timezone: 'UTC' });

    await seedPerson(persons, tehran.id, {
      name: 'امروز',
      birthMonth: 7,
      birthDay: 18,
      reminderDays: [0],
    });
    await seedPerson(persons, utc.id, {
      name: 'کاربر UTC',
      birthMonth: 7,
      birthDay: 18,
      reminderDays: [0],
    });
    await seedPerson(persons, tehran.id, {
      name: 'بعداً',
      birthMonth: 8,
      birthDay: 1,
      reminderDays: [0],
    });

    const targets = dueTargetsFor(todayFor('Asia/Tehran', NOW), [7, 3, 1, 0]);
    const candidates = await reminders.findDueCandidates('Asia/Tehran', targets);

    expect(candidates.map((candidate) => candidate.person.name)).toEqual(['امروز']);
    expect(candidates[0]?.user.timezone).toBe('Asia/Tehran');
  });

  it('matches Esfand 30 on Esfand 29 in a common year', async () => {
    const user = await seedUser(users);
    await seedPerson(persons, user.id, {
      name: 'اسفندی',
      birthMonth: 12,
      birthDay: 30,
      reminderDays: [1],
    });

    // Esfand 29 1404 is observed for a stored Esfand 30.
    const candidate = await reminders.findDueCandidates('Asia/Tehran', [
      { month: 12, day: 29, daysBefore: 1, birthdayYear: 1404, birthDays: [29, 30] },
    ]);
    expect(candidate).toHaveLength(1);

    // A leap year's Esfand 29 must not claim the 30th.
    const leapOnly = await reminders.findDueCandidates('Asia/Tehran', [
      { month: 12, day: 29, daysBefore: 1, birthdayYear: 1403, birthDays: [29] },
    ]);
    expect(leapOnly).toHaveLength(0);
  });

  it('skips deleted people and disabled reminders', async () => {
    const user = await seedUser(users);
    const deleted = await seedPerson(persons, user.id, {
      name: 'حذف‌شده',
      birthMonth: 7,
      birthDay: 18,
      reminderDays: [0],
    });
    const disabled = await seedPerson(persons, user.id, {
      name: 'خاموش',
      birthMonth: 7,
      birthDay: 18,
      reminderDays: [0],
    });

    await persons.softDelete(deleted.id, user.id);
    const [reminder] = await reminders.findForPerson(disabled.id, user.id);
    await reminders.setEnabled(reminder!.id, disabled.id, user.id, false);

    const targets = dueTargetsFor(todayFor('Asia/Tehran', NOW), [0]);
    expect(await reminders.findDueCandidates('Asia/Tehran', targets)).toEqual([]);
  });

  it('batches handled slot keys for many users and only the relevant years', async () => {
    const first = await seedUser(users);
    const second = await seedUser(users);
    const person = await seedPerson(persons, first.id);

    await db.notificationLog.createMany({
      data: [
        { userId: first.id, personId: person.id, birthdayYear: 1405, daysBefore: 0 },
        { userId: first.id, personId: person.id, birthdayYear: 1390, daysBefore: 0 },
        { userId: second.id, personId: person.id, birthdayYear: 1405, daysBefore: 3 },
      ],
    });

    const keys = await reminders.findHandledSlotKeysForUsers([first.id, second.id], [1405, 1406]);

    expect(keys.get(first.id)).toEqual(new Set([`${person.id}:1405:0`]));
    expect(keys.get(second.id)).toEqual(new Set([`${person.id}:1405:3`]));
    // The year filter is what stops the history from growing forever.
    expect(keys.get(first.id)?.has(`${person.id}:1390:0`)).toBe(false);
  });

  it('reports which person/offset pairs are still enabled', async () => {
    const user = await seedUser(users);
    const person = await seedPerson(persons, user.id, { reminderDays: [7, 0] });
    const rows = await reminders.findForPerson(person.id, user.id);
    const seven = rows.find((row) => row.daysBefore === 7)!;
    await reminders.setEnabled(seven.id, person.id, user.id, false);

    const keys = await reminders.findEnabledSlotKeysForUsers([user.id]);
    expect(keys).toEqual(new Set([`${person.id}:0`]));
  });

  it('purges logs and snoozes when the person is deleted', async () => {
    const user = await seedUser(users);
    const person = await seedPerson(persons, user.id, { reminderDays: [0] });

    await db.notificationLog.create({
      data: { userId: user.id, personId: person.id, birthdayYear: 1405, daysBefore: 0 },
    });
    await db.snooze.create({
      data: {
        userId: user.id,
        personId: person.id,
        birthdayYear: 1405,
        daysBefore: 0,
        deliverAt: new Date(Date.now() - 1000),
      },
    });

    expect(await reminders.deleteForPerson(person.id)).toBe(1);
    expect(await db.reminder.count({ where: { personId: person.id } })).toBe(0);
    expect(await db.notificationLog.count({ where: { personId: person.id } })).toBe(0);
    expect(await db.snooze.count({ where: { personId: person.id } })).toBe(0);
  });

  it('resets delivery history for one person only', async () => {
    const user = await seedUser(users);
    const edited = await seedPerson(persons, user.id, { name: 'ویرایش‌شده' });
    const untouched = await seedPerson(persons, user.id, { name: 'دست‌نخورده' });

    await db.notificationLog.createMany({
      data: [
        { userId: user.id, personId: edited.id, birthdayYear: 1405, daysBefore: 0 },
        { userId: user.id, personId: untouched.id, birthdayYear: 1405, daysBefore: 0 },
      ],
    });

    await reminders.resetDeliveryStateForPerson(edited.id, user.id);

    expect(await db.notificationLog.count({ where: { personId: edited.id } })).toBe(0);
    expect(await db.notificationLog.count({ where: { personId: untouched.id } })).toBe(1);
  });
});

describe('PrismaUserRepository — scheduler timezones', () => {
  it('returns each timezone once, and only for users with reminders on', async () => {
    const first = await seedUser(users, { timezone: 'Asia/Tehran' });
    await seedUser(users, { timezone: 'Asia/Tehran' });
    await seedUser(users, { timezone: 'UTC' });
    const disabled = await seedUser(users, { timezone: 'Europe/Berlin' });
    await users.updateSettings(disabled.id, { reminderEnabled: false });

    const timezones = await users.findReminderTimezones();

    expect(timezones.sort()).toEqual(['Asia/Tehran', 'UTC']);
    expect(first.id).toBeTruthy();
  });
});
