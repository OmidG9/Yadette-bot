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

/**
 * RFC 5545 allows at most 75 octets per line, excluding the CRLF. Apple's
 * importer is stricter than Google's here: a long Persian name or note produced
 * one oversized line and the file could not be added to the iPhone calendar.
 */
const MAX_LINE_OCTETS = 75;

/**
 * Folds one logical line into physical lines of at most 75 UTF-8 octets.
 *
 * Iteration is by code point, never by UTF-16 unit, so a emoji or a Persian
 * letter is never split in half. Continuation lines start with one space, which
 * the reader removes again.
 */
function foldLine(line: string): string {
  const chunks: string[] = [];
  let current = '';
  let octets = 0;

  for (const character of line) {
    const size = Buffer.byteLength(character, 'utf8');

    if (octets + size > MAX_LINE_OCTETS) {
      chunks.push(current);
      current = ` ${character}`;
      octets = 1 + size;
      continue;
    }

    current += character;
    octets += size;
  }

  chunks.push(current);
  return chunks.join('\r\n');
}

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
): string[] {
  const start = zonedTimeToUtc(civil, timezone, 9);
  const end = new Date(start.getTime() + 60 * 60_000);
  const description = birthdayDescription(person);
  const alarm = (trigger: string): string[] => [
    'BEGIN:VALARM',
    `TRIGGER;RELATED=START:${trigger}`,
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
    'TRANSP:TRANSPARENT',
    ...alarm('-P7D'),
    ...alarm('-P1D'),
    ...alarm('PT0S'),
    'END:VEVENT',
  ];
}

export function buildCalendarFile(
  people: readonly PersonWithReminders[],
  timezone: string,
  now: Date = new Date(),
  years: number = DEFAULT_YEARS,
): string {
  const today = currentJalaliDate(timezone, now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Yadette//Birthday Calendar//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'NAME:Yadette — تولدها',
    'X-WR-CALNAME:Yadette — تولدها',
    'X-WR-CALDESC:تولد آدم‌های مهم — یادته',
    `X-WR-TIMEZONE:${timezone}`,
    // Only consulted by clients that subscribe to the feed; harmless on import.
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D',
  ];

  for (const person of people) {
    const rule = { month: person.birthMonth, day: person.birthDay, year: person.birthYear };

    for (let offset = 0; offset < years; offset += 1) {
      const occurrence = occurrenceInJalaliYear(rule, today.jy + offset);
      const start = zonedTimeToUtc(occurrence.civil, timezone, 9);
      // A file imported today should not contain alarms for days already gone.
      if (start.getTime() < now.getTime() - 86_400_000) continue;
      lines.push(...eventFor(person, occurrence.civil, timezone, now));
    }
  }

  lines.push('END:VCALENDAR');

  // Folding is applied last, so every logical line above stays readable.
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

export function calendarFilename(now: Date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `yadette-${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}.ics`;
}
