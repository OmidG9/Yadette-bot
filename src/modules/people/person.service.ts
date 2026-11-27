import {
  ALLOWED_REMINDER_DAYS,
  DEFAULT_REMINDER_DAYS,
  MAX_INTERESTS_PER_PERSON,
} from '../../shared/constants/index.js';
import { NotFoundError, PlanLimitError, ValidationError } from '../../shared/errors/index.js';
import { cleanName, cleanNotes, parseInterests } from '../../shared/utils/text.js';
import { isValidBirthdayRule, type BirthdayRule } from '../birthdays/birthday.calc.js';
import type {
  InterestHistoryRecorder,
  InterestRecord,
  PersonRecord,
  PersonRepository,
  PersonWithReminders,
} from './person.types.js';

export interface CreatePersonRequest {
  name: string;
  birthMonth: number;
  birthDay: number;
  birthYear?: number | null;
  notes?: string | null;
  interests?: string[];
  reminderDays?: number[];
}

export interface UpdatePersonRequest {
  name?: string;
  birthMonth?: number;
  birthDay?: number;
  birthYear?: number | null;
  notes?: string | null;
}

/**
 * The one thing the people module needs from reminders: invalidating delivery
 * history when a birthday date changes.
 *
 * A narrow interface rather than the whole `ReminderRepository` keeps the
 * dependency honest — editing a name must not be able to touch a reminder.
 */
export interface DeliveryStateResetter {
  resetDeliveryStateForPerson(personId: string, userId: string): Promise<void>;
}

/** A narrow view of the billing module, so people does not import payments. */
export interface PersonLimitPolicy {
  canAddPerson(userId: string, currentCount: number): Promise<boolean>;
}

export class PersonService {
  constructor(
    private readonly people: PersonRepository,
    private readonly deliveryState?: DeliveryStateResetter,
    private readonly limits?: PersonLimitPolicy,
    private readonly interestHistory?: InterestHistoryRecorder,
  ) {}

  /**
   * Creates a person together with their interests and default reminders.
   * All inputs are validated here so Telegram handlers stay dumb.
   */
  async create(userId: string, request: CreatePersonRequest): Promise<PersonWithReminders> {
    const name = cleanName(request.name);
    if (!name) throw new ValidationError('Invalid person name');

    const rule: BirthdayRule = {
      month: request.birthMonth,
      day: request.birthDay,
      year: request.birthYear ?? null,
    };
    if (!isValidBirthdayRule(rule)) {
      throw new ValidationError('Invalid birthday', { rule });
    }

    const interests = parseInterests(request.interests?.join('،') ?? '');
    if (interests.length > MAX_INTERESTS_PER_PERSON) {
      throw new ValidationError('Too many interests');
    }

    // The flow schema already restricts offsets, but this is the service
    // boundary: a duplicate would violate the unique constraint on insert and
    // an unsupported offset would silently create a reminder nothing fires.
    const reminderDays = [...new Set(request.reminderDays ?? DEFAULT_REMINDER_DAYS)];
    if (!reminderDays.every((day) => (ALLOWED_REMINDER_DAYS as readonly number[]).includes(day))) {
      throw new ValidationError('Unsupported reminder offset', { reminderDays });
    }

    if (this.limits) {
      const currentCount = await this.people.countForUser(userId);
      if (!(await this.limits.canAddPerson(userId, currentCount))) {
        throw new PlanLimitError('Free plan person limit reached', { userId, currentCount });
      }
    }

    return this.people.create({
      userId,
      name,
      birthMonth: rule.month,
      birthDay: rule.day,
      birthYear: rule.year,
      notes: request.notes ? cleanNotes(request.notes) : null,
      interests,
      reminderDays,
    });
  }

  /** Throws `NotFoundError` when the person does not belong to the user. */
  async getForUser(userId: string, personId: string): Promise<PersonWithReminders> {
    const person = await this.people.findByIdForUser(personId, userId);
    if (!person) throw new NotFoundError('Person', { personId });
    return person;
  }

  async existsForUser(userId: string, personId: string): Promise<boolean> {
    return (await this.people.findByIdForUser(personId, userId)) !== null;
  }

  async listForUser(userId: string): Promise<PersonWithReminders[]> {
    return this.people.findAllForUser(userId);
  }

  async countForUser(userId: string): Promise<number> {
    return this.people.countForUser(userId);
  }

  async updateName(userId: string, personId: string, rawName: string): Promise<PersonRecord> {
    const name = cleanName(rawName);
    if (!name) throw new ValidationError('Invalid person name');
    return this.update(userId, personId, { name });
  }

