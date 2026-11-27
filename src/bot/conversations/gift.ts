import { z } from 'zod';
import { t } from '../../shared/i18n/index.js';
import { featureFlags } from '../../config/feature-flags.js';
import { currentJalaliDate, normalizeDigits, toPersianDigits } from '../../shared/utils/date.js';
import { ValidationError } from '../../shared/errors/index.js';
import { escapeHtml, truncate } from '../../shared/utils/text.js';
import { ackCallback, editOrSend, sendText } from '../helpers.js';
import { cancelKeyboard } from '../keyboards/reminder.js';
import { giftKeyboard } from '../keyboards/gift.js';
import { giftOverviewText } from '../views/gift.views.js';
import { personCallback } from '../callbacks/data.js';
import type { Services } from '../../container.js';
import type { AppContext } from '../context.js';
import type { FlowDefinition, FlowState } from './flow.js';
import type { FlowStore } from './flow.store.js';
import type { GiftOverview } from '../../modules/gifts/gift.types.js';

const dataSchema = z.object({ personId: z.string().min(1) });

export const GIFT_FLOW = 'gift';
type GiftStep = 'wishlist' | 'add' | 'budget' | 'remove';

const PROMPTS: Record<
  Exclude<GiftStep, 'remove'>,
  'gifts.askWishlist' | 'gifts.askGift' | 'gifts.askBudget'
> = {
  wishlist: 'gifts.askWishlist',
  add: 'gifts.askGift',
  budget: 'gifts.askBudget',
};

function readPersonId(state: FlowState): string {
  const parsed = dataSchema.safeParse(state.data);
  if (!parsed.success) throw new ValidationError('Corrupt gift flow state');
  return parsed.data.personId;
}

/**
 * §9.3 — annotates every static idea that is similar to a past gift. The
 * warning is computed here so every re-render of the gift screen carries it.
 */
async function overviewText(
  ctx: AppContext,
  services: Services,
  overview: GiftOverview,
): Promise<string> {
  const warnings = new Map<string, string[]>();

  for (const idea of overview.ideas) {
    const similar = await services.personalization.similarGifts(
      ctx.state.user.id,
      overview.person.id,
      idea.title,
    );
    if (similar.length > 0) warnings.set(idea.title, similar);
  }

  return giftOverviewText(overview, ctx.state.lang, warnings);
}

/** One line to lead a confirmation when the new title matches past gifts. */
async function similarityLead(
  ctx: AppContext,
  services: Services,
  personId: string,
  title: string,
): Promise<string> {
  const similar = await services.personalization.similarGifts(ctx.state.user.id, personId, title);
  if (similar.length === 0) return '';
  return t('personalization.similarTitle', ctx.state.lang, {
    titles: similar.map((item) => escapeHtml(truncate(item, 40))).join('، '),
  });
}

/** The shared renderer for every entry point that returns to the gift screen. */
export async function showGiftScreen(
  ctx: AppContext,
  services: Services,
  personId: string,
  lead?: string,
): Promise<void> {
  const overview = await services.gifts.getOverview(ctx.state.user.id, personId);
  void services.analytics.track(ctx.state.user.id, 'feature_gifts');
  const text = await overviewText(ctx, services, overview);
  await editOrSend(ctx, lead ? `${lead}\n\n${text}` : text, giftKeyboard(overview, ctx.state.lang));
}

