/**
 * Fixed-window rate limiter, IN MEMORY: each server instance counts on its own, so with N instances
 * the effective limit is up to N x `limit`. That is fine for the cheap /api/estimate endpoint (it only
 * bounds abuse per instance); a shared store (Redis) is the upgrade when instances need one budget.
 */
export interface LimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

export class FixedWindowLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly maxKeys: number;

  constructor(limit: number, windowMs: number, now: () => number = Date.now, maxKeys = 10_000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
    this.maxKeys = maxKeys;
  }

  /** Counts one hit for `key`. `limitOverride` lets a shared fallback bucket have a higher ceiling. */
  check(key: string, limitOverride?: number): LimitResult {
    const limit = limitOverride ?? this.limit;
    const t = this.now();
    if (this.hits.size >= this.maxKeys) this.prune(t);

    let entry = this.hits.get(key);
    if (!entry || t >= entry.resetAt) {
      entry = { count: 0, resetAt: t + this.windowMs };
      this.hits.set(key, entry);
    }
    entry.count += 1;
    const allowed = entry.count <= limit;
    return { allowed, remaining: Math.max(0, limit - entry.count), retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - t) / 1000)) };
  }

  private prune(t: number): void {
    for (const [key, entry] of this.hits) if (t >= entry.resetAt) this.hits.delete(key);
    // Still full of live entries (attack): drop the oldest half rather than grow without bound.
    if (this.hits.size >= this.maxKeys) {
      let i = 0;
      for (const key of this.hits.keys()) if (i++ < this.maxKeys / 2) this.hits.delete(key);
    }
  }
}
