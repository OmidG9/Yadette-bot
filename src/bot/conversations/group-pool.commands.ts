import { normalizeDigits } from '../../shared/utils/date.js';
import type { GroupPoolPrivacy } from '../../modules/groups/group-pool.types.js';

export type GroupPoolCommand =
  'show' | 'help' | 'create' | 'contribute' | 'remove' | 'delete' | 'privacy';

export interface ParsedGroupPoolCommand {
  action: GroupPoolCommand;
  payload: string;
}

/**
 * `/pool` command family.
 *
 * Like `/group`, this is parsed as a whole instead of using a private
 * conversation flow: a group has no per-user flow state, and every member is a
 * possible caller.
 */
export function parsePoolCommand(raw: string): ParsedGroupPoolCommand {
  const match = /^\/pool(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(raw.trim());
  if (!match) return { action: 'help', payload: '' };

  const rest = (match[1] ?? '').trim();
  if (!rest) return { action: 'show', payload: '' };

  const [head, ...tail] = rest.split(/\s+/);
  const payload = tail.join(' ').trim();
  const action = (head ?? '').toLowerCase();

  if (action === 'new' || action === 'create') return { action: 'create', payload };
  if (action === 'pay' || action === 'contribute' || action === 'share') {
    return { action: 'contribute', payload };
  }
  if (action === 'remove' || action === 'cancel' || action === 'undo') {
    return { action: 'remove', payload: '' };
  }
  if (action === 'delete' || action === 'end' || action === 'close') {
    return { action: 'delete', payload: '' };
  }
  if (action === 'privacy' || action === 'show-mode') {
    return { action: 'privacy', payload };
  }
  if (action === 'help') return { action: 'help', payload: '' };

  return { action: 'help', payload: '' };
}

export interface PoolCreationPayload {
  title: string;
  targetAmount: number;
  privacy: GroupPoolPrivacy;
}

/**
 * `/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰ | name-amount`
 *
 * The title is before the first pipe, so a title containing spaces is safe.
 * Privacy is optional and defaults to showing both name and amount.
 */
export function parsePoolCreationPayload(payload: string): PoolCreationPayload | null {
  const parts = payload.split('|').map((part) => part.trim());
  if (parts.length < 2 || parts.length > 3) return null;

  const title = parts[0] ?? '';
  const amount = parsePoolAmount(parts[1] ?? '');
  if (!title || amount === null) return null;

  const privacy = parts.length === 3 ? parsePoolPrivacy(parts[2] ?? '') : 'NAME_AMOUNT';
  if (!privacy) return null;

  return { title, targetAmount: amount, privacy };
}

/**
 * Accepts Persian/Arabic digits, thousands separators and a trailing unit.
 * Rejects zero, fractions and values outside JavaScript's safe range.
 */
export function parsePoolAmount(raw: string): number | null {
  const normalized = normalizeDigits(raw.trim())
    .replace(/(?:تومان|تومن|تومنی|ریال|ت)\s*$/u, '')
    .replace(/[٬,_\s]/g, '');

  if (!/^\d+$/.test(normalized)) return null;

  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

/** `amount` (name + amount), `name` (name only), `anonymous` (neither). */
export function parsePoolPrivacy(raw: string): GroupPoolPrivacy | null {
  const value = normalizeDigits(raw)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');

  if (value === 'amount' || value === 'full' || value === 'nameamount' || value === 'مبلغ') {
    return 'NAME_AMOUNT';
  }
  if (value === 'name' || value === 'nameonly' || value === 'نام') return 'NAME_ONLY';
  if (value === 'anon' || value === 'anonymous' || value === 'ناشناس' || value === 'بدوننام') {
    return 'ANONYMOUS';
  }
  return null;
}
