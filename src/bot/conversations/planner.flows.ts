import { z } from 'zod';
import { t } from '../../shared/i18n/index.js';
import { isAppError, ValidationError } from '../../shared/errors/index.js';
import { currentJalaliDate, normalizeDigits, parseBirthDate } from '../../shared/utils/date.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { editOrSend } from '../helpers.js';
import { cancelKeyboard } from '../keyboards/reminder.js';
import { personCallback } from '../callbacks/data.js';
import {
  checklistKeyboard,
  checklistListText,
  checklistText,
  datesKeyboard,
  datesText,
  dateLabel,
} from '../views/planner.views.js';
import { showChecklistScreen, showDatesScreen } from './planner.screens.js';
import type { AppContext } from '../context.js';
import type { Services } from '../../container.js';
import type { FlowDefinition, FlowState } from './flow.js';
import type { FlowStore } from './flow.store.js';
import type {
  ImportantDateRecurrence,
  ImportantDateType,
} from '../../modules/planner/planner.types.js';

const personSchema = z.object({ personId: z.string().min(1) });

function readPersonId(state: FlowState): string {
  const parsed = personSchema.safeParse(state.data);
  if (!parsed.success) throw new ValidationError('Corrupt planner flow state');
  return parsed.data.personId;
}

/** 1-based index typed by the user in a remove prompt. */
export function parsePlannerIndex(raw: string): number | null {
  const normalized = normalizeDigits(raw).trim();
  if (!/^\d{1,3}$/.test(normalized)) return null;
  const value = Number(normalized);
  return value >= 1 ? value : null;
}

export interface ParsedDateSpec {
  type: ImportantDateType;
  title: string | null;
  month: number;
  day: number;
  year: number | null;
  recurrence: ImportantDateRecurrence;
}

const TYPE_TOKENS: Record<string, ImportantDateType> = {
  anniversary: 'ANNIVERSARY',
  سالگرد: 'ANNIVERSARY',
  wedding: 'WEDDING',
  ازدواج: 'WEDDING',
  friendship: 'FRIENDSHIP',
  دوستی: 'FRIENDSHIP',
  رفاقت: 'FRIENDSHIP',
  custom: 'CUSTOM',
  سفارشی: 'CUSTOM',
  رویداد: 'CUSTOM',
};

const RECURRENCE_TOKENS: Record<string, ImportantDateRecurrence> = {
  yearly: 'YEARLY',
  سالانه: 'YEARLY',
  تکرار: 'YEARLY',
  تکرارشونده: 'YEARLY',
  once: 'NONE',
  one: 'NONE',
  none: 'NONE',
  یکبار: 'NONE',
  بدونتکرار: 'NONE',
};

/**
 * `<type> | <date> [| <title-or-recurrence> [| <recurrence>]]`
 *
 * A third part is the recurrence when it is a known token; for a CUSTOM event
 * anything else is the label. A fourth part is always the recurrence.
 */
export function parseDateSpec(raw: string): ParsedDateSpec | null {
  const parts = raw.split('|').map((part) => part.trim());
  if (parts.length < 2 || parts.length > 4) return null;

  const type = TYPE_TOKENS[(parts[0] ?? '').toLowerCase()] ?? null;
  if (!type) return null;

  const date = parseBirthDate(parts[1] ?? '');
  if (!date.ok) return null;

  let title: string | null = null;
  let recurrence: ImportantDateRecurrence = 'YEARLY';

  if (parts.length >= 3 && (parts[2] ?? '') !== '') {
    const third = parts[2] ?? '';
    const asRecurrence = RECURRENCE_TOKENS[third.toLowerCase()];
    if (asRecurrence) recurrence = asRecurrence;
    else if (type === 'CUSTOM') title = truncate(third, 120);
    else return null;
  }

  if (parts.length === 4) {
    const asRecurrence = RECURRENCE_TOKENS[(parts[3] ?? '').toLowerCase()];
    if (!asRecurrence) return null;
    recurrence = asRecurrence;
  }

  if (type === 'CUSTOM' && !title) return null;

  return { type, title, month: date.month, day: date.day, year: date.year, recurrence };
}

export const CHECKLIST_ADD_FLOW = 'checklist-add';

