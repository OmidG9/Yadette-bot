import type { Server } from 'node:http';
import { env } from './config/env.js';
import { featureFlags } from './config/feature-flags.js';
import { startPaymentCallbackServer } from './modules/billing/payment.callback-server.js';
import { startCalendarFeedServer } from './modules/birthdays/calendar-feed.server.js';
import { startMiniAppServer } from './modules/miniapp/miniapp.server.js';
import { createContainer } from './container.js';
import { createBot } from './bot/bot.js';
import { sendText } from './bot/helpers.js';
import { connectDatabase, disconnectDatabase } from './database/client.js';
import { Scheduler, type ScheduledTask } from './modules/reminders/reminder.scheduler.js';
import { healthText } from './modules/health/health.service.js';
import { BirthdayReminderJob } from './jobs/birthday-reminder.job.js';
import { GroupBirthdayJob } from './jobs/group-birthday.job.js';
import { logger } from './shared/logger/index.js';
import { toError } from './shared/errors/index.js';
import { installShutdownHandlers } from './shared/lifecycle/shutdown.js';
import { t } from './shared/i18n/index.js';

async function main(): Promise<void> {
  logger.info(
    { event: 'app.starting', env: env.NODE_ENV, timezone: env.DEFAULT_TIMEZONE },
    'starting Yadette bot',
  );

  await connectDatabase();

  // The scheduler is the health probe's subject, so the container is built
  // against the loop rather than the loop being told about the container.
  const schedulerRef: { probe: Scheduler | null } = { probe: null };
  const { services, flowStore } = createContainer({
    isRunning: () => schedulerRef.probe?.isRunning() ?? false,
  });
  const bot = createBot({ token: env.BOT_TOKEN, services, flowStore });

  await bot.init();
  logger.info({ event: 'bot.initialized', username: bot.botInfo.username }, 'telegram bot ready');

  // Privacy mode still allows commands addressed as `/command@bot`, and the
  // group command menu inserts the mention automatically. A typed bare command,
  // however, never reaches the bot, so make the cause discoverable in logs.
  if (featureFlags.isEnabled('groups') && bot.botInfo.can_read_all_group_messages === false) {
    logger.warn(
      { event: 'groups.privacy_mode_enabled' },
      'group Privacy Mode is on; use /command@botusername or disable it in BotFather',
    );
  }

  // Visible shortcut list in the Telegram UI: /start, /about, /help, /cancel.
  // A disabled feature leaves no trace, so its command is not advertised either.
  const commands = [
    { command: 'start', description: t('commands.start') },
    { command: 'about', description: t('commands.about') },
    { command: 'help', description: t('commands.help') },
    { command: 'cancel', description: t('commands.cancel') },
  ];
  if (featureFlags.isEnabled('healthCheck')) {
    commands.push({ command: 'health', description: t('commands.health') });
  }
  if (featureFlags.isEnabled('payments')) {
    commands.push({ command: 'plans', description: t('commands.plans') });
  }
  if (env.WEBAPP_BASE_URL) {
    commands.push({ command: 'app', description: t('commands.app') });
  }
  await bot.api.setMyCommands(commands);

  // Telegram can show a different command list per chat. Admins get the
  // operator commands here; an explicit order also makes `/admin` discoverable
  // instead of asking an operator to guess a hidden command.
  if (env.ADMIN_TELEGRAM_IDS.length > 0) {
    const adminCommands = [
      ...commands,
      { command: 'stats', description: t('commands.stats') },
      { command: 'admin', description: t('commands.admin') },
      ...(featureFlags.isEnabled('payments')
        ? [{ command: 'payments', description: t('commands.payments') }]
        : []),
    ];

    for (const adminId of env.ADMIN_TELEGRAM_IDS) {
      const chatId = Number(adminId);
      if (!Number.isSafeInteger(chatId)) continue;
      await bot.api
        .setMyCommands(adminCommands, { scope: { type: 'chat', chat_id: chatId } })
        .catch((error: unknown) => {
          logger.warn(
            { event: 'admin.commands.failed', adminId, err: toError(error) },
            'could not set the admin command menu',
          );
        });
    }
  }

  const job = new BirthdayReminderJob({
    reminders: services.reminders,
    users: services.users,
    bot,
    // §3.5 — off means the reminder carries no snooze button at all.
    canSnooze: featureFlags.isEnabled('snooze'),
    analytics: services.analytics,
  });
  const tasks: ScheduledTask[] = [job];
  if (featureFlags.isEnabled('groups')) {
    tasks.push(new GroupBirthdayJob({ groups: services.groups, bot }));
    await bot.api
      .setMyCommands(
        [
          { command: 'group', description: t('commands.group') },
          { command: 'pool', description: t('commands.pool') },
        ],
        {
          scope: { type: 'all_group_chats' },
        },
      )
      .catch((error: unknown) => {
        logger.warn(
          { event: 'group.commands.failed', err: toError(error) },
          'could not set the group command menu',
        );
      });
  }

  const scheduler = new Scheduler(tasks, env.REMINDER_CHECK_INTERVAL_MS);
  schedulerRef.probe = scheduler;

  logger.info({ event: 'app.features', flags: featureFlags.snapshot() }, 'feature flags resolved');

  // `start()` runs every task once immediately and then on the interval. An
  // extra `runOnce()` here would duplicate the whole first tick at boot.
  scheduler.start();

  // The bank gateway needs a public HTTP callback; long polling does not give
  // us one. It is started only for a configured live Zarinpal deployment.
  let paymentCallbackServer: Server | null = null;
  if (
    featureFlags.isEnabled('payments') &&
    env.PAYMENTS_MODE === 'live' &&
    env.ZARINPAL_MERCHANT_ID &&
    env.PAYMENT_CALLBACK_URL
  ) {
    paymentCallbackServer = startPaymentCallbackServer({
      payments: services.payments,
      port: env.PAYMENT_CALLBACK_PORT,
    });
  }

  // Phone calendars cannot be written by a bot; a public feed lets the user tap
  // one link instead of fishing the .ics out of Telegram. Optional on purpose:
  // without a public hostname the bot keeps sending the file.
  let calendarFeedServer: Server | null = null;
  if (featureFlags.isEnabled('calendar') && services.calendarFeed.enabled) {
    calendarFeedServer = startCalendarFeedServer({
      feed: services.calendarFeed,
      calendar: services.calendar,
      port: env.CALENDAR_FEED_PORT,
    });
  }

  // The Mini App is optional and only starts when a public URL is configured.
  // Its menu button is the discoverable entry point inside Telegram.
  let webAppServer: Server | null = null;
  if (env.WEBAPP_BASE_URL) {
    webAppServer = startMiniAppServer({ services, port: env.WEBAPP_PORT });
    await bot.api
      .setChatMenuButton({
        menu_button: {
          type: 'web_app',
          text: 'یادته',
          web_app: { url: env.WEBAPP_BASE_URL },
        },
      })
      .catch((error: unknown) => {
        logger.warn(
          { event: 'webapp.menu.failed', err: toError(error) },
          'could not set the Mini App menu button',
        );
      });
  }

  // §3.6 — an operator can check the bot from Telegram, not only from a shell.
  if (featureFlags.isEnabled('healthCheck')) {
    bot.command('health', async (ctx) => {
      // A command is never an answer to an open flow question.
      await flowStore.clear(ctx.state.user.id);
      const report = await services.health.check();
      logger.info(
        { event: 'health.checked', state: report.state, userId: ctx.from?.id },
        'health check requested',
      );
      await sendText(ctx, healthText(report, ctx.state.lang ?? 'fa'));
    });
  }

  // Installed before `bot.start()`, which long-polls and therefore never
  // resolves while the bot is healthy. Handlers registered after that `await`
  // would be unreachable for the whole life of the process, so a `docker compose
  // stop` would kill the bot outright instead of draining it.
  installShutdownHandlers({
    logger,
    // No `process.exit` here: the module owns the exit so the code matches the
    // reason — a signal is a clean 0, a crash is a 1 — and so a teardown that
    // throws still ends the process.
    onShutdown: async (reason) => {
      logger.info({ event: 'app.shutdown', reason }, 'shutting down');

      scheduler.stop();
      if (paymentCallbackServer) {
        await new Promise<void>((resolve) => paymentCallbackServer?.close(() => resolve()));
      }
      if (calendarFeedServer) {
        await new Promise<void>((resolve) => calendarFeedServer?.close(() => resolve()));
      }
      if (webAppServer) {
        await new Promise<void>((resolve) => webAppServer?.close(() => resolve()));
      }
      await bot.stop().catch((error: unknown) => {
        logger.warn({ event: 'bot.stop.failed', err: toError(error) }, 'bot stop failed');
      });
      await disconnectDatabase().catch((error: unknown) => {
        logger.warn({ event: 'db.disconnect.failed', err: toError(error) }, 'db disconnect failed');
      });
    },
  });

  // Resolves only once polling stops, which is what the handlers above do — so
  // this await parks here for the healthy life of the process, then returns after
  // a shutdown. If it ever rejects, `main().catch` reports it and exits 1.
  await bot.start({
    onStart: (info) =>
      logger.info({ event: 'bot.started', username: info.username }, 'polling started'),
  });

  logger.info({ event: 'bot.stopped' }, 'long polling finished');
}

main().catch((error: unknown) => {
  logger.fatal({ event: 'app.crashed', err: toError(error) }, 'fatal startup error');
  process.exit(1);
});
