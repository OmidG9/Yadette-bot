import type {
  AddImportantDateInput,
  ChecklistTaskRecord,
  ImportantDateRecord,
  PlannerRepository,
} from '../../src/modules/planner/planner.types.js';

export class FakePlannerRepository implements PlannerRepository {
  private tasks = new Map<string, ChecklistTaskRecord>();
  private dates = new Map<string, ImportantDateRecord>();
  private sequence = 0;

  async listTasks(personId: string): Promise<ChecklistTaskRecord[]> {
    return [...this.tasks.values()]
      .filter((task) => task.personId === personId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime())
      .map((task) => ({ ...task }));
  }

  async countTasks(personId: string): Promise<number> {
    return [...this.tasks.values()].filter((task) => task.personId === personId).length;
  }

  async addTask(personId: string, title: string, sortOrder: number): Promise<ChecklistTaskRecord> {
    this.sequence += 1;
    const task: ChecklistTaskRecord = {
      id: `task${this.sequence}`,
      personId,
      title,
      done: false,
      sortOrder,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.tasks.set(task.id, task);
    return { ...task };
  }

  async addTasks(personId: string, titles: string[]): Promise<ChecklistTaskRecord[]> {
    const rows: ChecklistTaskRecord[] = [];
    for (const [index, title] of titles.entries()) {
      rows.push(await this.addTask(personId, title, index));
    }
    return rows;
  }

  async findTask(taskId: string): Promise<ChecklistTaskRecord | null> {
    const task = this.tasks.get(taskId);
    return task ? { ...task } : null;
  }

  async setDone(taskId: string, done: boolean): Promise<ChecklistTaskRecord> {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error('Task not found');
    task.done = done;
    task.updatedAt = new Date();
    return { ...task };
  }

  async removeTask(taskId: string): Promise<boolean> {
    return this.tasks.delete(taskId);
  }

  async listDates(personId: string): Promise<ImportantDateRecord[]> {
    return [...this.dates.values()]
      .filter((date) => date.personId === personId)
      .sort(
        (a, b) =>
          a.month - b.month || a.day - b.day || a.createdAt.getTime() - b.createdAt.getTime(),
      )
      .map((date) => ({ ...date }));
  }

  async countDates(personId: string): Promise<number> {
    return [...this.dates.values()].filter((date) => date.personId === personId).length;
  }

  async addDate(personId: string, input: AddImportantDateInput): Promise<ImportantDateRecord> {
    this.sequence += 1;
    const date: ImportantDateRecord = {
      id: `date${this.sequence}`,
      personId,
      type: input.type,
      title: input.title,
      month: input.month,
      day: input.day,
      year: input.year,
      recurrence: input.recurrence,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.dates.set(date.id, date);
    return { ...date };
  }

  async findDate(dateId: string): Promise<ImportantDateRecord | null> {
    const date = this.dates.get(dateId);
    return date ? { ...date } : null;
  }

  async removeDate(dateId: string): Promise<boolean> {
    return this.dates.delete(dateId);
  }
}