export function createChecklistAddFlow(services: Services, store: FlowStore): FlowDefinition {
  return {
    name: CHECKLIST_ADD_FLOW,
    initialStep: 'add',
    menuSteps: ['add'],
    onCancel: async (ctx, state) => {
      await store.clear(ctx.state.user.id);
      await showChecklistScreen(ctx, services, readPersonId(state));
    },
    steps: {
      add: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);

        try {
          const overview = await services.planner.addTask(ctx.state.user.id, personId, text);
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${t('planner.checklistAdded', lang, {
              title: escapeHtml(truncate(text.trim(), 60)),
            })}\n\n${checklistText(overview, lang)}`,
            checklistKeyboard(personId, overview.items, lang),
          );
          return { next: null };
        } catch (error) {
          if (!isAppError(error) || error.code !== 'VALIDATION_ERROR') throw error;
          await editOrSend(
            ctx,
            t(
              error.message === 'Checklist is full'
                ? 'planner.checklistFull'
                : 'errors.invalidInput',
              lang,
            ),
            cancelKeyboard(personCallback('checklist', personId), lang),
          );
          return {};
        }
      },
    },
  };
}

export const CHECKLIST_REMOVE_FLOW = 'checklist-remove';

export function createChecklistRemoveFlow(services: Services, store: FlowStore): FlowDefinition {
  return {
    name: CHECKLIST_REMOVE_FLOW,
    initialStep: 'remove',
    menuSteps: ['remove'],
    onCancel: async (ctx, state) => {
      await store.clear(ctx.state.user.id);
      await showChecklistScreen(ctx, services, readPersonId(state));
    },
    steps: {
      remove: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);
        const index = parsePlannerIndex(text);

        if (index === null) {
          const overview = await services.planner.getChecklist(ctx.state.user.id, personId);
          await editOrSend(
            ctx,
            `${t('planner.checklistInvalidRemove', lang)}\n\n${t(
              'planner.checklistAskRemove',
              lang,
              {
                list: checklistListText(overview.items, lang).join('\n'),
              },
            )}`,
            cancelKeyboard(personCallback('checklist', personId), lang),
          );
          return {};
        }

        try {
          const overview = await services.planner.removeTaskByIndex(
            ctx.state.user.id,
            personId,
            index,
          );
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${t('planner.checklistRemoved', lang)}\n\n${checklistText(overview, lang)}`,
            checklistKeyboard(personId, overview.items, lang),
          );
          return { next: null };
        } catch (error) {
          if (!isAppError(error) || error.code !== 'NOT_FOUND') throw error;
          const overview = await services.planner.getChecklist(ctx.state.user.id, personId);
          await editOrSend(
            ctx,
            `${t('planner.checklistNotFound', lang)}\n\n${t('planner.checklistAskRemove', lang, {
              list: checklistListText(overview.items, lang).join('\n'),
            })}`,
            cancelKeyboard(personCallback('checklist', personId), lang),
          );
          return {};
        }
      },
    },
  };
}

export const DATES_ADD_FLOW = 'dates-add';

