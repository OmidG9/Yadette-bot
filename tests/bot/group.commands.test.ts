import { describe, expect, it } from 'vitest';
import {
  parseGroupBirthdayPayload,
  parseGroupCommand,
  parseGroupRemoveIndex,
} from '../../src/bot/conversations/group.commands.js';

describe('group command grammar', () => {
  it('parses the command family, including a bot mention', () => {
    expect(parseGroupCommand('/group')).toEqual({ action: 'list', payload: '' });
    expect(parseGroupCommand('/group@yadetteBot')).toEqual({ action: 'list', payload: '' });
    expect(parseGroupCommand('/group on')).toEqual({ action: 'on', payload: '' });
    expect(parseGroupCommand('/group off')).toEqual({ action: 'off', payload: '' });
    expect(parseGroupCommand('/group help')).toEqual({ action: 'help', payload: '' });
    expect(parseGroupCommand('/start')).toEqual({ action: 'help', payload: '' });
    expect(parseGroupCommand('/group add رضا | ۱۸ مهر')).toEqual({
      action: 'add',
      payload: 'رضا | ۱۸ مهر',
    });
    expect(parseGroupCommand('/group remove ۲')).toEqual({ action: 'remove', payload: '۲' });
  });

  it('parses a name and a Persian date around the pipe', () => {
    expect(parseGroupBirthdayPayload('رضا | ۱۸ مهر ۱۳۸۰')).toEqual({
      name: 'رضا',
      month: 7,
      day: 18,
      year: 1380,
    });
    expect(parseGroupBirthdayPayload('سارا | ۲ آبان')).toEqual({
      name: 'سارا',
      month: 8,
      day: 2,
      year: null,
    });
  });

  it('rejects a missing name/date or an unreadable date', () => {
    expect(parseGroupBirthdayPayload('رضا')).toBeNull();
    expect(parseGroupBirthdayPayload('| ۱۸ مهر')).toBeNull();
    expect(parseGroupBirthdayPayload('رضا |')).toBeNull();
    expect(parseGroupBirthdayPayload('رضا | فلان ماه')).toBeNull();
  });

  it('parses Persian remove indexes', () => {
    expect(parseGroupRemoveIndex('۲')).toBe(2);
    expect(parseGroupRemoveIndex('2')).toBe(2);
    expect(parseGroupRemoveIndex('۰')).toBeNull();
    expect(parseGroupRemoveIndex('اول')).toBeNull();
  });
});
