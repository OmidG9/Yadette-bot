import { describe, expect, it } from 'vitest';
import {
  parsePoolAmount,
  parsePoolCommand,
  parsePoolCreationPayload,
  parsePoolPrivacy,
} from '../../src/bot/conversations/group-pool.commands.js';

describe('pool command grammar', () => {
  it('parses the command family, including a bot mention', () => {
    expect(parsePoolCommand('/pool')).toEqual({ action: 'show', payload: '' });
    expect(parsePoolCommand('/pool@yadetteBot')).toEqual({ action: 'show', payload: '' });
    expect(parsePoolCommand('/pool help')).toEqual({ action: 'help', payload: '' });
    expect(parsePoolCommand('/pool new کادوی علی | ۶٬۰۰۰٬۰۰۰')).toEqual({
      action: 'create',
      payload: 'کادوی علی | ۶٬۰۰۰٬۰۰۰',
    });
    expect(parsePoolCommand('/pool pay ۱٬۰۰۰٬۰۰۰')).toEqual({
      action: 'contribute',
      payload: '۱٬۰۰۰٬۰۰۰',
    });
    expect(parsePoolCommand('/pool remove')).toEqual({ action: 'remove', payload: '' });
    expect(parsePoolCommand('/pool delete')).toEqual({ action: 'delete', payload: '' });
    expect(parsePoolCommand('/pool privacy name')).toEqual({
      action: 'privacy',
      payload: 'name',
    });
  });

  it('treats an unknown subcommand as help', () => {
    expect(parsePoolCommand('/pool whatever')).toEqual({ action: 'help', payload: '' });
    expect(parsePoolCommand('/other')).toEqual({ action: 'help', payload: '' });
  });

  it('parses a creation payload with an optional privacy mode', () => {
    expect(parsePoolCreationPayload('کادوی تولد علی | ۶٬۰۰۰٬۰۰۰')).toEqual({
      title: 'کادوی تولد علی',
      targetAmount: 6_000_000,
      privacy: 'NAME_AMOUNT',
    });
    expect(parsePoolCreationPayload('کادوی علی | 6000000 | name')).toEqual({
      title: 'کادوی علی',
      targetAmount: 6_000_000,
      privacy: 'NAME_ONLY',
    });
    expect(parsePoolCreationPayload('کادوی علی | 6000000 | anonymous')?.privacy).toBe('ANONYMOUS');
  });

  it('rejects malformed creation payloads', () => {
    expect(parsePoolCreationPayload('کادوی علی')).toBeNull();
    expect(parsePoolCreationPayload('| ۶۰۰۰۰۰۰')).toBeNull();
    expect(parsePoolCreationPayload('کادوی علی | هزار')).toBeNull();
    expect(parsePoolCreationPayload('کادوی علی | ۶۰۰۰۰۰۰ | secret')).toBeNull();
    expect(parsePoolCreationPayload('a | 1 | name | extra')).toBeNull();
  });

  it('parses Persian/Arabic amounts with separators and a unit', () => {
    expect(parsePoolAmount('۶٬۰۰۰٬۰۰۰')).toBe(6_000_000);
    expect(parsePoolAmount('6,000,000 تومان')).toBe(6_000_000);
    expect(parsePoolAmount('۱ ۲۰۰ ۰۰۰ ت')).toBe(1_200_000);
    expect(parsePoolAmount('٥٠٠٠٠٠')).toBe(500_000);
  });

  it('rejects zero, negative, fractional and non-numeric amounts', () => {
    expect(parsePoolAmount('۰')).toBeNull();
    expect(parsePoolAmount('-500')).toBeNull();
    expect(parsePoolAmount('1.5')).toBeNull();
    expect(parsePoolAmount('هزار')).toBeNull();
    expect(parsePoolAmount('')).toBeNull();
  });

  it('parses privacy aliases', () => {
    expect(parsePoolPrivacy('amount')).toBe('NAME_AMOUNT');
    expect(parsePoolPrivacy('name-amount')).toBe('NAME_AMOUNT');
    expect(parsePoolPrivacy('NAME_ONLY')).toBe('NAME_ONLY');
    expect(parsePoolPrivacy('name')).toBe('NAME_ONLY');
    expect(parsePoolPrivacy('anon')).toBe('ANONYMOUS');
    expect(parsePoolPrivacy('ناشناس')).toBe('ANONYMOUS');
    expect(parsePoolPrivacy('secret')).toBeNull();
  });
});
