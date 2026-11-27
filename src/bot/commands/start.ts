import type { AppContext } from '../context.js';
import { showMainMenu, sendText } from '../helpers.js';
import { mainMenuKeyboard } from '../keyboards/main.js';
import { welcomeText } from '../views/menu.views.js';
import { dashboardText } from '../views/dashboard.views.js';
import { welcomeKeyboard, START_ADD_PAYLOAD } from '../keyboards/start.js';
import { startAddPerson } from '../conversations/add-person.js';
import { t } from '../../shared/i18n/index.js';
import { env } from '../../config/env.js';
import { featureFlags } from '../../config/feature-flags.js';
import type { Services } from '../../container.js';
import type { FlowStore } from '../conversations/flow.store.js';

export interface StartDeps {
  services: Services;
  flowStore: FlowStore;
}

/**
 * `/start` (§10).
 *
 * One complete message, whatever the user already has: a brand new user gets the
 * explanation, a returning user gets their dashboard — which §3.1 calls the
 * bot's main screen, so it should be what `/start` lands on rather than something
 * one tap away. Either way the message carries one tappable button per section,
 * so nothing is hidden behind a guess.
 *
 *  - `?start=add` deep link from the welcome button → straight into the flow.
 */
export async function handleStart(ctx: AppContext, deps: StartDeps): Promise<void> {
  const lang = ctx.state.lang;
  const user = ctx.state.user;

  if (ctx.match === START_ADD_PAYLOAD) {
    await startAddPerson(ctx, deps.flowStore, deps.services);
    return;
  }

  if (typeof ctx.match === 'string' && ctx.match.startsWith('family_')) {
    if (!featureFlags.isEnabled('payments')) {
      await sendText(ctx, t('errors.invalidInput', lang), mainMenuKeyboard(lang));
      return;
    }
    const result = await deps.services.plans.joinFamily(
      user.id,
      ctx.match.slice('family_'.length),
    );
    const text = result.ok
      ? t('family.joined', lang)
      : result.reason === 'full'
        ? t('family.full', lang)
        : result.reason === 'own_plan'
          ? t('family.ownPlan', lang)
          : result.reason === 'owner'
            ? t('family.ownerCannotLeave', lang)
            : t('family.invalid', lang);
    await sendText(ctx, text, mainMenuKeyboard(lang));
    return;
  }

  const peopleCount = await deps.services.persons.countForUser(user.id);
  const username = ctx.me.username;
  const keyboard = welcomeKeyboard({
    username,
    lang,
    flags: featureFlags,
    webAppUrl: env.WEBAPP_BASE_URL || undefined,
  });

  // Somebody with no birthdays would only get three empty buckets, which is a
  // worse first impression than the welcome text and its add button.
  if (peopleCount > 0 && featureFlags.isEnabled('dashboard')) {
    const buckets = await deps.services.birthdays.getDashboardForUser(user.id);
    if (buckets) {
      void deps.services.analytics.track(user.id, 'feature_dashboard');
      await sendText(ctx, dashboardText(buckets, lang), keyboard);
      if (ctx.state.isNewUser) await showMainMenu(ctx);
      return;
    }
  }

  const text = welcomeText(user, ctx.state.isNewUser, peopleCount, lang);
  const body = username ? text : `${text}\n\n${t('start.ctaFallback', lang)}`;

  await sendText(ctx, body, keyboard);

  // The reply keyboard is sticky in the client, so it is only installed on the
  // very first contact; later `/start` presses keep the chat to a single message.
  if (ctx.state.isNewUser) {
    await showMainMenu(ctx);
  }
}
