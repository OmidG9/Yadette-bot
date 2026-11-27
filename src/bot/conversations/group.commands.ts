import { normalizeDigits, parseBirthDate } from '../../shared/utils/date.js';

export type GroupCommand = 'list' | 'help' | 'add' | 'remove' | 'on' | 'off';

export interface ParsedGroupCommand {
  action: GroupCommand;
  payload: string;
}

/**
 * `/group` is a command family, not a conversation flow.
 *
 * It runs in a group where there is no private user state to attach a flow to,
 * so the whole grammar is parsed here and covered by tests. `/start` in a group
 * shows the same help screen.
 */
export function parseGroupCommand(raw: string): ParsedGroupCommand {
  const text = raw.trim();
  if (text === '/start' || text.startsWith('/start@')) return { action: 'help', payload: '' };

  const match = /^\/group(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(text);
  if (!match) return { action: 'help', payload: '' };

  const rest = (match[1] ?? '').trim();
  if (!rest) return { action: 'list', payload: '' };

  const [head, ...tail] = rest.split(/\s+/);
  const payload = tail.join(' ').trim();
  const action = (head ?? '').toLowerCase();

  if (action === 'add') return { action: 'add', payload };
  if (action === 'remove' || action === 'del' || action === 'rm') {
    return { action: 'remove', payload };
  }
  if (action === 'on') return { action: 'on', payload: '' };
  if (action === 'off') return { action: 'off', payload: '' };
  if (action === 'help') return { action: 'help', payload: '' };

  return { action: 'help', payload: '' };
}

export interface GroupBirthdayPayload {
  name: string;
  month: number;
  day: number;
  year: number | null;
}

/**
 * `/group add رضا | ۱۸ مهر ۱۳۸۰`
 *
 * The name is before the pipe and the date after it, so a name containing a
 * space or the word «مهر» cannot be mistaken for the date.
 */
export function parseGroupBirthdayPayload(payload: string): GroupBirthdayPayload | null {
  const separator = payload.indexOf('|');
  if (separator === -1) return null;

  const name = payload.slice(0, separator).trim();
  const date = payload.slice(separator + 1).trim();
  if (!name || !date) return null;

  const parsed = parseBirthDate(date);
  if (!parsed.ok) return null;

  return { name, month: parsed.month, day: parsed.day, year: parsed.year };
}

/** 1-based index printed by the group list. */
export function parseGroupRemoveIndex(payload: string): number | null {
  const normalized = normalizeDigits(payload).trim();
  if (!/^\d{1,3}$/.test(normalized)) return null;

  const value = Number(normalized);
  return value >= 1 ? value : null;
}
