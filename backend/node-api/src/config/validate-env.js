// Fail-fast environment validation. Pure functions (no side effects) so they can be unit-tested.
//
//   validateEnv(env)  -> { errors: string[], warnings: string[] }
//   parseTrustProxy() -> value for Express `trust proxy`
//
// Outside production the dev defaults in config/index.js apply and only malformed values are
// rejected. In production (NODE_ENV=production) every security-relevant value must be set
// explicitly: the process refuses to start instead of silently running with a dev default.
import fs from 'node:fs';
import net from 'node:net';
import { isPem } from '../db/ssl.js';

export const DEV_JWT_SECRET = 'pslaser-dev-secret-change-me-0123456789abcdef';
const MIN_SECRET_LENGTH = 32;
const NAMED_PROXY_RANGES = new Set(['loopback', 'linklocal', 'uniquelocal']);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * TRUST_PROXY -> Express `trust proxy` setting. Never `true`: that would believe any
 * X-Forwarded-For header a public client sends and let it dodge the rate limiter.
 *   unset / "" / "false" / "0"  -> false      (use the socket address; default)
 *   "1", "2", ...               -> number of proxy hops in front of this app
 *   "loopback", "10.0.0.0/8"    -> only these addresses are trusted proxies (comma separated)
 */
export function parseTrustProxy(raw) {
  const value = (raw ?? '').trim();
  if (value === '' || value.toLowerCase() === 'false') return false;
  if (/^\d+$/.test(value)) {
    const hops = Number(value);
    return hops === 0 ? false : hops;
  }
  const parts = value.split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length === 1 ? parts[0] : parts;
}

function trustProxyProblem(raw) {
  const value = (raw ?? '').trim();
  if (value.toLowerCase() === 'true') {
    return 'TRUST_PROXY=true trusts every X-Forwarded-For header and lets clients spoof their IP. Use a hop count (e.g. 1) or the proxy addresses/CIDRs.';
  }
  const parsed = parseTrustProxy(value);
  if (typeof parsed === 'boolean' || typeof parsed === 'number') return null;
  for (const entry of [].concat(parsed)) {
    const [address, prefix, ...rest] = entry.split('/');
    const validPrefix = prefix === undefined || (/^\d+$/.test(prefix) && rest.length === 0);
    if (!(NAMED_PROXY_RANGES.has(entry) || (net.isIP(address) && validPrefix))) {
      return `TRUST_PROXY entry "${entry}" is not a hop count, loopback/linklocal/uniquelocal, or an IP/CIDR.`;
    }
  }
  return null;
}

function isLocalOrigin(origin) {
  try {
    return LOCAL_HOSTS.has(new URL(origin).hostname);
  } catch {
    return false;
  }
}

