import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { env } from '../../config/env.js';
import { isAdminTelegramId } from '../../shared/utils/admin.js';
import {
  currentJalaliDate,
  formatJalali,
  JALALI_MONTH_NAMES,
  jalaliMonthLength,
  jalaliToCivil,
  normalizeDigits,
} from '../../shared/utils/date.js';
import { cleanName, cleanNotes, parseInterests } from '../../shared/utils/text.js';
import { isAppError, toError, ValidationError } from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';
import { validateInitData } from './miniapp.auth.js';
import type { Services } from '../../container.js';
import type { UpcomingBirthday } from '../birthdays/birthday.types.js';
import type { PersonWithReminders } from '../people/person.types.js';

export interface MiniAppServerOptions {
  services: Services;
  port: number;
}

const PREFIX = '/app';
const API_PREFIX = `${PREFIX}/api`;
const WEBAPP_ROOT = join(process.cwd(), 'webapp');
const MAX_BODY_BYTES = 64 * 1024;

const ASSETS: Record<string, string> = {
  '/app/': 'index.html',
  '/app/index.html': 'index.html',
  '/app/styles.css': 'styles.css',
  '/app/app.js': 'app.js',
  '/app/icon.svg': 'icon.svg',
};

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function json(res: ServerResponse, status: number, data: unknown, headOnly = false): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  });
  res.end(headOnly ? undefined : body);
}

function statusFor(error: unknown): number {
  if (!isAppError(error)) return 500;
  if (error.code === 'VALIDATION_ERROR') return 400;
  if (error.code === 'NOT_FOUND') return 404;
  if (error.code === 'PLAN_LIMIT') return 402;
  return 500;
}

function errorCode(error: unknown): string {
  return isAppError(error) ? error.code : 'INTERNAL_ERROR';
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Uint8Array[] = [];
  let size = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new ValidationError('Request body too large');
    chunks.push(buffer);
  }

  if (chunks.length === 0) return {};
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new ValidationError('JSON object expected');
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    throw new ValidationError('Invalid JSON body');
  }
}

function textValue(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string') throw new ValidationError(`${field} is required`);
  const text = value.trim();
  if (!text || text.length > max) throw new ValidationError(`${field} is invalid`);
  return text;
}

function optionalText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new ValidationError('Invalid text');
  return value;
}

function integer(value: unknown, field: string, min: number, max: number): number {
  const parsed =
    typeof value === 'string'
      ? Number(normalizeDigits(value).replace(/[٬,\s]/g, ''))
      : value;
  if (typeof parsed !== 'number' || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new ValidationError(`${field} is invalid`);
  }
  return parsed;
}

function nullableInteger(value: unknown, field: string, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  return integer(value, field, min, max);
}

function serializePerson(person: PersonWithReminders): Record<string, unknown> {
  return {
    id: person.id,
    name: person.name,
    birthMonth: person.birthMonth,
    birthDay: person.birthDay,
    birthYear: person.birthYear,
    notes: person.notes,
    interests: person.interests.map((interest) => interest.title),
    reminderDays: person.reminders.filter((reminder) => reminder.enabled).map((reminder) => reminder.daysBefore),
  };
}

function serializeUpcoming(item: UpcomingBirthday): Record<string, unknown> {
  return {
    ...serializePerson(item.person),
    daysUntil: item.daysUntil,
    age: item.age,
    date: formatJalali(item.rule.month, item.rule.day, item.rule.year),
    occurrence: item.occurrence.jalali,
  };
}

function planOf(
  plan: Awaited<ReturnType<Services['plans']['getEntitlements']>>,
): Record<string, unknown> {
  return {
    plan: plan.plan,
    personLimit: plan.personLimit,
    calendarExport: plan.calendarExport,
    currentPeriodEnd: plan.currentPeriodEnd?.toISOString() ?? null,
    family: plan.family,
  };
}

