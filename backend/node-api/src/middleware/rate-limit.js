// Rate limit for the public enquiry form (spam / abuse protection).
// Keyed by the real visitor IP (see utils/client-ip.js) so one noisy visitor cannot
// use up the quota of everyone else, and a proxy's IP is never the bucket key.
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../config/index.js';
import { clientIp } from '../utils/client-ip.js';

export function enquiryRateLimiter(options = {}) {
  return rateLimit({
    windowMs: config.enquiryRateLimit.windowMs,
    limit: config.enquiryRateLimit.max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // ipKeyGenerator groups IPv6 addresses by /56 so a client cannot rotate through its subnet.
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