export function validateEnv(env) {
  const errors = [];
  const warnings = [];
  const production = env.NODE_ENV === 'production';
  const set = (name) => (env[name] ?? '').trim() !== '';

  // --- numbers: reject garbage instead of silently falling back to a default ---
  for (const [name, min, max] of [
    ['PORT', 1, 65535], ['RAW_PORT', 1, 65535], ['DB_PORT', 1, 65535], ['DB_POOL_SIZE', 1, 500],
    ['DB_CONNECT_TIMEOUT_MS', 100, 120_000], ['READINESS_TIMEOUT_MS', 100, 60_000],
    ['UPLOAD_MAX_MB', 1, 100], ['ENQUIRY_RATE_WINDOW_MIN', 1, 1440], ['ENQUIRY_RATE_MAX', 1, 10_000],
    ['CATALOGUE_CACHE_SECONDS', 0, 86_400],
  ]) {
    if (!set(name)) continue;
    const n = Number(env[name]);
    if (!Number.isInteger(n) || n < min || n > max) errors.push(`${name} must be an integer between ${min} and ${max} (got "${env[name]}").`);
  }

  // --- CORS origins: must be bare origins (scheme://host[:port]) ---
  const origins = (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const origin of origins) {
    let url;
    try {
      url = new URL(origin);
    } catch {
      errors.push(`CORS_ORIGINS entry "${origin}" is not a valid URL.`);
      continue;
    }
    if (!['http:', 'https:'].includes(url.protocol) || origin !== url.origin) {
      errors.push(`CORS_ORIGINS entry "${origin}" must be a bare origin like https://example.com (no path, no trailing slash).`);
    }
  }

  if (set('LOG_LEVEL') && !['debug', 'info', 'warn', 'error', 'silent'].includes(env.LOG_LEVEL)) {
    errors.push(`LOG_LEVEL must be one of debug, info, warn, error, silent (got "${env.LOG_LEVEL}").`);
  }
  if (set('LOG_FORMAT') && !['json', 'pretty'].includes(env.LOG_FORMAT)) errors.push(`LOG_FORMAT must be json or pretty (got "${env.LOG_FORMAT}").`);
  if (set('LOG_TO_FILE') && !['true', 'false'].includes(env.LOG_TO_FILE)) errors.push(`LOG_TO_FILE must be true or false (got "${env.LOG_TO_FILE}").`);

  // --- MySQL TLS ---
  for (const name of ['DB_SSL', 'DB_SSL_REJECT_UNAUTHORIZED']) {
    if (set(name) && !['true', 'false'].includes(env[name])) errors.push(`${name} must be true or false (got "${env[name]}").`);
  }
  const sslOn = env.DB_SSL === 'true';
  if (set('DB_SSL_CA')) {
    if (!sslOn) errors.push('DB_SSL_CA is set but DB_SSL is not "true": the CA would be ignored and the connection stay unencrypted.');
    else if (!isPem(env.DB_SSL_CA) && !fs.existsSync(env.DB_SSL_CA.trim())) errors.push(`DB_SSL_CA is neither a PEM certificate nor an existing file (${env.DB_SSL_CA.trim().slice(0, 60)}).`);
  }
  if (sslOn && env.DB_SSL_REJECT_UNAUTHORIZED === 'false' && production) {
    warnings.push('DB_SSL_REJECT_UNAUTHORIZED=false: the connection is encrypted but the database certificate is NOT verified (man-in-the-middle possible). Provide DB_SSL_CA instead.');
  }

  const trustProblem = trustProxyProblem(env.TRUST_PROXY);
  if (trustProblem) errors.push(trustProblem);

  if (set('INTERNAL_API_KEY') && env.INTERNAL_API_KEY.trim().length < MIN_SECRET_LENGTH) {
    errors.push(`INTERNAL_API_KEY must be at least ${MIN_SECRET_LENGTH} characters.`);
  }
  if (set('JWT_SECRET') && env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
    errors.push(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters (HS256).`);
  }

  if (!production) return { errors, warnings };

  // --- production-only: no silent dev defaults ---
  for (const name of ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
    if (!set(name)) errors.push(`${name} is required in production (no default${name === 'DB_PASSWORD' ? '; an empty DB password is not allowed' : ''}).`);
  }
  if (set('DB_USER') && env.DB_USER.trim() === 'root') {
    warnings.push('DB_USER=root: use a dedicated MySQL user with privileges on the application database only.');
  }

  if (!set('JWT_SECRET')) {
    errors.push('JWT_SECRET is required in production.');
  } else if (env.JWT_SECRET === DEV_JWT_SECRET || /change-me/i.test(env.JWT_SECRET)) {
    errors.push('JWT_SECRET is still a development/placeholder value. Generate one: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"');
  }

  if (!set('INTERNAL_API_KEY')) {
    errors.push('INTERNAL_API_KEY is required in production (shared secret with the Next.js server; lets it forward the real client IP safely).');
  }

  if (!set('TRUST_PROXY')) {
    errors.push('TRUST_PROXY must be set explicitly in production (use "false" if this API is reachable directly, or the number of proxies in front of it). Without it the rate limiter sees the proxy IP for every visitor.');
  }

  if (origins.length === 0) {
    errors.push('CORS_ORIGINS is required in production (comma separated https origins of the website).');
  }
  for (const origin of origins) {
    if (isLocalOrigin(origin)) errors.push(`CORS_ORIGINS must not contain a localhost origin in production ("${origin}").`);
    else if (origin.startsWith('http://')) errors.push(`CORS_ORIGINS entry "${origin}" must use https:// in production.`);
  }

  return { errors, warnings };
}
