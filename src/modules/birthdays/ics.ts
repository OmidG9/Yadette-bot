import { currentJalaliDate, zonedTimeToUtc, type CivilDate } from '../../shared/utils/date.js';
import { occurrenceInJalaliYear } from './birthday.calc.js';
import type { PersonWithReminders } from '../people/person.types.js';

/**
 * A phone-calendar file with real alarms.
 *
 * Telegram cannot ring a phone by itself. An `.ics` file imported into the
 * phone's calendar can: every event carries VALARMs for 7 days, 1 day and the
 * birthday morning. Events are generated for several years because a Jalali
 * birthday maps to a different Gregorian date every year; a yearly RRULE on the
 * Gregorian date would drift.
 */
const DEFAULT_YEARS = 5;

function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function utcStamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function birthdayDescription(person: PersonWithReminders): string {
  const parts: string[] = [];
  if (person.interests.length > 0) {
    parts.push(`علایق: ${person.interests.map((interest) => interest.title).join('، ')}`);
  }
  if (person.notes) parts.push(person.notes);
  return parts.join('\n');
}

function eventFor(
  person: PersonWithReminders,
  civil: CivilDate,
  timezone: string,
  generatedAt: Date,
): string {
  const start = zonedTimeToUtc(civil, timezone, 9);
  const end = new Date(start.getTime() + 60 * 60_000);
  const description = birthdayDescription(person);
  const alarm = (trigger: string): string[] => [
    'BEGIN:VALARM',
    `TRIGGER:${trigger}`,
    'ACTION:DISPLAY',
    `DESCRIPTION:🎂 ${escapeIcs(person.name)}`,
    'END:VALARM',
  ];

  return [
    'BEGIN:VEVENT',
    `UID:yadette-${person.id}-${civil.year}${civil.month}${civil.day}@yadette.local`,
    `DTSTAMP:${utcStamp(generatedAt)}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:🎂 تولد ${escapeIcs(person.name)}`,
    ...(description ? [`DESCRIPTION:${escapeIcs(description)}`] : []),
    ...alarm('-P7D'),
    ...alarm('-P1D'),
    ...alarm('PT0S'),
    'END:VEVENT',
  ].join('\r\n');
}

export function buildCalendarFile(
  people: readonly PersonWithReminders[],
  timezone: string,
  now: Date = new Date(),
  years: number = DEFAULT_YEARS,
): string {
  const today = currentJalaliDate(timezone, now);
  const events: string[] = [];

  for (const person of people) {
    const rule = { month: person.birthMonth, day: person.birthDay, year: person.birthYear };

    for (let offset = 0; offset < years; offset += 1) {
      const occurrence = occurrenceInJalaliYear(rule, today.jy + offset);
      const start = zonedTimeToUtc(occurrence.civil, timezone, 9);
      // A file imported today should not contain alarms for days already gone.
      if (start.getTime() < now.getTime() - 86_400_000) continue;
      events.push(eventFor(person, occurrence.civil, timezone, now));
    }
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Yadette//Birthday Calendar//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Yadette — تولدها',
    `X-WR-TIMEZONE:${timezone}`,
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function calendarFilename(now: Date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `yadette-${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}.ics`;
}
