import { createServer, type Server } from 'node:http';
import { logger } from '../../shared/logger/index.js';
import { toError } from '../../shared/errors/index.js';
import type { CalendarFeedLinks, CalendarFeedService } from './calendar-feed.js';

/** The only part of `CalendarExportService` the HTTP layer needs. */
export interface CalendarFeedCalendar {
  exportForUser(
    userId: string,
  ): Promise<{ filename: string; content: string; people: number } | null>;
}

export interface CalendarFeedServerOptions {
  feed: CalendarFeedService;
  calendar: CalendarFeedCalendar;
}

export interface StartCalendarFeedServerOptions extends CalendarFeedServerOptions {
  port: number;
}

const PREFIX = '/calendar/';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * The page behind the Telegram button.
 *
 * It deliberately offers both calendar paths, because they trade one thing for
 * another on iOS: importing keeps the alarms inside the file but is a one-time
 * snapshot; subscribing updates itself but iOS may ignore a feed's alarms. The
 * bot's own Telegram reminders stay the reliable reminder either way.
 */
function calendarPage(links: CalendarFeedLinks): string {
  const importUrl = escapeHtml(links.importUrl);
  const webcalUrl = escapeHtml(links.webcalUrl);

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>تقویم تولدها — یادته</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    font-family: Tahoma, -apple-system, "Segoe UI", sans-serif;
    max-width: 560px; margin: 0 auto; padding: 32px 20px 48px;
    line-height: 1.9; background: #f7f7f8; color: #1f2328;
  }
  h1 { font-size: 1.5rem; margin: 0 0 8px; }
  p { margin: 8px 0; }
  .muted { color: #656d76; font-size: .94rem; }
  .actions { display: grid; gap: 12px; margin: 24px 0; }
  a.button {
    display: block; text-align: center; text-decoration: none;
    padding: 14px 18px; border-radius: 14px; font-weight: bold;
  }
  .primary { background: #2f6feb; color: #fff; }
  .secondary { background: #e7edf8; color: #1f4a9e; }
  .note { border-top: 1px solid #d8dee4; margin-top: 28px; padding-top: 16px; }
  code { direction: ltr; display: block; overflow-wrap: anywhere; font-size: .8rem; }
  @media (prefers-color-scheme: dark) {
    body { background: #0d1117; color: #e6edf3; }
    .muted { color: #8d96a0; }
    .secondary { background: #1c2b45; color: #9ec1ff; }
    .note { border-color: #30363d; }
  }
</style>
</head>
<body>
  <h1>📅 تقویم تولدها</h1>
  <p>یکی از دو راه زیر را انتخاب کن:</p>

  <div class="actions">
    <a class="button primary" href="${webcalUrl}">🔄 اشتراک خودکار تقویم</a>
    <a class="button secondary" href="${importUrl}">📥 دانلود فایل برای ایمپورت (با آلارم)</a>
  </div>

  <p><b>اشتراک خودکار</b> تقویم را همیشه به‌روز نگه می‌دارد؛ تغییرات بعدی خودکار می‌آید. در آیفون، Calendar ممکن است آلارم‌های داخل فید را نادیده بگیرد.</p>
  <p><b>ایمپورت فایل</b> یک نسخهٔ ثابت می‌سازد، ولی آلارم‌های ۷ روز قبل، ۱ روز قبل و صبح تولد را همراه دارد. اگر Safari فایل را دانلود کرد، از Downloads بازش کن تا «Add All» بیاید.</p>

  <div class="note">
    <p class="muted">اگر دکمهٔ اشتراک باز نشد، لینک زیر را در Safari باز کن و از Calendar → Calendars → Add Subscription Calendar اضافه کن:</p>
    <code>${importUrl}</code>
    <p class="muted">⚠️ اپ Reminders آیفون ایمپورت فایل تقویم ندارد؛ یادآوری‌های خود بات تلگرام همچنان سر جای خودشان هستند.</p>
    <p class="muted">🔒 این لینک شخصی است؛ هر کسی آن را داشته باشد می‌تواند تقویم را ببیند.</p>
  </div>
</body>
</html>`;
}

function notFound(): string {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<title>پیدا نشد</title></head><body style="font-family:Tahoma,sans-serif;text-align:center;padding:64px">
<h1>۴۰۴</h1><p>این لینک تقویم معتبر نیست.</p></body></html>`;
}

export function createCalendarFeedServer(options: CalendarFeedServerOptions): Server {
  const { feed, calendar } = options;

  return createServer((req, res) => {
    void (async () => {
      const headOnly = req.method === 'HEAD';
      const send = (status: number, headers: Record<string, string>, body: string): void => {
        res.writeHead(status, {
          ...headers,
          // The URL is the credential; never leak it through a Referer header.
          'referrer-policy': 'no-referrer',
          'x-content-type-options': 'nosniff',
        });
        res.end(headOnly ? undefined : body);
      };

      if (req.method !== 'GET' && !headOnly) {
        send(405, { 'content-type': 'text/plain; charset=utf-8' }, 'Method not allowed');
        return;
      }

      const url = new URL(req.url ?? '/', 'http://localhost');
      if (!url.pathname.startsWith(PREFIX)) {
        send(404, { 'content-type': 'text/html; charset=utf-8' }, notFound());
        return;
      }

      let raw: string;
      try {
        raw = decodeURIComponent(url.pathname.slice(PREFIX.length));
      } catch {
        send(404, { 'content-type': 'text/html; charset=utf-8' }, notFound());
        return;
      }

      const wantsFile = raw.endsWith('.ics');
      const token = wantsFile ? raw.slice(0, -4) : raw;
      const userId = feed.userIdForToken(token);
      if (!userId) {
        send(404, { 'content-type': 'text/html; charset=utf-8' }, notFound());
        return;
      }

      const exported = await calendar.exportForUser(userId);
      if (!exported) {
        send(404, { 'content-type': 'text/html; charset=utf-8' }, notFound());
        return;
      }

      if (wantsFile) {
        send(
          200,
          {
            'content-type': 'text/calendar; charset=utf-8',
            'content-disposition': `attachment; filename="${exported.filename}"`,
            'cache-control': 'private, max-age=300',
          },
          exported.content,
        );
        return;
      }

      const links = feed.linksFor(userId);
      if (!links) {
        send(404, { 'content-type': 'text/html; charset=utf-8' }, notFound());
        return;
      }

      send(
        200,
        {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          // The page has inline CSS but no scripts and no external resources.
          'content-security-policy':
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
          'x-frame-options': 'DENY',
        },
        calendarPage(links),
      );
    })().catch((error: unknown) => {
      logger.error(
        { event: 'calendar.feed.failed', err: toError(error) },
        'calendar feed request failed',
      );
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal error');
    });
  });
}

export function startCalendarFeedServer(options: StartCalendarFeedServerOptions): Server {
  const server = createCalendarFeedServer(options);
  server.on('error', (error: unknown) => {
    logger.error(
      { event: 'calendar.feed.listen.failed', port: options.port, err: toError(error) },
      'calendar feed server failed',
    );
  });
  server.listen(options.port, () => {
    logger.info(
      { event: 'calendar.feed.listening', port: options.port },
      'calendar feed server listening',
    );
  });
  return server;
}
