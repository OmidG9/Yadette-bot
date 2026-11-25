import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEEN_WRITE_INTERVAL_MS, UserService } from '../../src/modules/users/user.service.js';
import { FakeUserRepository, fakeUser } from '../helpers/fakes.js';
import type { UpsertTelegramUserInput, UserRecord } from '../../src/modules/users/user.types.js';

const TELEGRAM_ID = '708005947';

describe('UserService.deleteAccount', () => {
  let repository: FakeUserRepository;
  let service: UserService;

  beforeEach(() => {
    repository = new FakeUserRepository([fakeUser({ id: 'user1', telegramId: TELEGRAM_ID })]);
    service = new UserService(repository, 'Asia/Tehran');
  });

  it('removes the user so nothing identifies them any more', async () => {
    await service.deleteAccount('user1');

    expect(repository.count()).toBe(0);
    await expect(service.findById('user1')).resolves.toBeNull();
  });

  /**
   * The confirm button is one tap away from a duplicate send, and Telegram
   * delivers callbacks at-least-once: erasing twice must not throw.
   */
  it('is idempotent, so a double tap cannot fail', async () => {
    await service.deleteAccount('user1');
    await expect(service.deleteAccount('user1')).resolves.toBeUndefined();
  });

  it('leaves other users untouched', async () => {
    repository = new FakeUserRepository([
      fakeUser({ id: 'user1', telegramId: TELEGRAM_ID }),
      fakeUser({ id: 'user2', telegramId: '708005948' }),
    ]);
    service = new UserService(repository, 'Asia/Tehran');

    await service.deleteAccount('user1');

    expect(repository.count()).toBe(1);
    await expect(service.findById('user2')).resolves.toMatchObject({ id: 'user2' });
  });

  it('lets the same Telegram id start over as a brand new user', async () => {
    await service.deleteAccount('user1');

    const { user, created } = await service.getOrCreate({
      telegramId: TELEGRAM_ID,
      firstName: 'Sara',
    });

    expect(created).toBe(true);
    expect(user.id).not.toBe('user1');
    expect(user.timezone).toBe('Asia/Tehran');
    expect(user.reminderEnabled).toBe(true);
  });
});

describe('UserService.getOrCreate', () => {
  it('rejects a telegram id that is not numeric', async () => {
    const service = new UserService(new FakeUserRepository([]), 'Asia/Tehran');
    await expect(service.getOrCreate({ telegramId: 'not-an-id' })).rejects.toThrow();
  });

  it('never duplicates a user on repeated /start', async () => {
    const existing: UserRecord = fakeUser({ id: 'user1', telegramId: TELEGRAM_ID });
    const service = new UserService(new FakeUserRepository([existing]), 'Asia/Tehran');

    const first = await service.getOrCreate({ telegramId: TELEGRAM_ID, firstName: 'Changed' });
    const second = await service.getOrCreate({ telegramId: TELEGRAM_ID, firstName: 'Changed' });

    expect(first.created).toBe(false);
    expect(second.created).toBe(false);
    expect(second.user.id).toBe('user1');
  });

  /**
   * Two updates from a brand-new user can race: both read "no user" and both
   * insert. The loser gets the unique-constraint error and must re-read the
   * winner instead of showing a generic error on the user's first message.
   */
  it('recovers when a concurrent first contact wins the insert race', async () => {
    class RacingUserRepository extends FakeUserRepository {
      override async create(input: UpsertTelegramUserInput): Promise<UserRecord> {
        // Simulate the other worker committing between our SELECT and INSERT.
        await super.create(input);
        throw new Error('Unique constraint failed on telegramId');
      }
    }

    const repository = new RacingUserRepository([]);
    const service = new UserService(repository, 'Asia/Tehran');

    const result = await service.getOrCreate({ telegramId: TELEGRAM_ID, firstName: 'Sara' });

    expect(result.created).toBe(false);
    expect(result.user.telegramId).toBe(TELEGRAM_ID);
    expect(repository.count()).toBe(1);
  });
});

describe('UserService.markSeen', () => {
  class CountingUserRepository extends FakeUserRepository {
    touches = 0;

    override async touchLastSeen(): Promise<void> {
      this.touches += 1;
    }
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes lastSeenAt at most once per interval', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-25T10:00:00.000Z'));

    const repository = new CountingUserRepository([]);
    const service = new UserService(repository, 'Asia/Tehran');

    await service.markSeen('user1');
    await service.markSeen('user1');
    expect(repository.touches).toBe(1);

    vi.setSystemTime(new Date(Date.now() + SEEN_WRITE_INTERVAL_MS + 1));
    await service.markSeen('user1');
    expect(repository.touches).toBe(2);
  });

  it('does not hide a failed write for the whole interval', async () => {
    class FailingUserRepository extends FakeUserRepository {
      attempts = 0;

      override async touchLastSeen(): Promise<void> {
        this.attempts += 1;
        if (this.attempts === 1) throw new Error('database unavailable');
      }
    }

    const repository = new FailingUserRepository([]);
    const service = new UserService(repository, 'Asia/Tehran');

    await expect(service.markSeen('user1')).rejects.toThrow('database unavailable');
    await expect(service.markSeen('user1')).resolves.toBeUndefined();
    expect(repository.attempts).toBe(2);
  });
});
