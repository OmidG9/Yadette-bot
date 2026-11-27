import { currentJalaliDate } from '../../shared/utils/date.js';
import { editOrSend } from '../helpers.js';
import {
  checklistKeyboard,
  checklistText,
  datesKeyboard,
  datesText,
} from '../views/planner.views.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';

/** The planner screens render one overview message and its keyboard. */
export async function showChecklistScreen(
  ctx: AppContext,
  services: Services,
  personId: string,
): Promise<void> {
  const overview = await services.planner.getChecklist(ctx.state.user.id, personId);
  await editOrSend(
    ctx,
    checklistText(overview, ctx.state.lang),
    checklistKeyboard(personId, overview.items, ctx.state.lang),
  );
}

export async function showDatesScreen(
  ctx: AppContext,
  services: Services,
  personId: string,
): Promise<void> {
  const today = currentJalaliDate(ctx.state.user.timezone);
  const overview = await services.planner.getDates(ctx.state.user.id, personId, today);
  await editOrSend(
    ctx,
    datesText(overview, ctx.state.lang),
    datesKeyboard(personId, ctx.state.lang),
  );
}
