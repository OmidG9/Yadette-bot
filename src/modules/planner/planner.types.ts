import type { PersonWithReminders } from '../people/person.types.js';

/** Phase 6 — the fixed kinds of an important date (§8.3). */
export type ImportantDateType = 'ANNIVERSARY' | 'WEDDING' | 'FRIENDSHIP' | 'CUSTOM';

/** Phase 6 — yearly by default; `NONE` is a one-time event (§8.4). */
export type ImportantDateRecurrence = 'YEARLY' | 'NONE';

export interface ChecklistTaskRecord {
  id: string;
  personId: string;
  title: string;
  done: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChecklistOverview {
  person: PersonWithReminders;
  items: ChecklistTaskRecord[];
  doneCount: number;
  total: number;
}

export interface ImportantDateRecord {
  id: string;
  personId: string;
  type: ImportantDateType;
  title: string | null;
  month: number;
  day: number;
  year: number | null;
  recurrence: ImportantDateRecurrence;
  createdAt: Date;
  updatedAt: Date;
}

/** One important date plus its resolved next occurrence. */
export interface ImportantDateEntry {
  record: ImportantDateRecord;
  /** Days until the next occurrence (0 = today). */
  daysUntil: number;
  /** Jalali year of the next occurrence (for yearly events). */
  jalaliYear: number;
  /** Years since `record.year` at the next occurrence; null when unknown. */
  years: number | null;
  /** A one-time event whose date has already passed. */
  past: boolean;
}

export interface ImportantDatesOverview {
  person: PersonWithReminders;
  entries: ImportantDateEntry[];
}

export interface AddImportantDateInput {
  type: ImportantDateType;
  title: string | null;
  month: number;
  day: number;
  year: number | null;
  recurrence: ImportantDateRecurrence;
}

/**
 * Persistence boundary for the planner module. Everything is scoped by
 * `personId`; the service verifies ownership before each call, like the gift
 * and people modules.
 */
export interface PlannerRepository {
  listTasks(personId: string): Promise<ChecklistTaskRecord[]>;
  countTasks(personId: string): Promise<number>;
  addTask(personId: string, title: string, sortOrder: number): Promise<ChecklistTaskRecord>;
  /** Seeds the default template in one call, preserving order. */
  addTasks(personId: string, titles: string[]): Promise<ChecklistTaskRecord[]>;
  findTask(taskId: string): Promise<ChecklistTaskRecord | null>;
  setDone(taskId: string, done: boolean): Promise<ChecklistTaskRecord>;
  removeTask(taskId: string): Promise<boolean>;

  listDates(personId: string): Promise<ImportantDateRecord[]>;
  countDates(personId: string): Promise<number>;
  addDate(personId: string, input: AddImportantDateInput): Promise<ImportantDateRecord>;
  findDate(dateId: string): Promise<ImportantDateRecord | null>;
  removeDate(dateId: string): Promise<boolean>;
}
