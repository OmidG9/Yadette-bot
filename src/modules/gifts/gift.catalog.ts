import { normalizePersian } from '../../shared/utils/persian.js';
import type { GiftSuggestion } from './gift.types.js';

/**
 * Static gift intelligence (Roadmap §4.5).
 *
 * No AI is involved and none should be: an interest such as «گیم» maps to a
 * handful of concrete, safe ideas. The catalog is deliberately small — it is a
 * conversation starter, not a shop — and is expanded by product, not by users.
 */
interface GiftCategory {
  /** Normalized words that place an interest in this category. */
  keywords: readonly string[];
  ideas: readonly { title: string; reason: string }[];
}

const CATEGORIES: readonly GiftCategory[] = [
  {
    keywords: ['گیم', 'بازی', 'کنسول', 'پلی استیشن', 'ایکس باکس'],
    ideas: [
      { title: 'گیفت کارت فروشگاه بازی', reason: 'برای علاقه به گیم' },
      { title: 'دسته بازی', reason: 'برای علاقه به گیم' },
      { title: 'اشتراک سرویس بازی', reason: 'برای علاقه به گیم' },
    ],
  },
  {
    keywords: ['کتاب', 'مطالعه', 'رمان', 'شعر'],
    ideas: [
      { title: 'کتاب چاپی', reason: 'برای علاقه به کتاب' },
      { title: 'کتاب صوتی', reason: 'برای علاقه به کتاب' },
      { title: 'نشانک سفارشی', reason: 'برای علاقه به کتاب' },
    ],
  },
  {
    keywords: ['موسیقی', 'آهنگ', 'ساز', 'پادکست'],
    ideas: [
      { title: 'هدفون', reason: 'برای علاقه به موسیقی' },
      { title: 'اشتراک سرویس موسیقی', reason: 'برای علاقه به موسیقی' },
      { title: 'پلی‌لیست شخصی', reason: 'برای علاقه به موسیقی' },
    ],
  },
  {
    keywords: ['ورزش', 'فوتبال', 'باشگاه', 'دوچرخه', 'شنا'],
    ideas: [
      { title: 'لباس ورزشی', reason: 'برای علاقه به ورزش' },
      { title: 'کفش ورزشی', reason: 'برای علاقه به ورزش' },
      { title: 'بلیت مسابقه', reason: 'برای علاقه به ورزش' },
    ],
  },
  {
    keywords: ['تکنولوژی', 'گجت', 'موبایل', 'کامپیوتر', 'لپ تاپ'],
    ideas: [
      { title: 'پاوربانک', reason: 'برای علاقه به تکنولوژی' },
      { title: 'ساعت هوشمند', reason: 'برای علاقه به تکنولوژی' },
      { title: 'گجت رومیزی', reason: 'برای علاقه به تکنولوژی' },
    ],
  },
  {
    keywords: ['سفر', 'طبیعت', 'کوه', 'کمپینگ'],
    ideas: [
      { title: 'کیف سفر', reason: 'برای علاقه به سفر' },
      { title: 'کتاب راهنمای سفر', reason: 'برای علاقه به سفر' },
      { title: 'لوازم پیک‌نیک', reason: 'برای علاقه به طبیعت' },
    ],
  },
  {
    keywords: ['قهوه', 'اسپرسو', 'چای'],
    ideas: [
      { title: 'قهوه تازه', reason: 'برای علاقه به قهوه' },
      { title: 'ماگ سفارشی', reason: 'برای علاقه به قهوه' },
      { title: 'لوازم دم‌آوری', reason: 'برای علاقه به قهوه' },
    ],
  },
  {
    keywords: ['آشپزی', 'غذا', 'شیرینی', 'کیک', 'شکلات'],
    ideas: [
      { title: 'کتاب آشپزی', reason: 'برای علاقه به آشپزی' },
      { title: 'لوازم آشپزخانه', reason: 'برای علاقه به آشپزی' },
      { title: 'باکس خوراکی', reason: 'برای علاقه به خوراکی' },
    ],
  },
  {
    keywords: ['فیلم', 'سریال', 'سینما'],
    ideas: [
      { title: 'اشتراک سرویس فیلم', reason: 'برای علاقه به فیلم' },
      { title: 'پوستر فیلم', reason: 'برای علاقه به فیلم' },
    ],
  },
  {
    keywords: ['نقاشی', 'هنر', 'طراحی'],
    ideas: [
      { title: 'ست رنگ', reason: 'برای علاقه به هنر' },
      { title: 'دفتر طراحی', reason: 'برای علاقه به هنر' },
      { title: 'قاب عکس', reason: 'برای علاقه به هنر' },
    ],
  },
  {
    keywords: ['مد', 'پوشاک', 'لباس', 'عطر'],
    ideas: [
      { title: 'عطر', reason: 'برای علاقه به مد' },
      { title: 'شال یا روسری', reason: 'برای علاقه به پوشاک' },
      { title: 'کیف', reason: 'برای علاقه به مد' },
    ],
  },
  {
    keywords: ['گل', 'گیاه', 'باغبانی'],
    ideas: [
      { title: 'گیاه آپارتمانی', reason: 'برای علاقه به گیاه' },
      { title: 'گلدان سفارشی', reason: 'برای علاقه به گل' },
    ],
  },
];

const GENERIC: readonly GiftSuggestion[] = [
  { title: 'کارت هدیه', reason: 'یک انتخاب مطمئن که خودش خرجش می‌کند' },
  { title: 'باکس شکلات', reason: 'برای هر سلیقه‌ای جواب می‌دهد' },
  { title: 'دسته گل', reason: 'ساده و همیشه به‌موقع' },
];

/**
 * Up to `limit` ideas, with the interests that produced them.
 *
 * Matching is done on the normalized form so «كتاب» and «کتاب» are the same
 * interest, and a category appears once even when several interests point at it.
 */
export function suggestGifts(interests: readonly string[], limit = 4): GiftSuggestion[] {
  const normalized = interests
    .map((interest) => ({ raw: interest, folded: normalizePersian(interest) }))
    .filter((interest) => interest.folded.length > 0);

  const suggestions: GiftSuggestion[] = [];
  const seen = new Set<string>();
  const usedCategories = new Set<GiftCategory>();

  for (const interest of normalized) {
    for (const category of CATEGORIES) {
      if (usedCategories.has(category)) continue;
      if (!category.keywords.some((keyword) => interest.folded.includes(keyword))) continue;

      usedCategories.add(category);
      for (const idea of category.ideas) {
        if (seen.has(idea.title)) continue;
        seen.add(idea.title);
        suggestions.push({ title: idea.title, reason: idea.reason });
        if (suggestions.length >= limit) return suggestions;
      }
    }
  }

  for (const idea of GENERIC) {
    if (seen.has(idea.title)) continue;
    seen.add(idea.title);
    suggestions.push(idea);
    if (suggestions.length >= limit) break;
  }

  return suggestions.slice(0, limit);
}
