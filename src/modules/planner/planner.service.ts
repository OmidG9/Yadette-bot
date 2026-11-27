import {
  MAX_CHECKLIST_TASKS,
  MAX_IMPORTANT_DATES,
  MAX_PLANNER_TITLE_LENGTH,
} from '../../shared/constants/index.js';
import { NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { cleanText, truncate } from '../../shared/utils/text.js';
import { civilToDayNumber, jalaliToCivil, type JalaliDate } from '../../shared/utils/date.js';
import {
  isValidBirthdayRule,
  nextOccurrence,
  type BirthdayRule,
} from '../birthdays/birthday.calc.js';
import type { PersonService } from '../people/person.service.js';
import type {
  AddImportantDateInput,
  ChecklistOverview,
  ChecklistTaskRecord,
  ImportantDateEntry,
  ImportantDateRecord,
  ImportantDatesOverview,
  PlannerRepository,
} from './planner.types.js';

/** §8.1 — the default birthday checklist a user can seed with one tap. */
export const DEFAULT_CHECKLIST = [
  'انتخاب کادو',
  'خرید کادو',
  'خرید کیک',
  'هماهنگی دوستان',
  'نوشتن پیام',
  'رزرو رستوران',
];

/**
 * Phase 6 — birthday planner: per-person checklist (§8.1/8.2) and important
 * dates beyond the birthday (§8.3/8.4).
 *
 * Ownership is always checked through `PersonService` before a repository call,
 * so a user can never read or toggle somebody else's task. Occurrence math is
 * delegated to the battle-tested birthday calculator: an important date is the
 * same (month, day) recurrence rule as a birthday.
 */
export class PlannerService {
  constructor(
    private readonly planner: PlannerRepository,
    private readonly people: PersonService,
  ) {}

  // --- Checklist ------------------------------------------------------------

  async getChecklist(userId: string, personId: string): Promise<ChecklistOverview> {
    const person = await this.people.getForUser(userId, personId);
    const items = await this.planner.listTasks(person.id);
    return {
      person,
      items,
      doneCount: items.filter((item) => item.done).length,
      total: items.length,
    };
  }

  async addTask(userId: string, personId: string, rawTitle: string): Promise<ChecklistOverview> {
    const person = await this.people.getForUser(userId, personId);
    const title = requiredTitle(rawTitle);

    const count = await this.planner.countTasks(person.id);
    if (count >= MAX_CHECKLIST_TASKS) {
      throw new ValidationError('Checklist is full', { personId });
    }

    await this.planner.addTask(person.id, title, count);
    return this.getChecklist(userId, personId);
  }

  /** One tap that fills the six-step template from §8.1. */
  async seedTemplate(userId: string, personId: string): Promise<ChecklistOverview> {
    const person = await this.people.getForUser(userId, personId);
    if ((await this.planner.countTasks(person.id)) > 0) {
      throw new ValidationError('Checklist is not empty', { personId });
    }

    await this.planner.addTasks(person.id, DEFAULT_CHECKLIST);
    return this.getChecklist(userId, personId);
  }

  async toggleTask(userId: string, taskId: string): Promise<ChecklistOverview> {
    const task = await this.requireTask(userId, taskId);
    await this.planner.setDone(task.id, !task.done);
    return this.getChecklist(userId, task.personId);
  }

  /** 1-based index, matching the numbered list shown to the user. */
  async removeTaskByIndex(
    userId: string,
    personId: string,
    index: number,
  ): Promise<ChecklistOverview> {
    const person = await this.people.getForUser(userId, personId);
    const items = await this.planner.listTasks(person.id);
    const item = items[index - 1];
    if (!item) throw new NotFoundError('Checklist task', { personId, index });

    await this.planner.removeTask(item.id);
    return this.getChecklist(userId, personId);
  }

  // --- Important dates ------------------------------------------------------

  async getDates(
    userId: string,
    personId: string,
    today: JalaliDate,
  ): Promise<ImportantDatesOverview> {
    const person = await this.people.getForUser(userId, personId);
    const records = await this.planner.listDates(person.id);
    const entries = records
      .map((record) => entryFor(record, today))
      .sort(
        (left, right) => Number(left.past) - Number(right.past) || left.daysUntil - right.daysUntil,
      );

    return { person, entries };
  }

  async addDate(
    userId: string,
    personId: string,
    input: AddImportantDateInput,
    today: JalaliDate,
  ): Promise<ImportantDatesOverview> {
    const person = await this.people.getForUser(userId, personId);

    const rule: BirthdayRule = { month: input.month, day: input.day, year: input.year };
    if (!isValidBirthdayRule(rule)) throw new ValidationError('Invalid important date');

    if (input.recurrence === 'NONE' && input.year === null) {
      throw new ValidationError('One-time important dates need a year');
    }

    const title = input.type === 'CUSTOM' ? requiredTitle(input.title ?? '') : null;

    if ((await this.planner.countDates(person.id)) >= MAX_IMPORTANT_DATES) {
      throw new ValidationError('Important dates are full', { personId });
    }

    await this.planner.addDate(person.id, { ...input, title });
    return this.getDates(userId, personId, today);
  }

  async removeDateByIndex(
    userId: string,
    personId: string,
    index: number,
    today: JalaliDate,
  ): Promise<ImportantDatesOverview> {
    const person = await this.people.getForUser(userId, personId);
    const records = await this.planner.listDates(person.id);
    const record = records[index - 1];
    if (!record) throw new NotFoundError('Important date', { personId, index });

    await this.planner.removeDate(record.id);
    return this.getDates(userId, personId, today);
  }

  private async requireTask(userId: string, taskId: string): Promise<ChecklistTaskRecord> {
    const task = await this.planner.findTask(taskId);
    if (!task) throw new NotFoundError('Checklist task', { taskId });
    // Verifies the task's person belongs to this user.
    await this.people.getForUser(userId, task.personId);
    return task;
  }
}

/** Resolves the next occurrence of one important date. */
function entryFor(record: ImportantDateRecord, today: JalaliDate): ImportantDateEntry {
  if (record.recurrence === 'YEARLY') {
    const occurrence = nextOccurrence({ month: record.month, day: record.day, year: null }, today);
    return {
      record,
      daysUntil: occurrence.daysUntil,
      jalaliYear: occurrence.jalaliYear,
      years: record.year === null ? null : occurrence.jalaliYear - record.year,
      past: false,
    };
  }

  // One-time: the stored year is the only occurrence. Without a year (defensive;
  // validation requires one) fall back to "today" so the entry still renders.
  if (record.year === null) {
    return { record, daysUntil: 0, jalaliYear: today.jy, years: null, past: false };
  }

  const jalali = { jy: record.year, jm: record.month, jd: record.day };
  const daysUntil =
    civilToDayNumber(jalaliToCivil(jalali)) - civilToDayNumber(jalaliToCivil(today));
  return { record, daysUntil, jalaliYear: record.year, years: null, past: daysUntil < 0 };
}

function requiredTitle(raw: string): string {
  const value = truncate(cleanText(raw), MAX_PLANNER_TITLE_LENGTH);
  if (!value) throw new ValidationError('Planner title is required');
  return value;
}