/** Entry point for the three `gift:*` callback buttons. */
export async function startGiftFlow(
  ctx: AppContext,
  store: FlowStore,
  services: Services,
  personId: string,
  step: GiftStep,
): Promise<void> {
  await ackCallback(ctx);

  if (!featureFlags.isEnabled('gifts')) {
    await sendText(ctx, t('errors.invalidInput', ctx.state.lang));
    return;
  }

  // Ownership first: a stale callback must not park a flow on a person the user
  // cannot see.
  const overview = await services.gifts.getOverview(ctx.state.user.id, personId);

  if (step === 'remove' && overview.wishlist.length === 0) {
    await showGiftScreen(ctx, services, personId, t('gifts.wishlistEmpty', ctx.state.lang));
    return;
  }

  const prompt =
    step === 'remove'
      ? t('gifts.askRemove', ctx.state.lang, {
          list: overview.wishlist
            .map((item, index) => `${toPersianDigits(index + 1)}. ${item.title}`)
            .join('\n'),
        })
      : t(PROMPTS[step], ctx.state.lang);

  const messageId = await editOrSend(
    ctx,
    prompt,
    cancelKeyboard(personCallback('gifts', personId), ctx.state.lang),
  );

  await store.save({
    userId: ctx.state.user.id,
    flow: GIFT_FLOW,
    step,
    data: { personId },
    messageId: messageId ?? null,
  });
}

/**
 * The gift mini-flows: wishlist, history and budget.
 *
 * Each answer is validated by `GiftService`; the parser here only turns the
 * Persian-friendly text into fields (`title | price`, `min-max`, …). An invalid
 * answer keeps the flow open so the user can correct it instead of losing the
 * screen.
 */
