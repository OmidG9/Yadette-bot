import { t } from '../../shared/i18n/index.js';
import { isAppError } from '../../shared/errors/index.js';
import { editOrSend } from '../helpers.js';
import {
  startAddDate,
  startChecklistAdd,
  startChecklistRemove,
  startRemoveDate,
} from '../conversations/planner.flows.js';
import { checklistKeyboard, checklistText } from '../views/planner.views.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';
import type { FlowStore } from '../conversations/flow.store.js';

export interface PlannerCallbackDeps {
  services: Services;
  flowStore: FlowStore;
}

/** All `ck:*` callbacks: checklist screen actions. */
export async function handleChecklistCallback(
  ctx: AppContext,
  data: { kind: string; personId?: string; itemId?: string },
  deps: PlannerCallbackDeps,
): Promise<boolean> {
  const { services, flowStore } = deps;
  const userId = ctx.state.user.id;
  const lang = ctx.state.lang;

  switch (data.kind) {
    case 'ck:toggle': {
      const overview = await services.planner.toggleTask(userId, data.itemId ?? '');
      await editOrSend(
        ctx,
        checklistText(overview, lang),
        checklistKeyboard(overview.person.id, overview.items, lang),
      );
      return true;
    }

    case 'ck:add': {
      await startChecklistAdd(ctx, flowStore, data.personId ?? '');
      return true;
    }

    case 'ck:remove': {
      await startChecklistRemove(ctx, flowStore, services, data.personId ?? '');
      return true;
    }

    case 'ck:seed': {
      try {
        const overview = await services.planner.seedTemplate(userId, data.personId ?? '');
        await editOrSend(
          ctx,
          `${t('planner.checklistSeeded', lang)}\n\n${checklistText(overview, lang)}`,
          checklistKeyboard(overview.person.id, overview.items, lang),
        );
      } catch (error) {
        if (!isAppError(error) || error.code !== 'VALIDATION_ERROR') throw error;
        await editOrSend(ctx, t('planner.checklistSeedConflict', lang));
      }
      return true;
    }

    default:
      return false;
  }
}

/** All `dt:*` callbacks: important-date screen actions. */
export async function handleDatesCallback(
  ctx: AppContext,
  data: { kind: string; personId?: string; itemId?: string },
  deps: PlannerCallbackDeps,
): Promise<boolean> {
  const { services, flowStore } = deps;

  switch (data.kind) {
    case 'dt:add': {
      await startAddDate(ctx, flowStore, data.personId ?? '');
      return true;
    }

    case 'dt:remove': {
      await startRemoveDate(ctx, flowStore, services, data.personId ?? '');
      return true;
    }

    default:
      return false;
  }
}
