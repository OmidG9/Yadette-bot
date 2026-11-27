import { editOrSend } from '../helpers.js';
import { historyKeyboard, historyText } from '../views/personalization.views.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';

/** The §9.4 profile screen: birthday, interests, budget and full history. */
export async function showHistoryScreen(
  ctx: AppContext,
  services: Services,
  personId: string,
): Promise<void> {
  const history = await services.personalization.getHistory(ctx.state.user.id, personId);
  await editOrSend(
    ctx,
    historyText(history, ctx.state.lang, ctx.state.user.timezone),
    historyKeyboard(personId, ctx.state.lang),
  );
}
