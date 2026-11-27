import { env } from '../../config/env.js';
import type { Language } from '../../shared/i18n/index.js';
import type { AppContext } from '../context.js';

const GROUP_TYPES = new Set(['group', 'supergroup']);

/** Group updates are not private-user updates; they must bypass hydration. */
export function isGroupChat(ctx: AppContext): boolean {
  return ctx.chat !== undefined && GROUP_TYPES.has(ctx.chat.type);
}

/** A group has no per-user language setting, so the bot default is used. */
export function groupLang(ctx: AppContext): Language {
  return ctx.state?.lang ?? env.DEFAULT_LANGUAGE;
}

/**
 * Telegram is the source of truth for group roles, not a cached flag.
 *
 * The bot must be an administrator to read other members' roles reliably; the
 * group help tells admins to grant that. A failed lookup is treated as "not an
 * admin" rather than allowing the action.
 */
export async function isGroupAdmin(ctx: AppContext): Promise<boolean> {
  if (!ctx.chat || !ctx.from) return false;
  try {
    const member = await ctx.api.getChatMember(ctx.chat.id, ctx.from.id);
    return member.status === 'creator' || member.status === 'administrator';
  } catch {
    return false;
  }
}
