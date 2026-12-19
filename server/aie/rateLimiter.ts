interface BucketState {
  timestamps: number[];
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Per-UID sliding-window rate limiter & in-flight duplicate guard.
 * Protects AI endpoints against bursts, accidental double-clicks, and abuse.
 */
export class UserRateLimiter {
  private buckets = new Map<string, BucketState>();
  private inFlight = new Set<string>();

  public check(
    uid: string,
    scope: string,
    maxRequests: number,
    windowMs: number,
    nowMs = Date.now(),
  ): RateLimitCheckResult {
    const key = `${scope}:${uid}`;
    const cutoff = nowMs - windowMs;
    const state = this.buckets.get(key) ?? { timestamps: [] };
    state.timestamps = state.timestamps.filter((t) => t > cutoff);

    if (state.timestamps.length >= maxRequests) {
      const oldest = state.timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      this.buckets.set(key, state);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec,
      };
    }

    state.timestamps.push(nowMs);
    this.buckets.set(key, state);

    // Opportunistic cleanup to keep memory bounded
    if (this.buckets.size > 2000) {
      for (const [k, v] of this.buckets.entries()) {
        if (v.timestamps.every((t) => t <= cutoff)) {
          this.buckets.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - state.timestamps.length),
      retryAfterSec: 0,
    };
  }

  public acquireLock(uid: string, scope: string): boolean {
    const key = `${scope}:${uid}`;
    if (this.inFlight.has(key)) return false;
    this.inFlight.add(key);
    return true;
  }

  public releaseLock(uid: string, scope: string): void {
    this.inFlight.delete(`${scope}:${uid}`);
  }
}
