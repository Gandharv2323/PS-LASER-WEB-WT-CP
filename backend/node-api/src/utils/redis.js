// Optional Redis connection, used only as a SHARED rate-limit counter store so the limit holds across several
// API instances. No REDIS_URL -> nothing here runs and the in-memory store is used (fine for one instance).
//
// Redis is deliberately NOT a hard dependency: if it is down the rate limiter fails open (requests are allowed,
// a warning is logged) instead of taking the enquiry form down with it. Do not store anything here that
// must not be lost.
import { createClient } from 'redis';
import { RedisStore } from 'rate-limit-redis';
import { config } from '../config/index.js';
import { logger } from './logger.js';

let client = null;
let lastErrorLog = 0;

/** Lazily creates + connects the shared client (idempotent). Returns null when REDIS_URL is not set. */
export function getRedis(url = config.redisUrl) {
  if (!url) return null;
  if (client) return client;
  client = createClient({
    url,
    socket: {
      connectTimeout: 3000,
      // exponential backoff 100ms .. 5s, retry forever (the instance keeps serving meanwhile)
      reconnectStrategy: (retries) => Math.min(100 * 2 ** retries, 5000),
    },
  });
  // An 'error' listener is mandatory: without it node-redis would throw and crash the process.
  client.on('error', (err) => {
    const now = Date.now();
    if (now - lastErrorLog > 30_000) { // reconnect loops are noisy: at most one line per 30 s
      lastErrorLog = now;
      logger.warn('redis_error', { err, effect: 'rate limiting falls back to allowing requests until Redis is back' });
    }
  });
  client.on('ready', () => logger.info('redis_ready'));
  client.connect().catch(() => {}); // reported by the 'error' event above
  return client;
}

/** express-rate-limit `store` option: shared Redis store when configured, otherwise undefined (= in-memory). */
export function createRateLimitStore(prefix, redis = getRedis()) {
  if (!redis) return undefined;
  return new RedisStore({
    prefix,
    sendCommand: (...args) => redis.sendCommand(args),
  });
}

export async function closeRedis() {
  const c = client;
  client = null;
  if (c?.isOpen) await c.quit().catch(() => c.disconnect());
}