export function createDatesAddFlow(services: Services, store: FlowStore): FlowDefinition {
  return {
    name: DATES_ADD_FLOW,
    initialStep: 'add',
    menuSteps: ['add'],
    onCancel: async (ctx, state) => {
      await store.clear(ctx.state.user.id);
      await showDatesScreen(ctx, services, readPersonId(state));
    },
    steps: {
      add: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);
        const spec = parseDateSpec(text);

        if (!spec) {
          await editOrSend(
            ctx,
            t('planner.datesInvalid', lang),
            cancelKeyboard(personCallback('dates', personId), lang),
          );
          return {};
        }

        try {
          const today = currentJalaliDate(ctx.state.user.timezone);
          const overview = await services.planner.addDate(ctx.state.user.id, personId, spec, today);
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${t('planner.datesAdded', lang, {
              label: dateLabel({ type: spec.type, title: spec.title }, lang),
            })}\n\n${datesText(overview, lang)}`,
            datesKeyboard(personId, lang),
          );
          return { next: null };
        } catch (error) {
          if (!isAppError(error) || error.code !== 'VALIDATION_ERROR') throw error;
          await editOrSend(
            ctx,
            t('planner.datesInvalid', lang),
            cancelKeyboard(personCallback('dates', personId), lang),
          );
          return {};
        }
      },
    },
  };
}

export const DATES_REMOVE_FLOW = 'dates-remove';

export function createDatesRemoveFlow(services: Services, store: FlowStore): FlowDefinition {
  return {
    name: DATES_REMOVE_FLOW,
    initialStep: 'remove',
    menuSteps: ['remove'],
    onCancel: async (ctx, state) => {
      await store.clear(ctx.state.user.id);
      await showDatesScreen(ctx, services, readPersonId(state));
    },
    steps: {
      remove: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);
        const index = parsePlannerIndex(text);

        if (index === null) {
          await editOrSend(
            ctx,
            `${t('planner.datesNotFound', lang)}\n\n${t('planner.datesAskRemove', lang, {
              list: await datesListForPrompt(ctx, services, personId),
            })}`,
            cancelKeyboard(personCallback('dates', personId), lang),
          );
          return {};
        }

        try {
          const today = currentJalaliDate(ctx.state.user.timezone);
          const overview = await services.planner.removeDateByIndex(
            ctx.state.user.id,
            personId,
            index,
            today,
          );
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${t('planner.datesRemoved', lang)}\n\n${datesText(overview, lang)}`,
            datesKeyboard(personId, lang),
          );
          return { next: null };
        } catch (error) {
          if (!isAppError(error) || error.code !== 'NOT_FOUND') throw error;
          await editOrSend(
            ctx,
            `${t('planner.datesNotFound', lang)}\n\n${t('planner.datesAskRemove', lang, {
              list: await datesListForPrompt(ctx, services, personId),
            })}`,
            cancelKeyboard(personCallback('dates', personId), lang),
          );
          return {};
        }
      },
    },
  };
}

async function datesListForPrompt(
  ctx: AppContext,
  services: Services,
  personId: string,
): Promise<string> {
  const today = currentJalaliDate(ctx.state.user.timezone);
  const overview = await services.planner.getDates(ctx.state.user.id, personId, today);
  return overview.entries
    .map(
      (entry, index) =>
        `${index + 1}. ${dateLabel(entry.record, ctx.state.lang)} — ${entry.record.month}/${entry.record.day}`,
    )
    .join('\n');
}

// --- Entry points -----------------------------------------------------------

export async function startChecklistAdd(
  ctx: AppContext,
  store: FlowStore,
  personId: string,
): Promise<void> {
  await store.save({
    userId: ctx.state.user.id,
    flow: CHECKLIST_ADD_FLOW,
    step: 'add',
    data: { personId },
    messageId: null,
  });
  await editOrSend(
    ctx,
    t('planner.checklistAskAdd', ctx.state.lang),
    cancelKeyboard(personCallback('checklist', personId), ctx.state.lang),
  );
}

export async function startChecklistRemove(
  ctx: AppContext,
  store: FlowStore,
  services: Services,
  personId: string,
): Promise<void> {
  const overview = await services.planner.getChecklist(ctx.state.user.id, personId);
  await store.save({
    userId: ctx.state.user.id,
    flow: CHECKLIST_REMOVE_FLOW,
    step: 'remove',
    data: { personId },
    messageId: null,
  });
  await editOrSend(
    ctx,
    t('planner.checklistAskRemove', ctx.state.lang, {
      list: checklistListText(overview.items, ctx.state.lang).join('\n'),
    }),
    cancelKeyboard(personCallback('checklist', personId), ctx.state.lang),
  );
}

export async function startAddDate(
  ctx: AppContext,
  store: FlowStore,
  personId: string,
): Promise<void> {
  await store.save({
    userId: ctx.state.user.id,
    flow: DATES_ADD_FLOW,
    step: 'add',
    data: { personId },
    messageId: null,
  });
  await editOrSend(
    ctx,
    t('planner.datesAskAdd', ctx.state.lang),
    cancelKeyboard(personCallback('dates', personId), ctx.state.lang),
  );
}

export async function startRemoveDate(
  ctx: AppContext,
  store: FlowStore,
  services: Services,
  personId: string,
): Promise<void> {
  await store.save({
    userId: ctx.state.user.id,
    flow: DATES_REMOVE_FLOW,
    step: 'remove',
    data: { personId },
    messageId: null,
  });
  await editOrSend(
    ctx,
    t('planner.datesAskRemove', ctx.state.lang, {
      list: await datesListForPrompt(ctx, services, personId),
    }),
    cancelKeyboard(personCallback('dates', personId), ctx.state.lang),
  );
}
