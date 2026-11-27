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
import { AIService } from './modules/ai/ai.service.js';
import { PrismaAIUsageRepository } from './modules/ai/ai.repository.js';
import { createAIProvider } from './modules/ai/ai.providers.js';
import { PrismaGroupPoolRepository } from './modules/groups/group-pool.repository.js';
import { GroupPoolService } from './modules/groups/group-pool.service.js';
import { PrismaPlannerRepository } from './modules/planner/planner.repository.js';
import { PlannerService } from './modules/planner/planner.service.js';
import { PrismaPersonalizationRepository } from './modules/personalization/personalization.repository.js';
import { PersonalizationService } from './modules/personalization/personalization.service.js';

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
  planner: PlannerService;
  personalization: PersonalizationService;
  ai: AIService;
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
  const plannerRepository = new PrismaPlannerRepository(prisma);
  const personalizationRepository = new PrismaPersonalizationRepository(prisma);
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

  const personService = new PersonService(
    personRepository,
    reminderRepository,
    {
      canAddPerson: (userId, currentCount) =>
        featureFlags.isEnabled('payments')
          ? planService.canAddPerson(userId, currentCount)
          : Promise.resolve(true),
    },
    personalizationRepository,
  );
  const settingsService = new SettingsService(settingsRepository);
  const birthdayService = new BirthdayService(personRepository, userRepository);
  const giftService = new GiftService(giftRepository, personService);
  const personalizationService = new PersonalizationService(
    personalizationRepository,
    personService,
    giftService,
  );

  // Phase 3: the flag and a key are both required at composition time, so the
  // AI UI stays hidden instead of exposing buttons that can only fail. The
  // handlers re-check both, but this makes "configured" explicit and guarantees
  // an off flag cannot reach a provider even through a forgotten handler.
  const aiProvider = featureFlags.isEnabled('ai')
    ? createAIProvider({
        primary: {
          provider: env.AI_PROVIDER,
          apiKey: env.AI_API_KEY,
          model: env.AI_MODEL,
          baseUrl: env.AI_BASE_URL,
        },
        ...(env.AI_FALLBACK_PROVIDER
          ? {
              fallback: {
                provider: env.AI_FALLBACK_PROVIDER,
                apiKey: env.AI_FALLBACK_API_KEY,
                model: env.AI_FALLBACK_MODEL,
                baseUrl: env.AI_FALLBACK_BASE_URL,
              },
            }
          : {}),
      })
    : null;
  const aiService = new AIService({
    provider: aiProvider,
    usage: new PrismaAIUsageRepository(prisma),
    consent: {
      get: async (userId) => {
        const current = await settingsService.get(userId);
        return {
          aiConsentAt: current.aiConsentAt ?? null,
          aiConsentVersion: current.aiConsentVersion ?? null,
        };
      },
    },
    gifts: giftService,
    people: personService,
    birthdays: birthdayService,
    config: {
      requestsPerMinute: env.AI_REQUESTS_PER_MINUTE,
      requestsPerDay: env.AI_REQUESTS_PER_DAY,
      tokensPerDay: env.AI_TOKENS_PER_DAY,
      maxInputChars: env.AI_MAX_INPUT_CHARS,
      maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
      timeoutMs: env.AI_TIMEOUT_MS,
      consentVersion: env.AI_CONSENT_VERSION,
    },
  });

  const services: Services = {
    users: new UserService(userRepository, env.DEFAULT_TIMEZONE),
    persons: personService,
    birthdays: birthdayService,
    reminders: new ReminderService(reminderRepository, userRepository),
    settings: settingsService,
    // `SELECT 1` is the cheapest statement that still proves the pool can hand
    // out a connection; `$queryRaw` would need a tagged template.
    health: new HealthService({ ping: () => prisma.$queryRaw`SELECT 1` }, scheduler),
    plans: planService,
    payments: new PaymentService(billingRepository),
    calendar: new CalendarExportService(personRepository, userRepository),
    calendarFeed,
    gifts: giftService,
    analytics,
    groups: groupService,
    groupPools: new GroupPoolService(groupPoolRepository, groupService),
    planner: new PlannerService(plannerRepository, personService),
    personalization: personalizationService,
    ai: aiService,
  };

  return { services, flowStore };
}
