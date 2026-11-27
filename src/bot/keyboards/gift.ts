import { InlineKeyboard } from 'grammy';
import { t, type Language } from '../../shared/i18n/index.js';
import { truncate } from '../../shared/utils/text.js';
import { giftActionCallback, giftRemoveCallback, personCallback } from '../callbacks/data.js';
import { WISHLIST_PREVIEW } from '../views/gift.views.js';
import type { GiftOverview } from '../../modules/gifts/gift.types.js';

/**
 * Controls of the gift screen.
 *
 * The delete row mirrors exactly the wishlist rows the message shows, otherwise
 * the user could see an item with no way to remove it (or a button for an item
 * they cannot see). The rest is one row per intent: add, record, budget, back.
 */
export function giftKeyboard(overview: GiftOverview, lang: Language = 'fa'): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const personId = overview.person.id;

  for (const item of overview.wishlist.slice(-WISHLIST_PREVIEW)) {
    keyboard
      .text(
        t('gifts.remove', lang, { title: truncate(item.title, 24) }),
        giftRemoveCallback(personId, item.id),
      )
      .row();
  }

  keyboard
    .text(t('gifts.addWishlist', lang), giftActionCallback('wishlist', personId))
    .text(t('gifts.addGift', lang), giftActionCallback('add', personId))
    .row();

  // The message shows only the newest items; when older ones exist, a numbered
  // prompt is the only way to reach them without a twenty-row keyboard.
  if (overview.wishlist.length > WISHLIST_PREVIEW) {
    keyboard.text(t('gifts.removeByNumber', lang), giftActionCallback('remove', personId)).row();
  }

  return keyboard
    .text(t('gifts.editBudget', lang), giftActionCallback('budget', personId))
    .row()
    .text(t('buttons.back', lang), personCallback('view', personId));
}