async function handleApi(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  services: Services,
): Promise<void> {
  const headOnly = req.method === 'HEAD';
  const initData = req.headers['x-telegram-init-data'];
  const profile = validateInitData(
    typeof initData === 'string' ? initData : '',
    env.BOT_TOKEN,
  );

  if (!profile) {
    json(res, 401, { error: 'UNAUTHORIZED' }, headOnly);
    return;
  }

  const { user } = await services.users.getOrCreate({
    telegramId: profile.telegramId,
    firstName: profile.firstName,
    lastName: profile.lastName,
    username: profile.username,
  });
  const isAdmin = isAdminTelegramId(profile.telegramId);
  const path = url.pathname.slice(API_PREFIX.length) || '/';

  // Opening the Mini App is activity too; the throttle lives in UserService.
  void services.users.markSeen(user.id).catch(() => undefined);

  try {
    if (req.method === 'GET' && path === '/me') {
      const [settings, plan] = await Promise.all([
        services.settings.get(user.id),
        services.plans.getEntitlements(user.id).catch(() => null),
      ]);
      json(
        res,
        200,
        {
          user: {
            firstName: user.firstName,
            lastName: user.lastName,
            username: user.username,
            ...settings,
            plan: plan ? planOf(plan) : null,
          },
          isAdmin,
          serverTime: new Date().toISOString(),
        },
        headOnly,
      );
      return;
    }

    if (req.method === 'GET' && path === '/home') {
      void services.analytics.track(user.id, 'feature_dashboard');
      const buckets = await services.birthdays.getDashboardForUser(user.id);
      if (!buckets) {
        json(res, 404, { error: 'NOT_FOUND' }, headOnly);
        return;
      }
      json(
        res,
        200,
        {
          today: buckets.today.map(serializeUpcoming),
          thisWeek: buckets.thisWeek.map(serializeUpcoming),
          later: buckets.later.map(serializeUpcoming),
          nextBirthday: buckets.nextBirthday ? serializeUpcoming(buckets.nextBirthday) : null,
          thisMonthCount: buckets.thisMonthCount,
          totalPeople: buckets.totalPeople,
          jalaliYear: buckets.jalaliYear,
          jalaliMonth: buckets.jalaliMonth,
        },
        headOnly,
      );
      return;
    }

    if (req.method === 'GET' && path === '/people') {
      const items = await services.birthdays.getUpcomingForUser(user.id, { limit: 200 });
      json(res, 200, { items: items.map(serializeUpcoming), total: items.length }, headOnly);
      return;
    }

    if (req.method === 'GET' && path === '/calendar') {
      void services.analytics.track(user.id, 'feature_calendar');
      const year = integer(url.searchParams.get('year'), 'year', 1200, 1600);
      const month = integer(url.searchParams.get('month'), 'month', 1, 12);
      const result = await services.birthdays.getCalendarForUser(user.id, { year, month });
      if (!result) {
        json(res, 404, { error: 'NOT_FOUND' }, headOnly);
        return;
      }
      const civil = jalaliToCivil({ jy: year, jm: month, jd: 1 });
      const firstWeekday = (new Date(Date.UTC(civil.year, civil.month - 1, civil.day)).getUTCDay() + 1) % 7;
      json(
        res,
        200,
        {
          year,
          month,
          monthName: JALALI_MONTH_NAMES[month - 1] ?? '',
          monthLength: jalaliMonthLength(year, month),
          firstWeekday,
          days: result.month.days,
          total: result.month.total,
          today: result.today,
        },
        headOnly,
      );
      return;
    }

    if (req.method === 'GET' && path === '/stats') {
      if (!isAdmin) {
        json(res, 403, { error: 'FORBIDDEN' }, headOnly);
        return;
      }
      const report = await services.analytics.report();
      json(res, 200, { enabled: report !== null, report }, headOnly);
      return;
    }

    if (req.method === 'POST' && path === '/people') {
      const body = await readJson(req);
      const name = cleanName(textValue(body.name, 'name', 60));
      if (!name) throw new ValidationError('Invalid name');

      const year = nullableInteger(body.birthYear, 'birthYear', 1200, 1600);
      const currentYear = currentJalaliDate(user.timezone).jy;
      if (year !== null && year > currentYear) throw new ValidationError('Future birth year');

      const rawInterests = Array.isArray(body.interests) ? body.interests : [];
      const interests = parseInterests(
        rawInterests.filter((value): value is string => typeof value === 'string').join('،'),
      );

      const person = await services.persons.create(user.id, {
        name,
        birthMonth: integer(body.birthMonth, 'birthMonth', 1, 12),
        birthDay: integer(body.birthDay, 'birthDay', 1, 31),
        birthYear: year,
        notes: cleanNotes(optionalText(body.notes) ?? ''),
        interests,
      });
      json(res, 201, { person: serializePerson(person) }, headOnly);
      return;
    }

    const wishlistMatch = /^\/people\/([A-Za-z0-9_-]{1,64})\/wishlist\/([A-Za-z0-9_-]{1,64})$/.exec(
      path,
    );
    if (req.method === 'DELETE' && wishlistMatch) {
      const overview = await services.gifts.removeWishlist(
        user.id,
        wishlistMatch[1] as string,
        wishlistMatch[2] as string,
      );
      json(
        res,
        200,
        { wishlist: overview.wishlist, history: overview.history, budget: overview.budget, ideas: overview.ideas },
        headOnly,
      );
      return;
    }

    const personMatch = /^\/people\/([A-Za-z0-9_-]{1,64})(\/[a-z/]+)?$/.exec(path);
    if (personMatch) {
      const personId = personMatch[1] as string;
      const suffix = personMatch[2] ?? '';

      if (req.method === 'GET' && suffix === '') {
        void services.analytics.track(user.id, 'feature_gifts');
        const overview = await services.gifts.getOverview(user.id, personId);
        const upcoming = await services.birthdays.getOccurrenceForPerson(
          user.id,
          overview.person,
        );
        json(
          res,
          200,
          {
            person: serializeUpcoming(upcoming),
            wishlist: overview.wishlist,
            history: overview.history,
            budget: overview.budget,
            ideas: overview.ideas,
          },
          headOnly,
        );
        return;
      }

      if (req.method === 'DELETE' && suffix === '') {
        const person = await services.persons.delete(user.id, personId);
        await services.reminders.deleteForPerson(person.id);
        json(res, 200, { ok: true }, headOnly);
        return;
      }

      if (req.method === 'POST' && suffix === '/wishlist') {
        const body = await readJson(req);
        const overview = await services.gifts.addWishlist(user.id, personId, {
          title: textValue(body.title, 'title', 200),
          price: nullableInteger(body.price, 'price', 0, 1_000_000_000),
        });
        json(
          res,
          201,
          { wishlist: overview.wishlist, history: overview.history, budget: overview.budget, ideas: overview.ideas },
          headOnly,
        );
        return;
      }

      if (req.method === 'POST' && suffix === '/gifts') {
        const body = await readJson(req);
        const year = nullableInteger(body.year, 'year', 1200, 1600);
        if (year !== null && year > currentJalaliDate(user.timezone).jy) {
          throw new ValidationError('Future gift year');
        }
        const overview = await services.gifts.addGift(user.id, personId, {
          title: textValue(body.title, 'title', 200),
          year,
          notes: cleanNotes(optionalText(body.notes) ?? ''),
        });
        json(
          res,
          201,
          { wishlist: overview.wishlist, history: overview.history, budget: overview.budget, ideas: overview.ideas },
          headOnly,
        );
        return;
      }

      if (req.method === 'PUT' && suffix === '/budget') {
        const body = await readJson(req);
        const overview = await services.gifts.setBudget(user.id, personId, {
          min: nullableInteger(body.min, 'min', 0, 1_000_000_000),
          max: nullableInteger(body.max, 'max', 0, 1_000_000_000),
        });
        json(
          res,
          200,
          { wishlist: overview.wishlist, history: overview.history, budget: overview.budget, ideas: overview.ideas },
          headOnly,
        );
        return;
      }
    }

    if (req.method === 'PATCH' && path === '/settings') {
      const body = await readJson(req);
      let settings = await services.settings.get(user.id);
      if (body.timezone !== undefined) {
        settings = await services.settings.setTimezone(user.id, textValue(body.timezone, 'timezone', 64));
      }
      if (body.reminderEnabled !== undefined) {
        if (typeof body.reminderEnabled !== 'boolean') throw new ValidationError('reminderEnabled is invalid');
        settings = await services.settings.setRemindersEnabled(user.id, body.reminderEnabled);
      }
      json(res, 200, { settings }, headOnly);
      return;
    }

    json(res, 404, { error: 'NOT_FOUND' }, headOnly);
  } catch (error) {
    const status = statusFor(error);
    logger.warn(
      { event: 'miniapp.api.failed', path, status, err: toError(error) },
      'mini app request failed',
    );
    json(res, status, { error: errorCode(error) }, headOnly);
  }
}

