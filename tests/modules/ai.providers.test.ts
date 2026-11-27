import { describe, expect, it, vi } from 'vitest';
import {
  AIProviderChain,
  AIProviderError,
  GeminiProvider,
  OpenAIProvider,
  createAIProvider,
} from '../../src/modules/ai/ai.providers.js';
import type { AIProvider, AIProviderRequest } from '../../src/modules/ai/ai.types.js';

const request: AIProviderRequest = {
  system: 'system rules',
  user: 'user data',
  maxOutputTokens: 200,
  timeoutMs: 2_000,
  json: true,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const settings = {
  provider: 'openai' as const,
  apiKey: 'test-key',
  model: 'test-model',
  baseUrl: 'https://provider.example/v1',
};

describe('OpenAIProvider', () => {
  it('sends the model, messages and JSON mode, then reads usage', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        model: 'test-model-2026',
        choices: [{ message: { content: '{"ok":true}' } }],
        usage: { prompt_tokens: 12, completion_tokens: 7 },
      }),
    );

    const provider = new OpenAIProvider({ ...settings, fetchImpl });
    const result = await provider.complete(request);

    expect(result).toEqual({
      text: '{"ok":true}',
      model: 'test-model-2026',
      inputTokens: 12,
      outputTokens: 7,
    });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://provider.example/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
    const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as {
      model: string;
      response_format: { type: string };
      max_tokens: number;
    };
    expect(body).toMatchObject({
      model: 'test-model',
      response_format: { type: 'json_object' },
      max_tokens: 200,
    });
  });

  it('maps an authentication failure without leaking the response body', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ error: { message: 'bad key' } }, 401),
    );
    const provider = new OpenAIProvider({ ...settings, fetchImpl });

    const error = await provider.complete(request).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AIProviderError);
    expect((error as AIProviderError).code).toBe('auth');
    expect((error as Error).message).not.toContain('bad key');
  });

  it('aborts a request whose body never arrives', async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    ) as unknown as typeof fetch;
    const provider = new OpenAIProvider({ ...settings, fetchImpl });

    await expect(provider.complete({ ...request, timeoutMs: 10 })).rejects.toMatchObject({
      code: 'timeout',
    });
  });

  it('rejects a response with no text', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ choices: [] }));
    const provider = new OpenAIProvider({ ...settings, fetchImpl });

    await expect(provider.complete(request)).rejects.toMatchObject({
      code: 'invalid_response',
    });
  });
});

describe('GeminiProvider', () => {
  it('uses the generateContent endpoint and joins text parts', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        candidates: [{ content: { parts: [{ text: 'سلام ' }, { text: 'دنیا' }] } }],
        usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 4 },
      }),
    );

    const provider = new GeminiProvider({
      ...settings,
      provider: 'gemini',
      model: 'gemini-test',
      baseUrl: 'https://gemini.example/v1beta',
      fetchImpl,
    });
    const result = await provider.complete(request);

    expect(result).toEqual({
      text: 'سلام دنیا',
      model: 'gemini-test',
      inputTokens: 9,
      outputTokens: 4,
    });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://gemini.example/v1beta/models/gemini-test:generateContent',
    );
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as {
      systemInstruction: { parts: { text: string }[] };
      generationConfig: { responseMimeType: string };
    };
    expect(body.systemInstruction.parts[0]?.text).toBe('system rules');
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });
});

describe('AIProviderChain', () => {
  it('falls back to the second provider on a transport failure', async () => {
    const firstComplete = vi.fn(async () => {
      throw new AIProviderError('down', 'network');
    });
    const secondComplete = vi.fn(async () => ({
      text: 'from fallback',
      model: 'fallback-model',
      inputTokens: null,
      outputTokens: null,
    }));
    const first: AIProvider = { name: 'first', complete: firstComplete };
    const second: AIProvider = { name: 'second', complete: secondComplete };

    const chain = new AIProviderChain([first, second]);
    const result = await chain.complete(request);

    expect(chain.name).toBe('first>second');
    expect(result.text).toBe('from fallback');
    expect(firstComplete).toHaveBeenCalledTimes(1);
    expect(secondComplete).toHaveBeenCalledTimes(1);
  });

  it('does not retry an unexpected programming error', async () => {
    const firstComplete = vi.fn(async () => {
      throw new Error('boom');
    });
    const secondComplete = vi.fn(async () => ({
      text: 'never',
      model: 'm',
      inputTokens: null,
      outputTokens: null,
    }));
    const first: AIProvider = { name: 'first', complete: firstComplete };
    const second: AIProvider = { name: 'second', complete: secondComplete };

    await expect(new AIProviderChain([first, second]).complete(request)).rejects.toThrow(
      'boom',
    );
    expect(secondComplete).not.toHaveBeenCalled();
  });
});

describe('createAIProvider', () => {
  it('returns null when no key is configured', () => {
    expect(
      createAIProvider({
        primary: { ...settings, apiKey: '' },
      }),
    ).toBeNull();
  });

  it('wraps primary and fallback when both have keys', () => {
    const provider = createAIProvider({
      primary: settings,
      fallback: {
        ...settings,
        provider: 'gemini',
        model: 'gemini-test',
        apiKey: 'fallback-key',
      },
    });

    expect(provider?.name).toBe('openai>gemini');
  });
});



