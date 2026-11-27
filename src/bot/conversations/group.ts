import type { Bot, MiddlewareFn } from 'grammy';
import { featureFlags } from '../../config/feature-flags.js';
import { t } from '../../shared/i18n/index.js';
import { isAppError } from '../../shared/errors/index.js';
import { sendText } from '../helpers.js';
import {
  parseGroupBirthdayPayload,
  parseGroupCommand,
  parseGroupRemoveIndex,
} from './group.commands.js';
import { groupLang, isGroupAdmin, isGroupChat } from './group.auth.js';
import { handlePoolCommand } from './group-pool.js';
import { groupOverviewText } from '../views/group.views.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';

async function sendOverview(ctx: AppContext, services: Services): Promise<void> {
  if (!ctx.chat) return;
  const overview = await services.groups.getOverview(String(ctx.chat.id));
  if (!overview) {
    await sendText(ctx, t('group.empty', groupLang(ctx)));
    return;
  }
  await sendText(ctx, groupOverviewText(overview, groupLang(ctx)));
}

/**
 * `/group` family in a Telegram group.
 *
 * No private flow state is involved: the group chat itself is the context, and
 * every mutating action re-checks Telegram's administrator status rather than
 * trusting a cached role.
 */
export async function handleGroupCommand(
  ctx: AppContext,
  services: Services,
  raw: string,
): Promise<void> {
  if (!ctx.chat) return;
  const lang = groupLang(ctx);
  const chatId = String(ctx.chat.id);
  const parsed = parseGroupCommand(raw);

  await services.groups.register(chatId, ctx.chat.title ?? 'گروه');

  if (parsed.action === 'help') {
    await sendText(ctx, t('group.intro', lang, { help: t('group.help', lang) }));
    return;
  }

  if (parsed.action === 'list') {
    await sendOverview(ctx, services);
    return;
  }

  if (!(await isGroupAdmin(ctx))) {
    await sendText(ctx, t('group.adminOnly', lang));
    return;
  }

  try {
    if (parsed.action === 'on' || parsed.action === 'off') {
      await services.groups.setAnnouncements(chatId, parsed.action === 'on');
      await sendText(ctx, t(parsed.action === 'on' ? 'group.enabled' : 'group.disabled', lang));
      return;
    }

    if (parsed.action === 'add') {
      const birthday = parseGroupBirthdayPayload(parsed.payload);
      if (!birthday) {
        await sendText(ctx, `${t('group.invalid', lang)}\n\n${t('group.addUsage', lang)}`);
        return;
      }

      await services.groups.addBirthday(chatId, ctx.chat.title ?? 'گروه', {
        name: birthday.name,
        month: birthday.month,
        day: birthday.day,
        year: birthday.year,
        createdByTelegramId: ctx.from ? String(ctx.from.id) : null,
      });
      await sendText(ctx, t('group.added', lang, { name: birthday.name }));
      await sendOverview(ctx, services);
      return;
    }

    if (parsed.action === 'remove') {
      const index = parseGroupRemoveIndex(parsed.payload);
      if (!index) {
        await sendText(ctx, `${t('group.notFound', lang)}\n\n${t('group.help', lang)}`);
        return;
      }

      const removed = await services.groups.removeBirthday(chatId, index);
      await sendText(ctx, t('group.removed', lang, { name: removed.name }));
      await sendOverview(ctx, services);
      return;
    }
  } catch (error) {
    if (!isAppError(error)) throw error;
    const message =
      error.code === 'VALIDATION_ERROR' ? t('group.invalid', lang) : t('group.notFound', lang);
    await sendText(ctx, message);
  }
}

/**
 * Must run before `hydrateUser`: group updates have no private user, and the
 * bot's private conversation middleware must never see them.
 */
export function createGroupMiddleware(services: Services): MiddlewareFn<AppContext> {
  return async (ctx, next) => {
    if (!isGroupChat(ctx)) {
      await next();
      return;
    }

    if (!featureFlags.isEnabled('groups')) return;

    const text = ctx.message?.text?.trim();
    if (!text) return;

    // These are private-chat commands. Answering with a clear hint is better
    // than swallowing them or bouncing them into the private-flow middleware.
    const command = text.split(/\s+/)[0]?.split('@')[0]?.toLowerCase();
    const privateOnlyCommands = ['/health', '/stats', '/admin', '/app', '/plans', '/payments'];
    if (command && privateOnlyCommands.includes(command)) {
      await sendText(ctx, t('group.privateOnly', groupLang(ctx)));
      return;
    }

    const startsPoolCommand =
      text === '/pool' || text.startsWith('/pool ') || text.startsWith('/pool@');
    if (startsPoolCommand) {
      await handlePoolCommand(ctx, services, text);
      return;
    }

    const startsGroupCommand =
      text === '/start' ||
      text.startsWith('/start@') ||
      text === '/group' ||
      text.startsWith('/group ') ||
      text.startsWith('/group@');

    if (startsGroupCommand) {
      await handleGroupCommand(ctx, services, text);
    }
    // Any other group chatter is deliberately ignored.
  };
}

/** Bot added to / removed from a group. */
export function registerGroupUpdates(bot: Bot<AppContext>, services: Services): void {
  bot.on('my_chat_member', async (ctx) => {
    if (!featureFlags.isEnabled('groups')) return;
    if (!ctx.chat || !isGroupChat(ctx)) return;

    const status = ctx.myChatMember.new_chat_member.status;
    const chatId = String(ctx.chat.id);

    if (status === 'left' || status === 'kicked') {
      await services.groups.forgetGroup(chatId);
      return;
    }

    if (status === 'member' || status === 'administrator') {
      await services.groups.register(chatId, ctx.chat.title ?? 'گروه');
      await sendText(
        ctx,
        t('group.intro', groupLang(ctx), { help: t('group.help', groupLang(ctx)) }),
      );
    }
  });
}
