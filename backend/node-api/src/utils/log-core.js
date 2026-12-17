// Structured logger core (no config import, so it is unit-testable in isolation).
//
//   One JSON object per line on stdout/stderr (12-factor: the platform collects the streams;
//   container files are ephemeral). warn + error go to stderr, debug + info to stdout.
//   {"time":"2026-12-18T10:00:00.000Z","level":"info","msg":"request","requestId":"...", ...}
//
// Levels: debug < info < warn < error < silent. Anything below the configured level is dropped.
// Errors passed as a field are serialized with name/message/stack (stacks stay in the logs and are
// never sent to API clients - see middleware/error-handler.js).

export const LEVELS = Object.freeze({ debug: 10, info: 20, warn: 30, error: 40, silent: 100 });

const SENSITIVE_QUERY = /(token|secret|passw|pwd|key|auth|session|cookie|jwt|signature|sig|code|credential|email|phone)/i;
const SENSITIVE_FIELD = /^(password|passwd|token|accessToken|refreshToken|authorization|cookie|secret|apiKey|jwt|internalKey)$/i;
const MAX_URL_LENGTH = 500;

/**
 * Request URL as safe to log: path kept, values of sensitive query parameters
 * (tokens, keys, passwords, e-mail, phone, ...) replaced with [REDACTED], length capped.
 * Never throws.
 */
export function sanitizeUrl(rawUrl) {
  const raw = String(rawUrl ?? '');
  const q = raw.indexOf('?');
  if (q === -1) return raw.slice(0, MAX_URL_LENGTH);
  const path = raw.slice(0, q);
  const hash = raw.indexOf('#', q);
  const query = raw.slice(q + 1, hash === -1 ? undefined : hash);
  const cleaned = query
    .split('&')
    .filter(Boolean)
    .map((pair) => {
      const eq = pair.indexOf('=');
      const name = eq === -1 ? pair : pair.slice(0, eq);
      let decoded = name;
      try { decoded = decodeURIComponent(name); } catch { /* keep raw name */ }
      return SENSITIVE_QUERY.test(decoded) ? `${name}=[REDACTED]` : pair;
    })
    .join('&');
  return `${path}?${cleaned}`.slice(0, MAX_URL_LENGTH);
}

export function serializeError(err) {
  if (!(err instanceof Error)) return { message: String(err) };
  const out = { name: err.name, message: err.message, stack: err.stack };
  if (err.code !== undefined) out.code = err.code;
  if (err.cause !== undefined) out.cause = err.cause instanceof Error ? { name: err.cause.name, message: err.cause.message } : String(err.cause);
  return out;
}

function prepare(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if (SENSITIVE_FIELD.test(key)) out[key] = '[REDACTED]';
    else if (value instanceof Error) out[key] = serializeError(value);
    else out[key] = value;
  }
  return out;
}

function pretty(entry) {
  const { time, level, msg, ...rest } = entry;
  const extra = Object.entries(rest)
    .map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`)
    .join(' ');
  return `${time.slice(11, 23)} ${level.toUpperCase().padEnd(5)} ${msg}${extra ? ` ${extra}` : ''}`;
}

export function createLogger({
  level = 'info',
  format = 'json',
  out = process.stdout,
  err = process.stderr,
  base = {},
  now = () => new Date(),
} = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;

  function write(levelName, msg, fields = {}) {
    if (LEVELS[levelName] < threshold) return;
    const entry = { time: now().toISOString(), level: levelName, msg, ...prepare({ ...base, ...fields }) };
    let line;
    try {
      line = format === 'pretty' ? pretty(entry) : JSON.stringify(entry);
    } catch {
      line = JSON.stringify({ time: entry.time, level: levelName, msg, logError: 'unserializable fields' });
    }
    (LEVELS[levelName] >= LEVELS.warn ? err : out).write(`${line}\n`);
  }

  return {
    level,
    debug: (msg, fields) => write('debug', msg, fields),
    info: (msg, fields) => write('info', msg, fields),
    warn: (msg, fields) => write('warn', msg, fields),
    error: (msg, fields) => write('error', msg, fields),
    /** Logger that adds `bindings` (e.g. { requestId }) to every line. */
    child: (bindings) => createLogger({ level, format, out, err, base: { ...base, ...bindings }, now }),
  };
}
