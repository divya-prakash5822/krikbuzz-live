/**
 * In-memory sliding-window rate limiter.
 * Default chat policy (M5): 5 messages per 10 seconds per user.
 */
export function createRateLimiter({ maxEvents = 5, windowMs = 10_000 } = {}) {
  const buckets = new Map();

  function check(key, now = Date.now()) {
    const cutoff = now - windowMs;
    const list = (buckets.get(key) || []).filter((ts) => ts > cutoff);
    if (list.length >= maxEvents) {
      buckets.set(key, list);
      const retryAfterMs = Math.max(100, list[0] + windowMs - now);
      return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
    }
    list.push(now);
    buckets.set(key, list);
    return { allowed: true, remaining: maxEvents - list.length, retryAfterSeconds: 0 };
  }

  function reset() {
    buckets.clear();
  }

  return { check, reset };
}
