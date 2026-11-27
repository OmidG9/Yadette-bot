import { AppError } from '../../shared/errors/index.js';

/**
 * Phase 3 — failures the Telegram layer can explain without leaking internals.
 *
 * Provider transport details, HTTP status codes and model text never become a
 * user-facing message: the handler maps these stable codes to product copy.
 */

export class AIConsentRequiredError extends AppError {
  constructor(context?: Record<string, unknown>) {
    super('AI consent is required', { code: 'AI_CONSENT_REQUIRED', context });
  }
}

export class AINotConfiguredError extends AppError {
  constructor(message = 'AI provider is not configured', context?: Record<string, unknown>) {
    super(message, { code: 'AI_NOT_CONFIGURED', context });
  }
}

export type AIQuotaScope = 'minute' | 'day' | 'tokens';

export class AIQuotaExceededError extends AppError {
  constructor(
    readonly scope: AIQuotaScope,
    readonly retryAfterSeconds: number | null = null,
    context?: Record<string, unknown>,
  ) {
    super(`AI quota exceeded: ${scope}`, { code: 'AI_QUOTA_EXCEEDED', context });
  }
}

export class AIUnavailableError extends AppError {
  constructor(message = 'AI provider is temporarily unavailable', cause?: unknown) {
    super(message, { code: 'AI_UNAVAILABLE', cause });
  }
}

export class AIInvalidOutputError extends AppError {
  constructor(message = 'The AI returned an unusable answer', cause?: unknown) {
    super(message, { code: 'AI_INVALID_OUTPUT', cause });
  }
}

/** Every suggestion was over budget or repeated an existing gift. */
export class AIBudgetError extends AppError {
  constructor(context?: Record<string, unknown>) {
    super('No AI suggestion fits the budget or gift history', {
      code: 'AI_NO_BUDGET_MATCH',
      context,
    });
  }
}
