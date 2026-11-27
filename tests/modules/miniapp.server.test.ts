import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { createMiniAppServer } from '../../src/modules/miniapp/miniapp.server.js';
import type { Services } from '../../src/container.js';

describe('mini app server', () => {
  let server: Server | null = null;

  afterEach(async () => {
    if (!server) return;
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
  });

  async function listen(): Promise<number> {
    server = createMiniAppServer({ services: {} as Services, port: 0 });
    await new Promise<void>((resolve) => server?.listen(0, resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('no server port');
    return address.port;
  }

  it('serves the app shell without an account', async () => {
    const port = await listen();
    const response = await fetch(`http://127.0.0.1:${port}/app/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('یادته');
    expect(response.headers.get('content-security-policy')).toContain('frame-ancestors');
  });

  it('redirects /app to /app/', async () => {
    const port = await listen();
    const response = await fetch(`http://127.0.0.1:${port}/app`, { redirect: 'manual' });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/app/');
  });

  it('refuses API calls without Telegram initData', async () => {
    const port = await listen();
    const response = await fetch(`http://127.0.0.1:${port}/app/api/me`);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'UNAUTHORIZED' });
  });
});
