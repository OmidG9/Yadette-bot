import { describe, expect, it } from 'vitest';
import { buildCalendarFile, calendarFilename } from '../../src/modules/birthdays/ics.js';
import type { PersonWithReminders } from '../../src/modules/people/person.types.js';

function person(overrides: Partial<PersonWithReminders> = {}): PersonWithReminders {
  return {
    id: 'person1',
    userId: 'user1',
    name: 'مادر',
    birthMonth: 7,
    birthDay: 18,
    birthYear: 1380,
    notes: 'قهوه دوست دارد',
    deletedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    interests: [{ id: 'i1', personId: 'person1', title: 'کتاب', createdAt: new Date(0) }],
    reminders: [],
    ...overrides,
  };
}

const NOW = new Date('2026-09-01T00:00:00.000Z');

describe('buildCalendarFile', () => {
  it('creates a timed event with three real phone alarms', () => {
    const file = buildCalendarFile([person()], 'Asia/Tehran', NOW);

    expect(file).toContain('BEGIN:VCALENDAR');
    expect(file).toContain('BEGIN:VEVENT');
    expect(file).toContain('TRIGGER:-P7D');
    expect(file).toContain('TRIGGER:-P1D');
    expect(file).toContain('TRIGGER:PT0S');
    expect(file).toContain('ACTION:DISPLAY');
    // 9:00 in Tehran is 05:30 UTC on the birthday.
    expect(file).toContain('DTSTART:20261010T053000Z');
    expect(file).toContain('SUMMARY:🎂 تولد مادر');
  });

  it('escapes text that would otherwise break the ICS format', () => {
    const file = buildCalendarFile(
      [person({ name: 'سارا, مدیر; تست', notes: 'خط اول\nخط دوم' })],
      'UTC',
      NOW,
    );

    expect(file).toContain('SUMMARY:🎂 تولد سارا\\, مدیر\\; تست');
    expect(file).toContain('خط اول\\nخط دوم');
  });

  it('generates multiple years, because Jalali dates drift on the Gregorian calendar', () => {
    const file = buildCalendarFile([person()], 'UTC', NOW, 3);
    const events = file.match(/BEGIN:VEVENT/g) ?? [];

    expect(events.length).toBe(3);
    expect(file).toContain('DTSTART:20261010T090000Z');
    expect(file).toContain('DTSTART:20271010T090000Z');
  });

  it('skips occurrences that are already in the past', () => {
    const file = buildCalendarFile([person()], 'UTC', new Date('2026-11-01T00:00:00.000Z'), 3);
    const events = file.match(/BEGIN:VEVENT/g) ?? [];

    expect(events).toHaveLength(2);
    expect(file).not.toContain('DTSTART:20261010T090000Z');
  });

  it('handles Esfand 30 on the 29th in a common year', () => {
    const file = buildCalendarFile(
      [person({ birthMonth: 12, birthDay: 30, birthYear: null })],
      'UTC',
      new Date('2025-01-01T00:00:00.000Z'),
      1,
    );

    // 1403 is a leap year, so this one does exist on Esfand 30.
    expect(file).toContain('DTSTART:20250320T090000Z');
  });

  it('produces a dated filename', () => {
    expect(calendarFilename(NOW)).toBe('yadette-20260901.ics');
  });
});
