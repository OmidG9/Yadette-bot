/**
 * Online-user load test for Yadette.
 *
 * This is deliberately not a unit test: it runs the real Prisma repositories
 * against a real PostgreSQL database and pushes real Telegram update objects
 * through `bot.handleUpdate`, with a fake Telegram API on the other side. The
 * only thing simulated is the network.
 *
 * What it proves:
 *   1. concurrent users can complete the full add-person flow without errors;
 *   2. every user only ever sees their own data;
 *   3. two reminder workers racing the same tick send exactly one message per
 *      slot (the unique claim and the lease);
 *   4. the scheduler's new timezone-bucketed query has the expected cost shape.
 *
 * Usage (the database name must end in `_test` or `_load`):
 *
 *   $env:DATABASE_URL="postgresql://yadette@127.0.0.1:55432/yadette_test?schema=public"
 *   pnpm load:test --users=2000 --concurrency=32
 */

import { writeFileSync } from 'node:fs';
import type { Update } from 'grammy/types';
import type { AppContext } from '../src/bot/context.js';
import type { Bot } from 'grammy';

interface Options {
  users: number;
  concurrency: number;
  report: boolean;
}

interface ApiCall {
  method: string;
  chatId: string;
  text: string;
}

interface TelegramFake {
  fetch: typeof fetch;
  calls: ApiCall[];
  clear: () => void;
}

/** Parses `--users=1000`; an unknown flag is ignored rather than fatal. */
function parseOptions(argv: readonly string[]): Options {
  const read = (name: string, fallback: number): number => {
    const prefix = `--${name}=`;
    const found = argv.find((arg) => arg.startsWith(prefix));
    if (!found) return fallback;
    const value = Number(found.slice(prefix.length));
    return Number.isInteger(value) && value > 0 ? value : fallback;
  };

  return {
    users: read('users', 1_000),
    concurrency: read('concurrency', 32),
    report: !argv.includes('--no-report'),
  };
}

function databaseNameOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
}

