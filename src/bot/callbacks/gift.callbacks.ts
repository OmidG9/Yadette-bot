import { t } from '../../shared/i18n/index.js';
import { featureFlags } from '../../config/feature-flags.js';
import { ackCallback } from '../helpers.js';
import { showGiftScreen, startGiftFlow } from '../conversations/gift.js';
import type { CallbackData } from './data.js';
import type { AppContext } from '../context.js';
import type { FlowStore } from '../conversations/flow.store.js';
import type { Services } from '../../container.js';

export interface GiftCallbackDeps {
  services: Services;
  store: FlowStore;
}

/**
 * `gift:*` callbacks: the three add buttons and removing a wishlist item.
 *
 * The feature flag is checked again here, not only where the keyboard is drawn:
 * an old inline message from before the flag was turned off must not open a
 * screen the product has withdrawn.
 */
export async function handleGiftCallback(
  ctx: AppContext,
  data: CallbackData,
  deps: GiftCallbackDeps,
): Promise<boolean> {
  if (!featureFlags.isEnabled('gifts')) return false;

  const personId = data.personId ?? '';
  if (!personId) return false;

  if (
    data.kind === 'gift:wishlist' ||
    data.kind === 'gift:add' ||
    data.kind === 'gift:budget' ||
    data.kind === 'gift:remove'
  ) {
    const step = data.kind.slice('gift:'.length) as 'wishlist' | 'add' | 'budget' | 'remove';
    await startGiftFlow(ctx, deps.store, deps.services, personId, step);
    return true;
  }

  if (data.kind === 'gift:del') {
    const itemId = data.itemId ?? '';
    if (!itemId) return false;

    await ackCallback(ctx);
    await deps.services.gifts.removeWishlist(ctx.state.user.id, personId, itemId);
    await showGiftScreen(ctx, deps.services, personId, t('gifts.removed', ctx.state.lang));
    return true;
  }

  return false;
}
