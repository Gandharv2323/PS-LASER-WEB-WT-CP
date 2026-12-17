// Rate limit for the public enquiry form (spam / abuse protection).
// Keyed by the real visitor IP (see utils/client-ip.js) so one noisy visitor cannot
// use up the quota of everyone else, and a proxy's IP is never the bucket key.
// Counters live in memory by default (one instance). With REDIS_URL they are shared by all instances;
// if Redis is unreachable the limiter fails open so the form keeps working (see utils/redis.js).
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../config/index.js';
import { clientIp } from '../utils/client-ip.js';
import { createRateLimitStore } from '../utils/redis.js';
import { logger } from '../utils/logger.js';

// express-rate-limit logs store/init failures itself: route them into our JSON log (it requires all four methods).
const rateLimitLogger = {
  error: (err, msg) => logger.warn('rate_limit_store_error', { message: msg, err }),
  warn: (msg) => logger.warn('rate_limit_warning', { message: String(msg) }),
  info: () => {},
  debug: () => {},
};

export function enquiryRateLimiter(options = {}) {
  const sharedStore = createRateLimitStore('rl:enquiry:');
  return rateLimit({
    windowMs: config.enquiryRateLimit.windowMs,
    limit: config.enquiryRateLimit.max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // ipKeyGenerator groups IPv6 addresses by /56 so a client cannot rotate through its subnet.
    // Only pass `store` when Redis is configured: an explicit `store: undefined` would replace the default memory store.
    ...(sharedStore ? { store: sharedStore } : {}),
    passOnStoreError: true,
    logger: rateLimitLogger,
    keyGenerator: (req) => ipKeyGenerator(clientIp(req) ?? 'unknown'),
    handler: (req, res) => {
      res.status(429).json({
        status: 429,
        error: 'Too Many Requests',
        message: 'Too many enquiries from this network. Please message us on WhatsApp instead.',
        requestId: req.id,
      });
    },
    ...options,
  });
}