/** A production database must never be truncated by an accidental run. */
function resolveDatabaseUrl(): string {
  const url = process.env.LOAD_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL (or LOAD_DATABASE_URL) is required');
  }

  const name = databaseNameOf(url);
  if (!name.endsWith('_test') && !name.endsWith('_load')) {
    throw new Error(
      `Refusing to run against "${name}": the load test truncates every table. ` +
        'Use a database whose name ends with `_test` or `_load`.',
    );
  }

  return url;
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Sends a request to the fake Telegram server and records what was sent. */
function createTelegramFake(): TelegramFake {
  const calls: ApiCall[] = [];
  let nextMessageId = 1;

  const fakeFetch: typeof fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = url.split('/').pop() ?? '';
    const rawBody: unknown =
      typeof init?.body === 'string' && init.body.length > 0
        ? (JSON.parse(init.body) as unknown)
        : {};
    const payload =
      typeof rawBody === 'object' && rawBody !== null ? (rawBody as Record<string, unknown>) : {};

    const rawChatId = payload.chat_id;
    const chatId =
      typeof rawChatId === 'string' || typeof rawChatId === 'number' ? String(rawChatId) : '';
    const text = typeof payload.text === 'string' ? payload.text : '';
    calls.push({ method, chatId, text });

    const results: Record<string, unknown> = {
      getMe: {
        id: 424242,
        is_bot: true,
        first_name: 'Yadette Load',
        username: 'yadette_load_bot',
        can_join_groups: false,
        can_read_all_group_messages: false,
        supports_inline_queries: false,
      },
      sendMessage: {
        message_id: nextMessageId++,
        date: 0,
        chat: { id: Number(chatId), type: 'private' },
        text,
      },
      editMessageText: {
        message_id: Number(payload.message_id ?? 0),
        date: 0,
        chat: { id: Number(chatId), type: 'private' },
        text,
      },
      answerCallbackQuery: true,
      setMyCommands: true,
    };

    const result = Object.prototype.hasOwnProperty.call(results, method) ? results[method] : true;

    return Promise.resolve(
      new Response(JSON.stringify({ ok: true, result }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
  };

  return {
    fetch: fakeFetch,
    calls,
    clear: () => {
      calls.length = 0;
    },
  };
}

let updateSequence = 0;

function messageUpdate(chatId: number, text: string): Update {
  updateSequence += 1;
  const commandLength = text.startsWith('/') ? (text.split(' ')[0] ?? text).length : 0;
  return {
    update_id: updateSequence,
    message: {
      message_id: updateSequence,
      date: 0,
      chat: { id: chatId, type: 'private' },
      from: { id: chatId, is_bot: false, first_name: `Load ${chatId}` },
      text,
      ...(commandLength > 0
        ? { entities: [{ type: 'bot_command' as const, offset: 0, length: commandLength }] }
        : {}),
    },
  } as Update;
}

function callbackUpdate(chatId: number, data: string): Update {
  updateSequence += 1;
  return {
    update_id: updateSequence,
    callback_query: {
      id: String(updateSequence),
      from: { id: chatId, is_bot: false, first_name: `Load ${chatId}` },
      chat_instance: 'load-test',
      data,
      message: {
        message_id: updateSequence,
        date: 0,
        chat: { id: chatId, type: 'private' },
      },
    },
  } as Update;
}

async function runPool<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const width = Math.min(concurrency, Math.max(items.length, 1));

  await Promise.all(
    Array.from({ length: width }, async () => {
      for (;;) {
        const index = cursor;
        cursor += 1;
        if (index >= items.length) return;
        const item = items[index];
        if (item === undefined) continue;
        await worker(item, index);
      }
    }),
  );
}

function percentile(sorted: readonly number[], value: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((value / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)] ?? 0;
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const databaseUrl = resolveDatabaseUrl();

  process.env.DATABASE_URL = databaseUrl;
  process.env.BOT_TOKEN ??= '0000000000000000000000000000000000000000:load-test-token';
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'silent';

  // Imported *after* the environment is repointed: `env.ts` validates on first
  // import, and `database/client.ts` snapshots DATABASE_URL at module load.
  const { PrismaClient } = await import('@prisma/client');
  const { createContainer } = await import('../src/container.js');
  const { createBot } = await import('../src/bot/bot.js');
  const { BirthdayReminderJob: Job } = await import('../src/jobs/birthday-reminder.job.js');
  const { currentJalaliDate } = await import('../src/shared/utils/date.js');

  const db = new PrismaClient();
  const { services, flowStore } = createContainer();

  const truncate = async (): Promise<void> => {
    await db.$executeRawUnsafe(
      'TRUNCATE TABLE "Payment", "FamilyMembership", "Subscription", "Snooze", "NotificationLog", "Reminder", "Interest", "UserFlowState", "Person", "User" RESTART IDENTITY CASCADE',
    );
  };

  const steps = 7;
  const telegram = createTelegramFake();
  const bot = createBot({
    token: process.env.BOT_TOKEN,
    services,
    flowStore,
    client: { fetch: telegram.fetch },
  });
  await bot.init();

  await truncate();
  telegram.clear();

  const latencies: number[] = [];
  const errors: string[] = [];

  const simulateUser = async (botInstance: Bot<AppContext>, index: number): Promise<void> => {
    const chatId = 1_000_000 + index;
    const updates = [
      messageUpdate(chatId, '/start'),
      callbackUpdate(chatId, 'nav:add'),
      messageUpdate(chatId, `Load User ${index}`),
      messageUpdate(chatId, '2001-10-10'),
      messageUpdate(chatId, '-'),
      messageUpdate(chatId, '-'),
      callbackUpdate(chatId, 'flow:person:save'),
    ];

    for (const update of updates) {
      const startedAt = performance.now();
      try {
        await botInstance.handleUpdate(update);
      } catch (error) {
        errors.push(`user ${index}: ${toMessage(error)}`);
      }
      latencies.push(performance.now() - startedAt);
    }
  };

  const uiStartedAt = performance.now();
  await runPool(
    Array.from({ length: options.users }, (_unused, index) => index),
    options.concurrency,
    (index) => simulateUser(bot, index),
  );
  const uiDuration = performance.now() - uiStartedAt;

  const userRows = await db.user.findMany({ select: { id: true, telegramId: true } });
  const personRows = await db.person.findMany({ select: { userId: true, name: true } });
  const flowRows = await db.userFlowState.count();

  const peopleByUser = new Map<string, string[]>();
  for (const person of personRows) {
    const list = peopleByUser.get(person.userId) ?? [];
    list.push(person.name);
    peopleByUser.set(person.userId, list);
  }

  const isolationViolations: string[] = [];
  for (const user of userRows) {
    const expectedIndex = Number(user.telegramId) - 1_000_000;
    const names = peopleByUser.get(user.id) ?? [];
    if (names.length !== 1) {
      isolationViolations.push(`user ${user.telegramId}: ${names.length} people`);
    } else if (names[0] !== `Load User ${expectedIndex}`) {
      isolationViolations.push(`user ${user.telegramId}: wrong name ${names[0] ?? ''}`);
    }
  }

  latencies.sort((left, right) => left - right);
  const uiThroughput = latencies.length / (uiDuration / 1000);

  // ---- Reminder burst -----------------------------------------------------

  await truncate();
  telegram.clear();

  const today = currentJalaliDate('Asia/Tehran');
  const now = new Date();
  const chunkSize = 500;

  for (let start = 0; start < options.users; start += chunkSize) {
    const end = Math.min(start + chunkSize, options.users);
    const users = Array.from({ length: end - start }, (_unused, offset) => {
      const index = start + offset;
      return {
        id: `load-user-${index}`,
        telegramId: String(2_000_000 + index),
        timezone: 'Asia/Tehran',
        language: 'fa',
        updatedAt: now,
      };
    });
    const people = Array.from({ length: end - start }, (_unused, offset) => {
      const index = start + offset;
      return {
        id: `load-person-${index}`,
        userId: `load-user-${index}`,
        name: `Load User ${index}`,
        birthMonth: today.jm,
        birthDay: today.jd,
        updatedAt: now,
      };
    });
    const reminders = Array.from({ length: end - start }, (_unused, offset) => {
      const index = start + offset;
      return {
        id: `load-reminder-${index}`,
        userId: `load-user-${index}`,
        personId: `load-person-${index}`,
        daysBefore: 0,
        updatedAt: now,
      };
    });

    await db.user.createMany({ data: users });
    await db.person.createMany({ data: people });
    await db.reminder.createMany({ data: reminders });
  }

  // Read-only preview of the new scheduler query: one candidate query per
  // timezone plus one batched handled-slot lookup, independent of user count.
  const dueQueryStartedAt = performance.now();
  const duePreview = await services.reminders.findDueNotifications();
  const dueQueryDuration = performance.now() - dueQueryStartedAt;

  const burstStartedAt = performance.now();
  const firstJob = new Job({
    reminders: services.reminders,
    users: services.users,
    bot,
    canSnooze: true,
  });
  const secondJob = new Job({
    reminders: services.reminders,
    users: services.users,
    bot,
    canSnooze: true,
  });

  await Promise.all([firstJob.run(), secondJob.run()]);
  const burstDuration = performance.now() - burstStartedAt;

  const messagesByChat = new Map<string, number>();
  for (const call of telegram.calls) {
    if (call.method !== 'sendMessage') continue;
    messagesByChat.set(call.chatId, (messagesByChat.get(call.chatId) ?? 0) + 1);
  }

  const duplicateMessages = [...messagesByChat.entries()].filter(([, count]) => count > 1);
  const delivered = messagesByChat.size;
  const logCount = await db.notificationLog.count();

  const reportLines = [
    '# Yadette — Load test report',
    '',
    `> ${new Date().toISOString()} · real PostgreSQL, fake Telegram transport`,
    '> Numbers describe application + database capacity; Telegram network latency is excluded.',
    '',
    '## Workload',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Simulated users (UI flow) | ${options.users.toLocaleString('en-US')} |`,
    `| Updates per user | ${steps} |`,
    `| Total updates | ${(options.users * steps).toLocaleString('en-US')} |`,
    `| Update concurrency | ${options.concurrency} |`,
    `| UI phase duration | ${(uiDuration / 1000).toFixed(2)} s |`,
    `| UI throughput | ${uiThroughput.toFixed(1)} updates/s |`,
    `| p50 / p95 / p99 latency | ${percentile(latencies, 50).toFixed(1)} / ${percentile(latencies, 95).toFixed(1)} / ${percentile(latencies, 99).toFixed(1)} ms |`,
    `| Handler errors | ${errors.length} |`,
    `| Cross-user data leaks | ${isolationViolations.length} |`,
    `| Leftover flow states | ${flowRows} |`,
    '',
    '## Reminder burst (two workers racing)',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Users with a birthday today | ${options.users.toLocaleString('en-US')} |`,
    `| Due candidates found | ${duePreview.length.toLocaleString('en-US')} |`,
    `| Scheduler due query | ${dueQueryDuration.toFixed(2)} ms |`,
    `| Delivered chats | ${delivered.toLocaleString('en-US')} |`,
    `| Duplicate deliveries | ${duplicateMessages.length} |`,
    `| Notification rows | ${logCount.toLocaleString('en-US')} |`,
    `| Burst duration | ${(burstDuration / 1000).toFixed(2)} s |`,
    '',
    errors.length === 0
      ? '✅ No handler errors.'
      : `❌ Errors:\n\n${errors.slice(0, 20).join('\n')}`,
    isolationViolations.length === 0
      ? '✅ Every user owns exactly their own person.'
      : `❌ Isolation violations:\n\n${isolationViolations.slice(0, 20).join('\n')}`,
    duplicateMessages.length === 0
      ? '✅ Exactly one reminder per user, even with two workers.'
      : `❌ Duplicate chats: ${duplicateMessages
          .slice(0, 20)
          .map(([chat]) => chat)
          .join(', ')}`,
    '',
  ];

  const report = reportLines.join('\n');
  process.stdout.write(`${report}\n`);

  if (options.report) {
    writeFileSync('docs/load-test-results.md', `${report}\n`, 'utf8');
  }

  const failed =
    errors.length > 0 ||
    isolationViolations.length > 0 ||
    flowRows > 0 ||
    duePreview.length !== options.users ||
    delivered !== options.users ||
    duplicateMessages.length > 0 ||
    logCount !== options.users;

  await db.$disconnect();
  try {
    const { disconnectDatabase } = await import('../src/database/client.js');
    await disconnectDatabase();
  } catch {
    // The shared client may already be disconnected; the check above is the point.
  }

  if (failed) {
    process.exitCode = 1;
    process.stderr.write('Load test failed: see the metrics above.\n');
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`Load test crashed: ${toMessage(error)}\n`);
  process.exitCode = 1;
});
