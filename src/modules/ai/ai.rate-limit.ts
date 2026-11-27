/**
 * Phase 3 — per-user sliding-window rate limit.
 *
 * The daily quota lives in PostgreSQL (shared by workers), but a per-minute
 * burst guard does not need a shared store: each process enforcing its own
 * window still stops a single user from tapping an expensive button repeatedly.
 * Keeping it in memory avoids a Redis dependency the roadmap explicitly defers
 * until real load demands it.
 */
export interface RateLimitDecision {
  allowed: boolean;
  /** Whole seconds until the oldest hit leaves the window. */
  retryAfterSeconds: number;
}

const WINDOW_MS = 60_000;
/** Bound the map even if a public deployment sees many one-off users. */
const MAX_TRACKED_KEYS = 50_000;

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private operations = 0;

  consume(key: string, limit: number, nowMs: number = Date.now()): RateLimitDecision {
    this.sweepOccasionally(nowMs);

    const windowStart = nowMs - WINDOW_MS;
    const recent = (this.hits.get(key) ?? []).filter((time) => time > windowStart);

    if (recent.length >= limit) {
      this.hits.set(key, recent);
      const oldest = recent[0] ?? nowMs;
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - nowMs) / 1000)),
      };
    }

    recent.push(nowMs);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /** Test helper: whether a key still has a window. */
  tracked(key: string): boolean {
    return this.hits.has(key);
  }

  private sweepOccasionally(nowMs: number): void {
    this.operations += 1;
    if (this.operations % 1_000 !== 0 && this.hits.size < MAX_TRACKED_KEYS) return;

    const cutoff = nowMs - WINDOW_MS;
    for (const [key, times] of this.hits) {
      if (times.length === 0 || (times[times.length - 1] ?? 0) <= cutoff) {
        this.hits.delete(key);
      }
    }
  }
}
