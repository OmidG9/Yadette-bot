/**
 * Phase 3 — AI layer contracts.
 *
 * The domain never talks to a vendor directly: `AIProvider` is the only seam
 * that knows an HTTP protocol, and `AIService` owns consent, quotas, prompts and
 * output validation. Swapping OpenAI for Gemini (or a compatible gateway) is a
 * configuration change, not a business-logic change.
 */

/** The five tones the product offers (Roadmap §5.3). */
export const AI_TONES = ['emotional', 'funny', 'friendly', 'formal', 'short'] as const;

export type AITone = (typeof AI_TONES)[number];

export function isAITone(value: string): value is AITone {
  return (AI_TONES as readonly string[]).includes(value);
}

export type AIOperation = 'gift_suggestions' | 'birthday_message' | 'story_caption';

/** One completion request in provider-neutral form. */
export interface AIProviderRequest {
  system: string;
  user: string;
  maxOutputTokens: number;
  timeoutMs: number;
  /** Ask for a JSON-only answer where the operation needs structure. */
  json: boolean;
}

/** Token counts are `null` when a provider does not report usage. */
export interface AIProviderResponse {
  text: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface AIProvider {
  /** Human-readable adapter name, e.g. `openai` or `openai>gemini`. */
  readonly name: string;
  complete(request: AIProviderRequest): Promise<AIProviderResponse>;
}

export interface AIProviderSettings {
  provider: 'openai' | 'gemini';
  apiKey: string;
  model: string;
  baseUrl: string;
  fetchImpl?: typeof fetch;
}

export interface AIProviderFactoryConfig {
  primary: AIProviderSettings;
  fallback?: AIProviderSettings | undefined;
}

/** Consent is read from the user's settings; `version` invalidates old consent. */
export interface AIConsentSnapshot {
  aiConsentAt: Date | null;
  aiConsentVersion: number | null;
}

export interface AIConsentReader {
  get(userId: string): Promise<AIConsentSnapshot>;
}

export interface AIUsageRecord {
  userId: string;
  day: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Daily counter storage.
 *
 * `consumeRequest` must be atomic: two taps that arrive together may not both
 * pass a one-request quota. Only counters are persisted — never prompt text.
 */
export interface AIUsageRepository {
  consumeRequest(input: {
    userId: string;
    day: string;
    requestLimit: number;
    tokenLimit: number;
  }): Promise<boolean>;
  recordTokens(userId: string, day: string, inputTokens: number, outputTokens: number): Promise<void>;
  findForDay(userId: string, day: string): Promise<AIUsageRecord | null>;
}

/** Settings the service needs; injected so tests do not read the environment. */
export interface AIServiceConfig {
  requestsPerMinute: number;
  requestsPerDay: number;
  tokensPerDay: number;
  maxInputChars: number;
  maxOutputTokens: number;
  timeoutMs: number;
  consentVersion: number;
}

export interface AIGiftSuggestion {
  title: string;
  reason: string;
  /** Estimated price in Toman, when the model offers one. */
  estimatedPrice: number | null;
}

export interface AIGiftResult {
  personName: string;
  budget: { min: number | null; max: number | null } | null;
  suggestions: AIGiftSuggestion[];
  /** Suggestions dropped because they exceeded the user's maximum budget. */
  droppedOverBudget: number;
  /** Suggestions dropped because they repeat a historical/wishlist gift. */
  droppedDuplicates: number;
}

export interface AIStoryCaptionResult {
  story: string;
  status: string;
  caption: string;
}

export interface AIStoryResult extends AIStoryCaptionResult {
  model: string;
}

export interface AITextResult {
  text: string;
  model: string;
}

/** Inputs accepted by the pure prompt builders. */
export interface GiftPromptInput {
  personName: string;
  interests: readonly string[];
  notes: string | null;
  age: number | null;
  budget: { min: number | null; max: number | null } | null;
  history: readonly string[];
  wishlist: readonly { title: string; price: number | null }[];
}

export interface MessagePromptInput {
  personName: string;
  age: number | null;
  interests: readonly string[];
  notes: string | null;
  tone: AITone;
}

export interface CaptionPromptInput {
  personName: string;
  age: number | null;
  interests: readonly string[];
  notes: string | null;
}

