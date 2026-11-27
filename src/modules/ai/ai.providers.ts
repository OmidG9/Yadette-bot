import type {
  AIProvider,
  AIProviderFactoryConfig,
  AIProviderRequest,
  AIProviderResponse,
  AIProviderSettings,
} from './ai.types.js';

/**
 * Phase 3 — provider adapters.
 *
 * Only this file knows vendor wire formats. It uses `fetch` (Node 20+) rather
 * than an SDK so the dependency surface stays small and every payload can be
 * audited for the privacy policy. Tests inject `fetchImpl`, so none of this
 * touches the network in CI.
 */

export type AIProviderErrorCode =
  | 'timeout'
  | 'network'
  | 'http'
  | 'rate_limited'
  | 'auth'
  | 'invalid_response';

export class AIProviderError extends Error {
  constructor(
    message: string,
    readonly code: AIProviderErrorCode,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}

const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
const DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash';

function withoutTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function requestTimeoutSignal(timeoutMs: number): {
  signal: AbortSignal;
  cancel: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    cancel: () => clearTimeout(timer),
  };
}

async function postJson(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<unknown> {
  const { signal, cancel } = requestTimeoutSignal(timeoutMs);

  // The timeout covers the body read too, not just the response headers.
  // `fetch` resolves as soon as headers arrive; a gateway that stalls the body
  // would otherwise hang the handler forever after `finally` cancelled the timer.
  try {
    let response: Response;
    try {
      response = await fetchImpl(url, { ...init, signal });
    } catch {
      if (signal.aborted) {
        throw new AIProviderError('Provider request timed out', 'timeout');
      }
      throw new AIProviderError('Provider request failed', 'network', null);
    }

    if (!response.ok) {
      const code: AIProviderErrorCode =
        response.status === 401 || response.status === 403
          ? 'auth'
          : response.status === 429
            ? 'rate_limited'
            : 'http';
      throw new AIProviderError(
        `Provider responded with HTTP ${response.status}`,
        code,
        response.status,
      );
    }

    try {
      return await response.json();
    } catch {
      if (signal.aborted) {
        throw new AIProviderError('Provider request timed out', 'timeout');
      }
      throw new AIProviderError('Provider returned an invalid JSON body', 'invalid_response');
    }
  } finally {
    cancel();
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function asTokenCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

/** OpenAI Chat Completions; also works with any compatible gateway. */
export class OpenAIProvider implements AIProvider {
  readonly name = 'openai';
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly settings: AIProviderSettings) {
    this.baseUrl = withoutTrailingSlash(settings.baseUrl.trim() || DEFAULT_OPENAI_BASE_URL);
    this.model = settings.model.trim() || DEFAULT_OPENAI_MODEL;
    this.fetchImpl = settings.fetchImpl ?? fetch;
  }

  async complete(request: AIProviderRequest): Promise<AIProviderResponse> {
    const body = {
      model: this.model,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.user },
      ],
      max_tokens: request.maxOutputTokens,
      temperature: 0.7,
      ...(request.json ? { response_format: { type: 'json_object' } } : {}),
    };

    const payload = await postJson(
      this.fetchImpl,
      `${this.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.settings.apiKey.trim()}`,
        },
        body: JSON.stringify(body),
      },
      request.timeoutMs,
    );

    const root = asRecord(payload);
    const choices = root?.choices;
    const first = Array.isArray(choices) ? asRecord(choices[0]) : null;
    const message = asRecord(first?.message);
    const content = asString(message?.content);

    if (!content) {
      throw new AIProviderError('Provider response contained no text', 'invalid_response');
    }

    const usage = asRecord(root?.usage);
    return {
      text: content,
      model: asString(root?.model) ?? this.model,
      inputTokens: asTokenCount(usage?.prompt_tokens),
      outputTokens: asTokenCount(usage?.completion_tokens),
    };
  }
}

/** Google Gemini generateContent. */
export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly settings: AIProviderSettings) {
    this.baseUrl = withoutTrailingSlash(settings.baseUrl.trim() || DEFAULT_GEMINI_BASE_URL);
    this.model = settings.model.trim() || DEFAULT_GEMINI_MODEL;
    this.fetchImpl = settings.fetchImpl ?? fetch;
  }

  async complete(request: AIProviderRequest): Promise<AIProviderResponse> {
    const body = {
      systemInstruction: { parts: [{ text: request.system }] },
      contents: [{ role: 'user', parts: [{ text: request.user }] }],
      generationConfig: {
        maxOutputTokens: request.maxOutputTokens,
        temperature: 0.7,
        ...(request.json ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const payload = await postJson(
      this.fetchImpl,
      `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': this.settings.apiKey.trim(),
        },
        body: JSON.stringify(body),
      },
      request.timeoutMs,
    );

    const root = asRecord(payload);
    const candidates = root?.candidates;
    const first = Array.isArray(candidates) ? asRecord(candidates[0]) : null;
    const content = asRecord(first?.content);
    const parts = content?.parts;
    const text = Array.isArray(parts)
      ? parts
          .map((part) => asString(asRecord(part)?.text))
          .filter((part): part is string => part !== null)
          .join('')
      : '';

    if (!text.trim()) {
      throw new AIProviderError('Provider response contained no text', 'invalid_response');
    }

    const usage = asRecord(root?.usageMetadata);
    return {
      text,
      model: this.model,
      inputTokens: asTokenCount(usage?.promptTokenCount),
      outputTokens: asTokenCount(usage?.candidatesTokenCount),
    };
  }
}

/**
 * Tries providers in order.
 *
 * Only transport/provider failures trigger a fallback. A model answer that is
 * syntactically invalid is *not* retried: that is a prompt/validation problem,
 * and sending the same private context to a second vendor would burn budget
 * without fixing it.
 */
export class AIProviderChain implements AIProvider {
  readonly name: string;

  constructor(private readonly providers: readonly AIProvider[]) {
    if (providers.length === 0) throw new Error('AIProviderChain requires at least one provider');
    this.name = providers.map((provider) => provider.name).join('>');
  }

  async complete(request: AIProviderRequest): Promise<AIProviderResponse> {
    let lastError: unknown;

    for (const provider of this.providers) {
      try {
        return await provider.complete(request);
      } catch (error) {
        lastError = error;
        if (!(error instanceof AIProviderError)) throw error;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new AIProviderError('All AI providers failed', 'network');
  }
}

function makeProvider(settings: AIProviderSettings): AIProvider {
  return settings.provider === 'gemini'
    ? new GeminiProvider(settings)
    : new OpenAIProvider(settings);
}

/**
 * Builds the configured provider (or chain).
 *
 * No key means "not configured", not "try anyway": the caller keeps the AI UI
 * hidden instead of showing buttons that can only fail.
 */
export function createAIProvider(config: AIProviderFactoryConfig): AIProvider | null {
  const providers: AIProvider[] = [];

  if (config.primary.apiKey.trim()) providers.push(makeProvider(config.primary));
  if (config.fallback?.apiKey.trim()) providers.push(makeProvider(config.fallback));

  if (providers.length === 0) return null;
  if (providers.length === 1) return providers[0] ?? null;
  return new AIProviderChain(providers);
}
