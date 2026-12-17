// Resolves the visitor's IP address for rate limiting and logs.
//
// Two trusted sources, never anything a public client can forge:
//   1. X-Client-IP, honoured ONLY when the request also carries the shared INTERNAL_API_KEY
//      (the Next.js server forwards the real visitor address this way: it is the one caller
//      that talks to this API on behalf of many visitors).
//   2. req.ip, which Express derives from the socket and, if TRUST_PROXY names them, from
//      X-Forwarded-For entries added by *known* proxies only.
import crypto from 'node:crypto';
import net from 'node:net';
import { config } from '../config/index.js';

const digest = (value) => crypto.createHash('sha256').update(value).digest();

export function hasValidInternalKey(req) {
  const provided = req.get('x-internal-key');
  if (!config.internalApiKey || !provided) return false;
  // Hash both sides so the comparison is constant-time and length-independent.
  return crypto.timingSafeEqual(digest(provided), digest(config.internalApiKey));
}

export function clientIp(req) {
  const forwarded = req.get('x-client-ip');
  if (forwarded && net.isIP(forwarded) && hasValidInternalKey(req)) return forwarded;
  return req.ip;
}
