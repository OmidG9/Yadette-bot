import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import {
  CalendarFeedService,
  buildFeedToken,
  userIdFromFeedToken,
} from '../../src/modules/birthdays/calendar-feed.js';
import { createCalendarFeedServer } from '../../src/modules/birthdays/calendar-feed.server.js';

const SECRET = 'unit-test-secret-that-is-long-enough-123';

function menuBase(): CalendarFeedService {
  return new CalendarFeedService({ baseUrl: 'https://bot.example.com/calendar/', secret: SECRET });
}

describe('calendar feed links', () => {
  it('round-trips the user id through a signed token', () => {
    const token = buildFeedToken(SECRET, 'user1');

    expect(userIdFromFeedToken(SECRET, token)).toBe('user1');
  });

  it('refuses a tampered signature or user id', () => {
    const token = buildFeedToken(SECRET, 'user1');

    expect(userIdFromFeedToken(SECRET, `${token}x`)).toBeNull();
    expect(userIdFromFeedToken(SECRET, token.replace('user1', 'user2'))).toBeNull();
    expect(userIdFromFeedToken('another-secret-that-is-long-enough-123', token)).toBeNull();
  });

  it('builds import, page and webcal links without a double slash', () => {
    const links = menuBase().linksFor('user1');

    expect(links).not.toBeNull();
    expect(links?.importUrl).toBe(`https://bot.example.com/calendar/${links?.token}.ics`);
    expect(links?.pageUrl).toBe(`https://bot.example.com/calendar/${links?.token}`);
    expect(links?.webcalUrl).toBe(`webcal://bot.example.com/calendar/${links?.token}.ics`);
  });

  it('stays disabled when there is no public base URL', () => {
    const feed = new CalendarFeedService({ baseUrl: '  ', secret: SECRET });

    expect(feed.enabled).toBe(false);
    expect(feed.linksFor('user1')).toBeNull();
  });
});

describe('calendar feed server', () => {
  let server: Server | null = null;

  afterEach(async () => {
    if (!server) return;
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
  });

  async function listen(feed: CalendarFeedService): Promise<number> {
    server = createCalendarFeedServer({
      feed,
      calendar: {
        async exportForUser(userId) {
          return userId === 'user1'
            ? {
                filename: 'yadette.ics',
                content: 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n',
                people: 1,
              }
            : null;
        },
      },
    });
    await new Promise<void>((resolve) => server?.listen(0, resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('no server port');
    return address.port;
  }

  it('serves the calendar with the type Safari hands to the phone', async () => {
    const feed = menuBase();
    const port = await listen(feed);
    const token = feed.linksFor('user1')!.token;

    const response = await fetch(`http://127.0.0.1:${port}/calendar/${token}.ics`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/calendar');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(await response.text()).toContain('BEGIN:VCALENDAR');
  });

  it('serves a choice page with both import and subscription links', async () => {
    const feed = menuBase();
    const port = await listen(feed);
    const token = feed.linksFor('user1')!.token;

    const response = await fetch(`http://127.0.0.1:${port}/calendar/${token}`);
    const page = await response.text();

    expect(response.status).toBe(200);
    expect(page).toContain(`webcal://bot.example.com/calendar/${token}.ics`);
    expect(page).toContain(`https://bot.example.com/calendar/${token}.ics`);
  });

  it('hides the calendar behind an invalid token', async () => {
    const feed = menuBase();
    const port = await listen(feed);

    const response = await fetch(`http://127.0.0.1:${port}/calendar/not-a-real-token.ics`);

    expect(response.status).toBe(404);
  });
});