async function serveAsset(
  res: ServerResponse,
  pathname: string,
  headOnly: boolean,
): Promise<void> {
  if (pathname === PREFIX) {
    res.writeHead(302, { location: `${PREFIX}/` });
    res.end();
    return;
  }

  const file = ASSETS[pathname];
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(headOnly ? undefined : 'Not found');
    return;
  }

  try {
    const body = await readFile(join(WEBAPP_ROOT, file));
    const extension = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, {
      'content-type': CONTENT_TYPES[extension] ?? 'application/octet-stream',
      'cache-control': file === 'index.html' ? 'no-store' : 'public, max-age=60',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'content-security-policy':
        "default-src 'self'; script-src 'self' https://telegram.org; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors https://web.telegram.org https://*.telegram.org https://telegram.org; base-uri 'none'; form-action 'none'",
    });
    res.end(headOnly ? undefined : body);
  } catch (error) {
    logger.error(
      { event: 'miniapp.asset.failed', file, err: toError(error) },
      'mini app asset missing',
    );
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(headOnly ? undefined : 'Asset unavailable');
  }
}

export function createMiniAppServer(options: MiniAppServerOptions): Server {
  const { services } = options;

  return createServer((req, res) => {
    void (async () => {
      const headOnly = req.method === 'HEAD';
      if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST' && req.method !== 'PUT' && req.method !== 'PATCH' && req.method !== 'DELETE') {
        json(res, 405, { error: 'METHOD_NOT_ALLOWED' }, headOnly);
        return;
      }

      const url = new URL(req.url ?? '/', 'http://localhost');
      if (!url.pathname.startsWith(PREFIX)) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end(headOnly ? undefined : 'Not found');
        return;
      }

      if (url.pathname.startsWith(API_PREFIX)) {
        await handleApi(req, res, url, services);
        return;
      }

      await serveAsset(res, url.pathname, headOnly);
    })().catch((error: unknown) => {
      logger.error(
        { event: 'miniapp.request.failed', err: toError(error) },
        'mini app request crashed',
      );
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
      }
      res.end('Internal error');
    });
  });
}

export function startMiniAppServer(options: MiniAppServerOptions): Server {
  const server = createMiniAppServer(options);
  server.on('error', (error: unknown) => {
    logger.error(
      { event: 'miniapp.listen.failed', port: options.port, err: toError(error) },
      'mini app server failed',
    );
  });
  server.listen(options.port, () => {
    logger.info(
      { event: 'miniapp.listening', port: options.port },
      'mini app server listening',
    );
  });
  return server;
}
