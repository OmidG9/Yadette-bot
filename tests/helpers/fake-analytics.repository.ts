import type {
  AnalyticsEventInput,
  AnalyticsReport,
  AnalyticsRepository,
} from '../../src/modules/analytics/analytics.types.js';

export class FakeAnalyticsRepository implements AnalyticsRepository {
  records: AnalyticsEventInput[] = [];
  forgotten: string[] = [];

  constructor(
    private readonly reportValue: AnalyticsReport | null = null,
    private readonly failure: Error | null = null,
  ) {}

  async record(input: AnalyticsEventInput): Promise<void> {
    if (this.failure) throw this.failure;
    this.records.push(input);
  }

  async forgetUser(userKey: string): Promise<void> {
    this.forgotten.push(userKey);
  }

  async report(): Promise<AnalyticsReport> {
    if (!this.reportValue) throw new Error('No report fixture');
    return this.reportValue;
  }
}
