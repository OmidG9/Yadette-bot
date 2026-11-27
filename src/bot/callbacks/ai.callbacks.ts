import { t } from '../../shared/i18n/index.js';
import { featureFlags } from '../../config/feature-flags.js';
import { isAppError } from '../../shared/errors/index.js';
import { toPersianDigits } from '../../shared/utils/date.js';
import {
  AIBudgetError,
  AIConsentRequiredError,
  AINotConfiguredError,
  AIQuotaExceededError,
  AIUnavailableError,
} from '../../modules/ai/ai.errors.js';
import { isAITone } from '../../modules/ai/ai.types.js';
import { ackCallback, editOrSend } from '../helpers.js';
import { aiMenuKeyboard, aiConsentKeyboard, aiResultKeyboard, aiToneKeyboard } from '../keyboards/ai.js';
import {
  aiConsentText,
  aiGiftText,
  aiMenuText,
  aiMessageText,
  aiStoryText,
  aiToneText,
  aiWorkingText,
} from '../views/ai.views.js';
import { showPersonScreen } from './person.callbacks.js';
import type { AppContext } from '../context.js';
import type { CallbackData } from './data.js';
import type { Services } from '../../container.js';
import type { FlowStore } from '../conversations/flow.store.js';

export interface AICallbackDeps {
  services: Services;
  flowStore: FlowStore;
}

/**
 * Phase 3 — the assistant's Telegram surface.
 *
 * Every entry re-checks the feature flag, provider configuration and consent;
 * a stale button from chat history cannot bypass any of them. The expensive
 * call is always preceded by a visible "working" edit so a slow provider does
 * not look like a dead button.
 */
export async function handleAICallback(
  ctx: AppContext,
  data: CallbackData,
  deps: AICallbackDeps,
): Promise<boolean> {
  if (!featureFlags.isEnabled('ai')) return false;

  const { services } = deps;
  const lang = ctx.state.lang;
  const userId = ctx.state.user.id;
  const personId = data.personId ?? '';
  if (!personId) return false;

  if (!services.ai.available) {
    await ackCallback(ctx);
    await editOrSend(ctx, t('ai.notConfigured', lang), aiResultKeyboard(personId, lang));
    return true;
  }

  if (data.kind === 'ai:consent') {
    await ackCallback(ctx);
    await showConsent(ctx, personId);
    return true;
  }

  if (data.kind === 'ai:consent:yes') {
    await ackCallback(ctx);
    const settings = await services.settings.grantAiConsent(userId);
    // The hydrated user is a snapshot; refresh it so the next screen and the
    // keyboard reflect the new consent without waiting for the next update.
    ctx.state.user = {
      ...ctx.state.user,
      aiConsentAt: settings.aiConsentAt ?? new Date(),
      aiConsentVersion: settings.aiConsentVersion ?? null,
    };
    await showAssistant(ctx, services, personId, t('ai.consentGranted', lang));
    return true;
  }

  if (data.kind === 'ai:consent:no') {
    await ackCallback(ctx);
    await showPersonScreen(ctx, services, personId);
    return true;
  }

  if (!(await services.settings.hasAiConsent(userId))) {
    await ackCallback(ctx);
    await showConsent(ctx, personId);
    return true;
  }

  switch (data.kind) {
    case 'ai:menu': {
      await ackCallback(ctx);
      await showAssistant(ctx, services, personId);
      return true;
    }

    case 'ai:message': {
      await ackCallback(ctx);
      const person = await services.persons.getForUser(userId, personId);
      await editOrSend(ctx, aiToneText(person.name, lang), aiToneKeyboard(person.id, lang));
      return true;
    }

    case 'ai:gift': {
      await ackCallback(ctx);
      await editOrSend(ctx, aiWorkingText(lang));
      try {
        const result = await services.ai.suggestGifts(userId, personId);
        await editOrSend(
          ctx,
          aiGiftText(result, lang),
          aiResultKeyboard(personId, lang),
        );
        void services.analytics.track(userId, 'feature_ai');
      } catch (error) {
        await showAiError(ctx, personId, error);
      }
      return true;
    }

    case 'ai:tone': {
      const tone = data.tone;
      if (!tone || !isAITone(tone)) return false;

      await ackCallback(ctx);
      await editOrSend(ctx, aiWorkingText(lang));
      try {
        const person = await services.persons.getForUser(userId, personId);
        const result = await services.ai.generateBirthdayMessage(userId, person.id, tone);
        await editOrSend(
          ctx,
          aiMessageText(person.name, result.text, tone, lang),
          aiResultKeyboard(personId, lang),
        );
        void services.analytics.track(userId, 'feature_ai');
      } catch (error) {
        await showAiError(ctx, personId, error);
      }
      return true;
    }

    case 'ai:story': {
      await ackCallback(ctx);
      await editOrSend(ctx, aiWorkingText(lang));
      try {
        const person = await services.persons.getForUser(userId, personId);
        const result = await services.ai.generateStoryCaption(userId, person.id);
        await editOrSend(
          ctx,
          aiStoryText(person.name, result, lang),
          aiResultKeyboard(personId, lang),
        );
        void services.analytics.track(userId, 'feature_ai');
      } catch (error) {
        await showAiError(ctx, personId, error);
      }
      return true;
    }

    default:
      return false;
  }
}

async function showConsent(ctx: AppContext, personId: string): Promise<void> {
  await editOrSend(ctx, aiConsentText(ctx.state.lang), aiConsentKeyboard(personId, ctx.state.lang));
}

async function showAssistant(
  ctx: AppContext,
  services: Services,
  personId: string,
  notice?: string,
): Promise<void> {
  const person = await services.persons.getForUser(ctx.state.user.id, personId);
  void services.analytics.track(ctx.state.user.id, 'feature_ai');

  const body = aiMenuText(person.name, ctx.state.lang);
  await editOrSend(
    ctx,
    notice ? `${notice}\n\n${body}` : body,
    aiMenuKeyboard(person.id, ctx.state.lang),
  );
}

/**
 * Maps a domain error to product copy, then returns to the assistant screen.
 * Unknown errors are rethrown so `bot.catch` still logs and answers generically.
 */
async function showAiError(
  ctx: AppContext,
  personId: string,
  error: unknown,
): Promise<void> {
  const lang = ctx.state.lang;
  let message: string;

  if (error instanceof AIConsentRequiredError) {
    await showConsent(ctx, personId);
    return;
  }

  if (error instanceof AIQuotaExceededError) {
    message =
      error.scope === 'minute'
        ? t('ai.rateMinute', lang, {
            seconds: toPersianDigits(error.retryAfterSeconds ?? 60),
          })
        : t('ai.rateDay', lang);
  } else if (error instanceof AIBudgetError) {
    message = t('ai.noBudgetMatch', lang);
  } else if (error instanceof AINotConfiguredError) {
    message = t('ai.notConfigured', lang);
  } else if (error instanceof AIUnavailableError) {
    message = t('ai.unavailable', lang);
  } else if (isAppError(error) && error.code === 'AI_INVALID_OUTPUT') {
    message = t('ai.unavailable', lang);
  } else {
    throw error;
  }

  await editOrSend(ctx, message, aiResultKeyboard(personId, lang));
}
