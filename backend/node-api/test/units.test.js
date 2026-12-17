// Unit tests for pure helpers (no DB, no HTTP).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import { buildWhatsappUrl } from '../src/utils/whatsapp.js';
import { randomFileName } from '../src/utils/ids.js';
import { createEnquirySchema } from '../src/schemas/enquiry-schemas.js';
import { validateEnv, parseTrustProxy } from '../src/config/validate-env.js';
import { createLogger, sanitizeUrl } from '../src/utils/log-core.js';

const require = createRequire(import.meta.url);
const rules = require('../src/config/file-rules.cjs');

test('CommonJS file rules via createRequire', () => {
  assert.equal(rules.isAllowedDrawing('Part.DXF', 'application/octet-stream'), true);
  assert.equal(rules.isAllowedDrawing('a.pdf', 'application/pdf'), true);
  assert.equal(rules.isAllowedDrawing('a.pdf', 'text/html'), false);
  assert.equal(rules.isAllowedDrawing('setup.exe', 'application/octet-stream'), false);
  assert.equal(rules.isAllowedDrawing('a.dxf.exe', 'application/octet-stream'), false);
});

test('WhatsApp link is wa.me + encoded text', () => {
  const url = buildWhatsappUrl({ id: 7, name: 'Asha', phone: '98765', message: 'MS 3 mm & SS', serviceSlug: 'laser-cutting' });
  assert.ok(url.startsWith('https://wa.me/917719976990?text='));
  const text = decodeURIComponent(url.split('text=')[1]);
  assert.match(text, /#7/);
  assert.match(text, /MS 3 mm & SS/);
});

test('random file names keep only the whitelisted extension', () => {
  const a = randomFileName('.dxf');
  assert.match(a, /^\d{8}-[0-9a-f]{32}\.dxf$/);
  assert.notEqual(a, randomFileName('.dxf'));
});

test('schema trims input and treats blank email as absent', () => {
  const parsed = createEnquirySchema.parse({ name: '  Ravi ', phone: '9876543210', email: '', message: 'hello there' });
  assert.equal(parsed.name, 'Ravi');
  assert.equal(parsed.email, undefined);
});

test('EventEmitter listeners run synchronously in order', () => {
  const bus = new EventEmitter();
  const order = [];
  bus.on('x', () => order.push(1));
  bus.on('x', () => order.push(2));
  bus.emit('x');
  order.push(3);
  assert.deepEqual(order, [1, 2, 3]);
});

// ---- fail-fast environment validation ----
const goodProd = {
  NODE_ENV: 'production', DB_HOST: 'db.internal', DB_NAME: 'pslaser', DB_USER: 'pslaser_app', DB_PASSWORD: 'a-strong-db-password',
  JWT_SECRET: 'x7Qm2pLw9Zr4Tn8Vb3Kc6Hd1Fs5Ge0Ja2Ny4Uo7Pi9Xl', INTERNAL_API_KEY: 'k'.repeat(40),
  TRUST_PROXY: '1', CORS_ORIGINS: 'https://pslaser.online,https://www.pslaser.online',
};

test('env: development with nothing set is valid (local dev defaults apply)', () => {
  assert.deepEqual(validateEnv({}), { errors: [], warnings: [] });
  assert.deepEqual(validateEnv({ NODE_ENV: 'test' }).errors, []);
});

test('env: a complete production config is valid', () => {
  assert.deepEqual(validateEnv(goodProd).errors, []);
});

test('env: production with nothing set lists every missing value at once', () => {
  const { errors } = validateEnv({ NODE_ENV: 'production' });
  for (const name of ['DB_HOST', 'DB_PASSWORD', 'JWT_SECRET', 'INTERNAL_API_KEY', 'TRUST_PROXY', 'CORS_ORIGINS']) {
    assert.ok(errors.some((e) => e.includes(name)), `expected an error mentioning ${name}`);
  }
});

test('env: production rejects the dev JWT secret, empty DB password and localhost/http CORS', () => {
  const { errors } = validateEnv({
    ...goodProd, JWT_SECRET: 'pslaser-dev-secret-change-me-0123456789abcdef', DB_PASSWORD: '',
    CORS_ORIGINS: 'http://localhost:3001,http://example.com',
  });
  assert.ok(errors.some((e) => e.startsWith('JWT_SECRET')));
  assert.ok(errors.some((e) => e.startsWith('DB_PASSWORD')));
  assert.ok(errors.some((e) => e.includes('localhost')));
  assert.ok(errors.some((e) => e.includes('must use https')));
});

test('env: malformed values are rejected in every environment', () => {
  assert.ok(validateEnv({ PORT: 'abc' }).errors.length);
  assert.ok(validateEnv({ CORS_ORIGINS: 'https://a.com/path' }).errors.length);
  assert.ok(validateEnv({ INTERNAL_API_KEY: 'short' }).errors.length);
});

test('env: TRUST_PROXY=true is refused; hops and CIDRs are parsed', () => {
  assert.ok(validateEnv({ TRUST_PROXY: 'true' }).errors.some((e) => e.includes('spoof')));
  assert.ok(validateEnv({ TRUST_PROXY: 'banana' }).errors.length);
  assert.equal(parseTrustProxy(undefined), false);
  assert.equal(parseTrustProxy('false'), false);
  assert.equal(parseTrustProxy('0'), false);
  assert.equal(parseTrustProxy('1'), 1);
  assert.equal(parseTrustProxy('loopback'), 'loopback');
  assert.deepEqual(parseTrustProxy('loopback, 10.0.0.0/8'), ['loopback', '10.0.0.0/8']);
  assert.deepEqual(validateEnv({ TRUST_PROXY: 'loopback, 10.0.0.0/8' }).errors, []);
});

// ---- structured logging ----
function capture(options = {}) {
  const lines = { out: [], err: [] };
  const log = createLogger({
    now: () => new Date('2026-12-18T10:00:00.000Z'),
    out: { write: (s) => lines.out.push(s) },
    err: { write: (s) => lines.err.push(s) },
    ...options,
  });
  return { log, lines };
}

test('logger: one JSON object per line with time, level, msg and fields', () => {
  const { log, lines } = capture();
  log.info('request', { requestId: 'abc12345', status: 200 });
  assert.equal(lines.out.length, 1);
  assert.ok(lines.out[0].endsWith('\n'));
  assert.deepEqual(JSON.parse(lines.out[0]), { time: '2026-12-18T10:00:00.000Z', level: 'info', msg: 'request', requestId: 'abc12345', status: 200 });
});

test('logger: LOG_LEVEL filters; warn and error go to stderr, info to stdout', () => {
  const { log, lines } = capture({ level: 'warn' });
  log.debug('d'); log.info('i'); log.warn('w'); log.error('e');
  assert.equal(lines.out.length, 0);
  assert.deepEqual(lines.err.map((l) => JSON.parse(l).level), ['warn', 'error']);
  const silent = capture({ level: 'silent' });
  silent.log.error('nothing');
  assert.equal(silent.lines.err.length, 0);
});

test('logger: errors are serialized with name, message and stack; child() adds bindings', () => {
  const { log, lines } = capture();
  log.child({ requestId: 'req-00000001' }).error('unhandled_error', { err: new TypeError('bad thing') });
  const entry = JSON.parse(lines.err[0]);
  assert.equal(entry.requestId, 'req-00000001');
  assert.equal(entry.err.name, 'TypeError');
  assert.equal(entry.err.message, 'bad thing');
  assert.match(entry.err.stack, /TypeError: bad thing/);
});

test('logger: sensitive field names are redacted', () => {
  const { log, lines } = capture();
  log.info('login', { password: 'hunter2', authorization: 'Bearer abc', user: 'asha' });
  const entry = JSON.parse(lines.out[0]);
  assert.equal(entry.password, '[REDACTED]');
  assert.equal(entry.authorization, '[REDACTED]');
  assert.equal(entry.user, 'asha');
});

test('sanitizeUrl: redacts sensitive query values, keeps the rest, never throws', () => {
  assert.equal(sanitizeUrl('/api/enquiries?page=2&status=new'), '/api/enquiries?page=2&status=new');
  assert.equal(sanitizeUrl('/x?token=abc123&page=1'), '/x?token=[REDACTED]&page=1');
  assert.equal(sanitizeUrl('/x?access_token=a&API_KEY=b&email=a%40b.com&phone=98765&ok=1'), '/x?access_token=[REDACTED]&API_KEY=[REDACTED]&email=[REDACTED]&phone=[REDACTED]&ok=1');
  assert.equal(sanitizeUrl('/x?%E0%A4%A=1&password=z'), '/x?%E0%A4%A=1&password=[REDACTED]');
  assert.equal(sanitizeUrl(undefined), '');
  assert.ok(sanitizeUrl(`/x?a=${'z'.repeat(2000)}`).length <= 500);
});

test('env: LOG_* values are validated', () => {
  assert.ok(validateEnv({ LOG_LEVEL: 'loud' }).errors.length);
  assert.ok(validateEnv({ LOG_FORMAT: 'xml' }).errors.length);
  assert.ok(validateEnv({ LOG_TO_FILE: 'yes' }).errors.length);
  assert.deepEqual(validateEnv({ LOG_LEVEL: 'debug', LOG_FORMAT: 'json', LOG_TO_FILE: 'false' }).errors, []);
});
