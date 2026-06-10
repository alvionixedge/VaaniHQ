import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// 30 req/min per user on AI endpoints (Section 16). Uses Upstash when
// configured; otherwise falls back to a per-instance in-memory window
// (best-effort only — each serverless instance has its own map).
let _limiter: Ratelimit | null | undefined;

function getLimiter(): Ratelimit | null {
  if (_limiter !== undefined) return _limiter;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    _limiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(30, '60 s'),
      prefix: 'vaanihq:ai',
    });
  } else {
    _limiter = null;
  }
  return _limiter;
}

const memory = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(userId: string): Promise<boolean> {
  const limiter = getLimiter();
  if (limiter) {
    const { success } = await limiter.limit(userId);
    return success;
  }
  const now = Date.now();
  const entry = memory.get(userId);
  if (!entry || now > entry.resetAt) {
    memory.set(userId, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 30;
}
