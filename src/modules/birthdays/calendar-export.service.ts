import type { PersonRepository } from '../people/person.types.js';
import type { UserRepository } from '../users/user.types.js';
import { buildCalendarFile, calendarFilename } from './ics.js';

export interface CalendarExport {
  filename: string;
  content: string;
  people: number;
}

export class CalendarExportService {
  constructor(
    private readonly people: PersonRepository,
    private readonly users: UserRepository,
  ) {}

  async exportForUser(userId: string, now: Date = new Date()): Promise<CalendarExport | null> {
    const user = await this.users.findById(userId);
    if (!user) return null;

    const people = await this.people.findAllForUser(userId);
    return {
      filename: calendarFilename(now),
      content: buildCalendarFile(people, user.timezone, now),
      people: people.length,
    };
  }
}