export function createGiftFlow(services: Services, store: FlowStore): FlowDefinition {
  return {
    name: GIFT_FLOW,
    initialStep: 'wishlist',
    menuSteps: ['wishlist', 'add', 'budget', 'remove'],
    onCancel: async (ctx, state) => {
      const personId = readPersonId(state);
      await store.clear(ctx.state.user.id);
      await showGiftScreen(ctx, services, personId, t('flow.cancelled', ctx.state.lang));
    },

    steps: {
      wishlist: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);

        try {
          const { title, price } = parseWishlistInput(text);
          const overview = await services.gifts.addWishlist(ctx.state.user.id, personId, {
            title,
            price,
          });
          void services.analytics.track(ctx.state.user.id, 'gift_wishlist_added', {
            hasPrice: price !== null,
          });
          const lead = await similarityLead(ctx, services, personId, title);
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${lead ? `${lead}\n` : ''}${t('gifts.addedWishlist', lang)}\n\n${await overviewText(
              ctx,
              services,
              overview,
            )}`,
            giftKeyboard(overview, lang),
          );
          return { next: null };
        } catch (error) {
          if (!(error instanceof ValidationError)) throw error;
          await editOrSend(
            ctx,
            t('gifts.invalidWishlist', lang),
            cancelKeyboard(personCallback('gifts', personId), lang),
          );
          return {};
        }
      },

      add: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);

        try {
          const { title, year, notes } = parseGiftInput(text);
          const currentYear = currentJalaliDate(ctx.state.user.timezone).jy;
          if (year !== null && year > currentYear) throw new ValidationError('Future gift year');

          const overview = await services.gifts.addGift(ctx.state.user.id, personId, {
            title,
            year,
            notes,
          });
          void services.analytics.track(ctx.state.user.id, 'gift_recorded', {
            hasYear: year !== null,
          });
          const lead = await similarityLead(ctx, services, personId, title);
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${lead ? `${lead}\n` : ''}${t('gifts.addedGift', lang)}\n\n${await overviewText(
              ctx,
              services,
              overview,
            )}`,
            giftKeyboard(overview, lang),
          );
          return { next: null };
        } catch (error) {
          if (!(error instanceof ValidationError)) throw error;
          await editOrSend(
            ctx,
            t('gifts.invalidGift', lang),
            cancelKeyboard(personCallback('gifts', personId), lang),
          );
          return {};
        }
      },

      budget: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);

        try {
          const budget = parseBudgetInput(text);
          const overview = await services.gifts.setBudget(ctx.state.user.id, personId, budget);
          void services.analytics.track(ctx.state.user.id, 'gift_budget_set');
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${t('gifts.budgetSaved', lang)}\n\n${await overviewText(ctx, services, overview)}`,
            giftKeyboard(overview, lang),
          );
          return { next: null };
        } catch (error) {
          if (!(error instanceof ValidationError)) throw error;
          await editOrSend(
            ctx,
            t('gifts.invalidBudget', lang),
            cancelKeyboard(personCallback('gifts', personId), lang),
          );
          return {};
        }
      },

      remove: async (ctx, state, text) => {
        const lang = ctx.state.lang;
        const personId = readPersonId(state);

        try {
          const current = await services.gifts.getOverview(ctx.state.user.id, personId);
          const index = parseIndex(text);
          const item = current.wishlist[index - 1];
          if (!item) throw new ValidationError('No wishlist item at that index');

          const overview = await services.gifts.removeWishlist(
            ctx.state.user.id,
            personId,
            item.id,
          );
          await store.clear(ctx.state.user.id);
          await editOrSend(
            ctx,
            `${t('gifts.removed', lang)}\n\n${await overviewText(ctx, services, overview)}`,
            giftKeyboard(overview, lang),
          );
          return { next: null };
        } catch (error) {
          if (!(error instanceof ValidationError)) throw error;
          await editOrSend(
            ctx,
            t('gifts.invalidRemove', lang),
            cancelKeyboard(personCallback('gifts', personId), lang),
          );
          return {};
        }
      },
    },
  };
}

/** `title | price` — the price half is optional and tolerant of separators. */
export function parseWishlistInput(raw: string): {
  title: string;
  price: number | null;
} {
  const [titlePart, pricePart, ...rest] = raw.split('|');
  if (rest.length > 0) throw new ValidationError('Too many wishlist fields');
  const title = (titlePart ?? '').trim();
  if (!title) throw new ValidationError('Wishlist title is required');
  return { title, price: pricePart === undefined ? null : parseAmount(pricePart) };
}

/** `title | year | notes` — year and notes are both optional. */
export function parseGiftInput(raw: string): {
  title: string;
  year: number | null;
  notes: string | null;
} {
  const [titlePart, yearPart, ...noteParts] = raw.split('|');
  const title = (titlePart ?? '').trim();
  if (!title) throw new ValidationError('Gift title is required');

  return {
    title,
    year: yearPart === undefined ? null : parseAmount(yearPart),
    // A note may legitimately contain «|»; only the first two separators are
    // structural, so the rest belongs to the note.
    notes: noteParts.join('|').trim() || null,
  };
}

/**
 * `-` clears the budget, `min-max` sets the range, and a single number means
 * "exactly this much". Both Persian and ASCII digits are accepted.
 */
export function parseBudgetInput(raw: string): { min: number | null; max: number | null } {
  const value = raw.trim();
  if (value === '-') return { min: null, max: null };

  const normalized = normalizeDigits(value).replace(/[٬,\s]/g, '');
  const range = /^(\d{1,10})(?:[-–—](\d{1,10}))?$/.exec(normalized);
  if (!range) throw new ValidationError('Invalid budget');

  const min = Number(range[1]);
  const max = range[2] === undefined ? min : Number(range[2]);
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
    throw new ValidationError('Invalid budget');
  }
  return { min, max };
}

/** 1-based position in the numbered wishlist prompt. */
function parseIndex(raw: string): number {
  const normalized = normalizeDigits(raw).trim();
  if (!/^\d{1,3}$/.test(normalized)) throw new ValidationError('Invalid index');
  return Number(normalized);
}

/** Digits with optional thousands separators; anything else is invalid. */
function parseAmount(raw: string): number {
  const normalized = normalizeDigits(raw).replace(/[٬,\s]/g, '');
  if (!/^\d{1,10}$/.test(normalized)) throw new ValidationError('Invalid number');
  const value = Number(normalized);
  if (!Number.isSafeInteger(value)) throw new ValidationError('Invalid number');
  return value;
}