  async updateBirthday(
    userId: string,
    personId: string,
    input: { month: number; day: number; year?: number | null },
  ): Promise<PersonRecord> {
    const current = await this.getForUser(userId, personId);
    const rule: BirthdayRule = {
      month: input.month,
      day: input.day,
      year: input.year ?? null,
    };
    if (!isValidBirthdayRule(rule)) {
      throw new ValidationError('Invalid birthday', { rule, previous: current.id });
    }

    return this.update(userId, personId, {
      birthMonth: rule.month,
      birthDay: rule.day,
      birthYear: rule.year,
    });
  }

  async updateNotes(userId: string, personId: string, rawNotes: string): Promise<PersonRecord> {
    return this.update(userId, personId, { notes: cleanNotes(rawNotes) });
  }

  async update(
    userId: string,
    personId: string,
    input: UpdatePersonRequest,
  ): Promise<PersonRecord> {
    // Ensures ownership before writing, so a foreign personId is rejected.
    const current = await this.getForUser(userId, personId);

    // The notification slot is (person, year, offset), not the date itself.
    // Without this, editing Mehr 18 to Aban 2 would leave the old year's slots
    // marked as handled and silently skip every reminder for the new date.
    // Checked here rather than only in `updateBirthday` so every service path
    // that touches the date invalidates the history. A no-op edit and a
    // `birthYear`-only change leave the slots alone: they could otherwise
    // re-open a reminder that was already sent today.
    //
    // Capture the comparison before the write: a repository is free to return
    // the same object it will mutate (`FakePersonRepository` does), so reading
    // `current` afterwards could see the new date and conclude nothing changed.
    const dateChanged =
      (input.birthMonth !== undefined && input.birthMonth !== current.birthMonth) ||
      (input.birthDay !== undefined && input.birthDay !== current.birthDay);

    // Invalidate *before* the write. If the write fails, the date is unchanged
    // and the user can retry; if the invalidation fails after a successful
    // write, the retry would see the new date as "current" and never clear the
    // stale slots, silently suppressing every reminder for the new date.
    if (dateChanged) {
      await this.deliveryState?.resetDeliveryStateForPerson(personId, userId);
    }

    return this.people.update(personId, userId, input);
  }

  async delete(userId: string, personId: string): Promise<PersonRecord> {
    const person = await this.getForUser(userId, personId);
    const deleted = await this.people.softDelete(personId, userId);
    if (!deleted) throw new NotFoundError('Person', { personId });
    return person;
  }

  // --- Interests ---------------------------------------------------------

  async addInterests(
    userId: string,
    personId: string,
    rawTitles: string,
  ): Promise<{ person: PersonWithReminders; added: string[] }> {
    const person = await this.getForUser(userId, personId);
    const titles = parseInterests(rawTitles);
    if (titles.length === 0) throw new ValidationError('No interests provided');

    const existing = new Set(person.interests.map((item) => item.title.toLocaleLowerCase('fa')));
    const fresh = titles.filter((title) => !existing.has(title.toLocaleLowerCase('fa')));
    if (fresh.length === 0) {
      return { person, added: [] };
    }

    if (person.interests.length + fresh.length > MAX_INTERESTS_PER_PERSON) {
      throw new ValidationError('Too many interests');
    }

    await this.people.addInterests(personId, fresh);
    await this.interestHistory?.recordInterestChange(person.id, fresh, []);
    return { person: await this.getForUser(userId, personId), added: fresh };
  }

  async removeInterest(
    userId: string,
    personId: string,
    interestId: string,
  ): Promise<InterestRecord> {
    const person = await this.getForUser(userId, personId);
    const interest = person.interests.find((item) => item.id === interestId);
    if (!interest) throw new NotFoundError('Interest', { interestId });
    await this.people.removeInterest(interestId, personId);
    await this.interestHistory?.recordInterestChange(person.id, [], [interest.title]);
    return interest;
  }

  async replaceInterests(
    userId: string,
    personId: string,
    rawTitles: string,
  ): Promise<PersonWithReminders> {
    const current = await this.getForUser(userId, personId);
    const titles = parseInterests(rawTitles);
    await this.people.replaceInterests(personId, titles);

    const currentTitles = current.interests.map((item) => item.title.toLocaleLowerCase('fa'));
    const nextTitles = titles.map((title) => title.toLocaleLowerCase('fa'));
    const added = titles.filter((title) => !currentTitles.includes(title.toLocaleLowerCase('fa')));
    const removed = current.interests.filter(
      (item) => !nextTitles.includes(item.title.toLocaleLowerCase('fa')),
    );
    if (added.length > 0 || removed.length > 0) {
      await this.interestHistory?.recordInterestChange(
        personId,
        added,
        removed.map((item) => item.title),
      );
    }

    return this.getForUser(userId, personId);
  }
}
