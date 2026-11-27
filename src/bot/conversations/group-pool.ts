import { t } from '../../shared/i18n/index.js';
import { isAppError } from '../../shared/errors/index.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { sendText } from '../helpers.js';
import { groupLang, isGroupAdmin } from './group.auth.js';
import {
  parsePoolAmount,
  parsePoolCommand,
  parsePoolCreationPayload,
  parsePoolPrivacy,
} from './group-pool.commands.js';
import {
  poolHelpText,
  poolOverviewText,
  poolProgressText,
  privacyLabel,
} from '../views/group-pool.views.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';

/**
 * `/pool` family in a Telegram group.
 *
 * Any member may record their own share; creating a pool, deleting it and
 * changing its privacy are admin-only. The handler re-checks the Telegram role
 * for every mutation instead of trusting an earlier message.
 */
export async function handlePoolCommand(
  ctx: AppContext,
  services: Services,
  raw: string,
): Promise<void> {
  if (!ctx.chat) return;

  const lang = groupLang(ctx);
  const chatId = String(ctx.chat.id);
  const parsed = parsePoolCommand(raw);

  await services.groups.register(chatId, ctx.chat.title ?? 'گروه');

  if (parsed.action === 'help') {
    await sendText(ctx, poolHelpText(lang));
    return;
  }

  if (parsed.action === 'show') {
    const overview = await services.groupPools.getOverview(chatId);
    await sendText(ctx, overview?.pool ? poolOverviewText(overview, lang) : t('pool.none', lang));
    return;
  }

  if (
    (parsed.action === 'create' || parsed.action === 'delete' || parsed.action === 'privacy') &&
    !(await isGroupAdmin(ctx))
  ) {
    await sendText(ctx, t('pool.adminOnly', lang));
    return;
  }

  if (parsed.action === 'create') {
    const values = parsePoolCreationPayload(parsed.payload);
    if (!values) {
      await sendText(ctx, t('pool.invalidCreate', lang));
      return;
    }

    try {
      const overview = await services.groupPools.create(
        chatId,
        values,
        ctx.from ? String(ctx.from.id) : null,
      );
      await sendText(
        ctx,
        `${t('pool.created', lang, {
          title: escapeHtml(truncate(values.title, 80)),
        })}\n\n${poolOverviewText(overview, lang)}`,
      );
    } catch (error) {
      if (isAppError(error) && error.code === 'CONFLICT') {
        await sendText(ctx, t('pool.exists', lang));
        return;
      }
      if (isAppError(error) && error.code === 'VALIDATION_ERROR') {
        await sendText(ctx, t('pool.invalidCreate', lang));
        return;
      }
      throw error;
    }
    return;
  }

  if (parsed.action === 'contribute') {
    if (!ctx.from) return;
    const amount = parsePoolAmount(parsed.payload);
    if (amount === null) {
      await sendText(ctx, t('pool.invalidAmount', lang));
      return;
    }

    try {
      const { overview, created } = await services.groupPools.contribute(chatId, {
        contributorTelegramId: String(ctx.from.id),
        displayName: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' '),
        amount,
      });
      await sendText(
        ctx,
        `${t(created ? 'pool.contributed' : 'pool.updated', lang)}\n\n${poolProgressText(
          overview,
          lang,
        )}`,
      );
    } catch (error) {
      if (isAppError(error) && error.code === 'NOT_FOUND') {
        await sendText(ctx, t('pool.noPool', lang));
        return;
      }
      if (isAppError(error) && error.code === 'VALIDATION_ERROR') {
        const reason = error.options.context?.reason;
        await sendText(ctx, t(reason === 'full' ? 'pool.full' : 'pool.invalidAmount', lang));
        return;
      }
      throw error;
    }
    return;
  }

  if (parsed.action === 'remove') {
    if (!ctx.from) return;
    try {
      const removed = await services.groupPools.removeContribution(chatId, String(ctx.from.id));
      await sendText(ctx, t(removed ? 'pool.removed' : 'pool.notContributed', lang));
    } catch (error) {
      if (isAppError(error) && error.code === 'NOT_FOUND') {
        await sendText(ctx, t('pool.noPool', lang));
        return;
      }
      throw error;
    }
    return;
  }

  if (parsed.action === 'privacy') {
    const privacy = parsePoolPrivacy(parsed.payload);
    if (!privacy) {
      await sendText(ctx, t('pool.invalidPrivacy', lang));
      return;
    }

    try {
      const overview = await services.groupPools.setPrivacy(chatId, privacy);
      await sendText(
        ctx,
        `${t('pool.privacyChanged', lang, {
          privacy: privacyLabel(privacy, lang),
        })}\n\n${poolOverviewText(overview, lang)}`,
      );
    } catch (error) {
      if (isAppError(error) && error.code === 'NOT_FOUND') {
        await sendText(ctx, t('pool.noPool', lang));
        return;
      }
      throw error;
    }
    return;
  }

  if (parsed.action === 'delete') {
    try {
      await services.groupPools.delete(chatId);
      await sendText(ctx, t('pool.deleted', lang));
    } catch (error) {
      if (isAppError(error) && error.code === 'NOT_FOUND') {
        await sendText(ctx, t('pool.noPool', lang));
        return;
      }
      throw error;
    }
  }
}
