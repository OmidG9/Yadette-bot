import { z } from 'zod';
import { MAX_GIFT_PRICE } from '../../shared/constants/index.js';
import { normalizeDigits } from '../../shared/utils/date.js';
import { collapseWhitespace, truncate } from '../../shared/utils/text.js';
import { AIInvalidOutputError } from './ai.errors.js';
import type { AIGiftSuggestion, AIStoryCaptionResult } from './ai.types.js';

/**
 * Phase 3 — model output validation.
 *
 * A language model is untrusted input. Everything it returns is parsed into a
 * bounded shape here before the view sees it: no raw model text is rendered as
 * HTML, no price can escape the integer range, and no list can overflow the
 * chat message.
 */

// Built from strings so the sanitizer targets control codes on purpose.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f]', 'g');

/**
 * Safe for generated copy: strip control characters and collapse whitespace,
 * but keep ZWNJ. `cleanText` removes half-spaces because search must fold them;
 * doing that to a Persian birthday message changes «قشنگ‌تر» into «قشنگتر».
 */
function cleanOutput(value: string): string {
  return collapseWhitespace(value.replace(CONTROL_CHARS, ' '));
}

function stripFence(text: string): string {
  return text
    .replace(/^\s*```(?:json|text)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
}

/** Parses the first JSON value in a reply that may contain chatter around it. */
export function extractJson(text: string): unknown {
  const cleaned = stripFence(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    // Some models still add a sentence before/after the JSON despite the prompt.
  }

  const firstObject = cleaned.indexOf('{');
  const firstArray = cleaned.indexOf('[');
  const start =
    firstObject === -1
      ? firstArray
      : firstArray === -1
        ? firstObject
        : Math.min(firstObject, firstArray);
  if (start === -1) throw new AIInvalidOutputError('AI response did not contain JSON');

  const opener = cleaned[start];
  const closer = opener === '{' ? '}' : ']';
  const end = cleaned.lastIndexOf(closer);
  if (end <= start) throw new AIInvalidOutputError('AI response contained incomplete JSON');

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new AIInvalidOutputError('AI response contained invalid JSON');
  }
}

function priceValue(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;

  let number: number;
  if (typeof value === 'string') {
    const digits = normalizeDigits(value).replace(/[^\d.-]/g, '');
    if (digits === '' || digits === '-' || digits === '.') return null;
    number = Number(digits);
  } else {
    number = value as number;
  }

  if (typeof number !== 'number' || !Number.isFinite(number)) return null;
  const rounded = Math.round(number);
  if (rounded < 0 || rounded > MAX_GIFT_PRICE) return null;
  return rounded;
}

const suggestionSchema = z.object({
  // Accept a generous upper bound and truncate below: rejecting a good idea
  // solely because the model wrote two extra words would waste the request.
  title: z.string().trim().min(1).max(300),
  reason: z.string().trim().min(1).max(600),
  estimatedPrice: z.preprocess(priceValue, z.number().int().min(0).max(MAX_GIFT_PRICE).nullable()),
});

const giftPayloadSchema = z.union([
  z.array(suggestionSchema).min(1).max(5),
  z.object({ suggestions: z.array(suggestionSchema).min(1).max(5) }),
]);

/** §5.2 — validates 1..5 suggestions and removes exact duplicates. */
export function parseGiftResponse(text: string): AIGiftSuggestion[] {
  const parsed = giftPayloadSchema.safeParse(extractJson(text));
  if (!parsed.success) {
    throw new AIInvalidOutputError('AI gift response did not match the schema', parsed.error);
  }

  const raw = Array.isArray(parsed.data) ? parsed.data : parsed.data.suggestions;
  const seen = new Set<string>();
  const suggestions: AIGiftSuggestion[] = [];

  for (const item of raw) {
    const title = truncate(cleanOutput(item.title), 80);
    const reason = truncate(cleanOutput(item.reason), 180);
    if (!title || !reason) continue;

    const key = title.toLocaleLowerCase('fa');
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push({ title, reason, estimatedPrice: item.estimatedPrice });
  }

  if (suggestions.length === 0) {
    throw new AIInvalidOutputError('AI gift response contained no usable suggestion');
  }
  // Keep up to five here: the service still has to drop history duplicates and
  // over-budget ideas, and slicing to three now would silently discard a valid
  // fourth suggestion before that filter runs.
  return suggestions.slice(0, 5);
}

const captionPayloadSchema = z.object({
  story: z.string().trim().min(1).max(1_000),
  status: z.string().trim().min(1).max(1_000),
  caption: z.string().trim().min(1).max(1_500),
});

/** §5.4 — validates the three caption variants. */
export function parseStoryResponse(text: string): AIStoryCaptionResult {
  const parsed = captionPayloadSchema.safeParse(extractJson(text));
  if (!parsed.success) {
    throw new AIInvalidOutputError('AI caption response did not match the schema', parsed.error);
  }

  const story = truncate(cleanOutput(parsed.data.story), 200);
  const status = truncate(cleanOutput(parsed.data.status), 120);
  const caption = truncate(cleanOutput(parsed.data.caption), 300);
  if (!story || !status || !caption) {
    throw new AIInvalidOutputError('AI caption response contained an empty section');
  }

  return { story, status, caption };
}

/**
 * §5.3 — plain-text birthday message.
 *
 * Quotes and code fences around the whole answer are packaging, not content;
 * remove them. The result is bounded and rejected when empty so the user never
 * receives a blank "message".
 */
export function cleanGeneratedMessage(text: string): string {
  let value = stripFence(text)
    // Keep newlines/tabs (they render in Telegram), strip the rest of the
    // control range so a model cannot make the HTML send fail with NUL etc.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ' ')
    .trim();

  value = value
    .replace(/^["'«“”]+/, '')
    .replace(/["'»“”]+$/, '')
    .trim();

  value = truncate(value, 600);
  if (value.length === 0) throw new AIInvalidOutputError('AI message was empty');
  return value;
}
