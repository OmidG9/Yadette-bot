import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { validateInitData } from '../../src/modules/miniapp/miniapp.auth.js';

const TOKEN = '123456:test-bot-token-for-mini-app';

function sign(
  token: string,
  user: { id: number; first_name?: string; username?: string },
  authDate = Math.floor(Date.now() / 1000),
): string {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    query_id: 'AAH-test',
    user: JSON.stringify(user),
  });

  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  params.set('hash', createHmac('sha256', secret).update(dataCheckString).digest('hex'));
  return params.toString();
}

describe('validateInitData', () => {
  it('accepts a signed Telegram user and extracts the profile', () => {
    const profile = validateInitData(
      sign(TOKEN, { id: 123, first_name: 'سارا', username: 'sara' }),
      TOKEN,
    );

    expect(profile).toEqual({
      telegramId: '123',
      firstName: 'سارا',
      lastName: null,
      username: 'sara',
    });
  });

  it('rejects a payload whose user was changed after signing', () => {
    const initData = sign(TOKEN, { id: 123, first_name: 'سارا' });
    const tampered = initData.replace('%22id%22%3A123', '%22id%22%3A999');

    expect(validateInitData(tampered, TOKEN)).toBeNull();
  });

  it('rejects a signature made with another bot token', () => {
    const initData = sign('999:another-token', { id: 123 });

    expect(validateInitData(initData, TOKEN)).toBeNull();
  });

  it('rejects an old session, even with a valid signature', () => {
    const old = Math.floor(Date.now() / 1000) - 25 * 60 * 60;
    const initData = sign(TOKEN, { id: 123 }, old);

    expect(validateInitData(initData, TOKEN)).toBeNull();
  });

  it('rejects missing or malformed input', () => {
    expect(validateInitData('', TOKEN)).toBeNull();
    expect(validateInitData('auth_date=1&user=%7B%7D', TOKEN)).toBeNull();
  });
});
