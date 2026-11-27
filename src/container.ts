import { prisma } from './database/client.js';
import { env } from './config/env.js';
import { featureFlags } from './config/feature-flags.js';
import { PrismaUserRepository } from './modules/users/user.repository.js';
import { UserService } from './modules/users/user.service.js';
import { PrismaPersonRepository } from './modules/people/person.repository.js';
import { PersonService } from './modules/people/person.service.js';
import { BirthdayService } from './modules/birthdays/birthday.service.js';
import { PrismaReminderRepository } from './modules/reminders/reminder.repository.js';
import { ReminderService } from './modules/reminders/reminder.service.js';
import { PrismaSettingsRepository } from './modules/settings/settings.repository.js';
import { SettingsService } from './modules/settings/settings.service.js';
import { HealthService, type SchedulerProbe } from './modules/health/health.service.js';
import { PrismaFlowStore } from './bot/conversations/flow.store.js';
import { PrismaBillingRepository } from './modules/billing/billing.repository.js';
import { PlanService } from './modules/billing/plan.service.js';
import { PaymentService } from './modules/billing/payment.service.js';
import { CalendarExportService } from './modules/birthdays/calendar-export.service.js';
import { CalendarFeedService } from './modules/birthdays/calendar-feed.js';
import { PrismaGiftRepository } from './modules/gifts/gift.repository.js';
import { GiftService } from './modules/gifts/gift.service.js';
import { PrismaAnalyticsRepository } from './modules/analytics/analytics.repository.js';
import { AnalyticsService } from './modules/analytics/analytics.service.js';
import { PrismaGroupRepository } from './modules/groups/group.repository.js';
import { GroupService } from './modules/groups/group.service.js';
import { PrismaGroupPoolRepository } from './modules/groups/group-pool.repository.js';
import { GroupPoolService } from './modules/groups/group-pool.service.js';

export interface Services {
  users: UserService;
  persons: PersonService;
  birthdays: BirthdayService;
  reminders: ReminderService;
  settings: SettingsService;
  health: HealthService;
  plans: PlanService;
  payments: PaymentService;
  calendar: CalendarExportService;
  calendarFeed: CalendarFeedService;
  gifts: GiftService;
  analytics: AnalyticsService;
  groups: GroupService;
  groupPools: GroupPoolService;
}

export interface Container {
  services: Services;
  flowStore: PrismaFlowStore;
}

/**
 * Composition root.
 *
 * Handlers receive services, services receive repository interfaces, and only
 * this file knows about Prisma. Tests build the same graph with in-memory fakes.
 */
export function createContainer(scheduler?: SchedulerProbe): Container {
  const userRepository = new PrismaUserRepository(prisma);
  const personRepository = new PrismaPersonRepository(prisma);
  const reminderRepository = new PrismaReminderRepository(prisma);
  const settingsRepository = new PrismaSettingsRepository(prisma);
  const billingRepository = new PrismaBillingRepository(prisma);
  const planService = new PlanService(billingRepository);
  const giftRepository = new PrismaGiftRepository(prisma);
  const groupRepository = new PrismaGroupRepository(prisma);
  const groupPoolRepository = new PrismaGroupPoolRepository(prisma);
  const groupService = new GroupService(groupRepository, env.DEFAULT_TIMEZONE);
  const flowStore = new PrismaFlowStore(prisma);
  const analytics = new AnalyticsService(
    env.ANALYTICS_ENABLED ? new PrismaAnalyticsRepository(prisma) : null,
    env.ANALYTICS_SECRET || env.BOT_TOKEN,
  );
  // An empty base URL is the intended "no public hostname" state, not a
  // misconfiguration: the bot then sends the .ics document instead of a link.
  const calendarFeed = new CalendarFeedService(
    env.CALENDAR_FEED_BASE_URL
      ? {
          baseUrl: env.CALENDAR_FEED_BASE_URL,
          secret: env.CALENDAR_FEED_SECRET || env.BOT_TOKEN,
        }
      : null,
  );

  const personService = new PersonService(personRepository, reminderRepository, {
    canAddPerson: (userId, currentCount) =>
      featureFlags.isEnabled('payments')
        ? planService.canAddPerson(userId, currentCount)
        : Promise.resolve(true),
  });

  const services: Services = {
    users: new UserService(userRepository, env.DEFAULT_TIMEZONE),
    persons: personService,
    birthdays: new BirthdayService(personRepository, userRepository),
    reminders: new ReminderService(reminderRepository, userRepository),
    settings: new SettingsService(settingsRepository),
    // `SELECT 1` is the cheapest statement that still proves the pool can hand
    // out a connection; `$queryRaw` would need a tagged template.
    health: new HealthService({ ping: () => prisma.$queryRaw`SELECT 1` }, scheduler),
    plans: planService,
    payments: new PaymentService(billingRepository),
    calendar: new CalendarExportService(personRepository, userRepository),
    calendarFeed,
    gifts: new GiftService(giftRepository, personService),
    analytics,
    groups: groupService,
    groupPools: new GroupPoolService(groupPoolRepository, groupService),
  };

  return { services, flowStore };
}
