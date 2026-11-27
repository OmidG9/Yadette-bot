import type { ChecklistTask, ImportantDate, PrismaClient } from '@prisma/client';
import type {
  AddImportantDateInput,
  ChecklistTaskRecord,
  ImportantDateRecord,
  PlannerRepository,
} from './planner.types.js';

function toTask(row: ChecklistTask): ChecklistTaskRecord {
  return {
    id: row.id,
    personId: row.personId,
    title: row.title,
    done: row.done,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toDate(row: ImportantDate): ImportantDateRecord {
  return {
    id: row.id,
    personId: row.personId,
    type: row.type,
    title: row.title,
    month: row.month,
    day: row.day,
    year: row.year,
    recurrence: row.recurrence,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaPlannerRepository implements PlannerRepository {
  constructor(private readonly db: PrismaClient) {}

  async listTasks(personId: string): Promise<ChecklistTaskRecord[]> {
    const rows = await this.db.checklistTask.findMany({
      where: { personId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toTask);
  }

  async countTasks(personId: string): Promise<number> {
    return this.db.checklistTask.count({ where: { personId } });
  }

  async addTask(personId: string, title: string, sortOrder: number): Promise<ChecklistTaskRecord> {
    const row = await this.db.checklistTask.create({
      data: { personId, title, sortOrder },
    });
    return toTask(row);
  }

  async addTasks(personId: string, titles: string[]): Promise<ChecklistTaskRecord[]> {
    const rows = await this.db.$transaction(
      titles.map((title, index) =>
        this.db.checklistTask.create({ data: { personId, title, sortOrder: index } }),
      ),
    );
    return rows.map(toTask);
  }

  async findTask(taskId: string): Promise<ChecklistTaskRecord | null> {
    const row = await this.db.checklistTask.findUnique({ where: { id: taskId } });
    return row ? toTask(row) : null;
  }

  async setDone(taskId: string, done: boolean): Promise<ChecklistTaskRecord> {
    const row = await this.db.checklistTask.update({ where: { id: taskId }, data: { done } });
    return toTask(row);
  }

  async removeTask(taskId: string): Promise<boolean> {
    const result = await this.db.checklistTask.deleteMany({ where: { id: taskId } });
    return result.count > 0;
  }

  async listDates(personId: string): Promise<ImportantDateRecord[]> {
    const rows = await this.db.importantDate.findMany({
      where: { personId },
      orderBy: [{ month: 'asc' }, { day: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toDate);
  }

  async countDates(personId: string): Promise<number> {
    return this.db.importantDate.count({ where: { personId } });
  }

  async addDate(personId: string, input: AddImportantDateInput): Promise<ImportantDateRecord> {
    const row = await this.db.importantDate.create({
      data: {
        personId,
        type: input.type,
        title: input.title,
        month: input.month,
        day: input.day,
        year: input.year,
        recurrence: input.recurrence,
      },
    });
    return toDate(row);
  }

  async findDate(dateId: string): Promise<ImportantDateRecord | null> {
    const row = await this.db.importantDate.findUnique({ where: { id: dateId } });
    return row ? toDate(row) : null;
  }

  async removeDate(dateId: string): Promise<boolean> {
    const result = await this.db.importantDate.deleteMany({ where: { id: dateId } });
    return result.count > 0;
  }
}
