// Central configuration (ES module). Reads process.env (optionally filled from
// a .env file by dotenv) and exposes typed, defaulted settings to the app.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { buildSslOptions } from '../db/ssl.js';
import { DEV_JWT_SECRET, parseTrustProxy, validateEnv } from './validate-env.js';

// ESM has no __dirname: rebuild it from import.meta.url with the url + path modules.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..'); // backend/node-api

dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const env = process.env;

// Fail fast: refuse to boot with missing/insecure configuration instead of failing later
// (or worse, running in production with a development default).
const { errors, warnings } = validateEnv(env);
for (const w of warnings) console.warn(`[config] warning: ${w}`);
if (errors.length) {
  console.error(`[config] Invalid environment (${errors.length} problem${errors.length > 1 ? 's' : ''}):`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error('[config] See backend/node-api/.env.example. Exiting.');
  process.exit(1);
}
const int = (value, fallback) => {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
};

export const config = Object.freeze({
  env: env.NODE_ENV ?? 'development',
  port: int(env.PORT, 4000),
  rawPort: int(env.RAW_PORT, 4001),
  db: Object.freeze({
    host: env.DB_HOST ?? 'localhost',
    port: int(env.DB_PORT, 3306),
    database: env.DB_NAME ?? 'pslaser',
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    connectionLimit: int(env.DB_POOL_SIZE, 10),
    connectTimeout: int(env.DB_CONNECT_TIMEOUT_MS, 5000),
    ssl: buildSslOptions(env), // undefined unless DB_SSL=true
  }),
  // Same secret + claims as the Spring Boot API (backend/CONTRACT.md -> Auth).
  jwtSecret: env.JWT_SECRET || DEV_JWT_SECRET,
  corsOrigins: (env.CORS_ORIGINS ??
    'http://localhost:3001,http://localhost:8000')
    .split(',').map((s) => s.trim()).filter(Boolean),
  // Express `trust proxy`: false (socket address) unless TRUST_PROXY names hops or proxy ranges.
  trustProxy: parseTrustProxy(env.TRUST_PROXY),
  // Shared secret with the Next.js server. Only requests carrying it may supply X-Client-IP
  // (the real visitor address); without it the header is ignored. Unset = feature off.
  internalApiKey: (env.INTERNAL_API_KEY ?? '').trim(),
  readinessTimeoutMs: int(env.READINESS_TIMEOUT_MS, 2000),
  whatsappNumber: env.WHATSAPP_NUMBER ?? '917719976990',
  uploadMaxBytes: int(env.UPLOAD_MAX_MB, 10) * 1024 * 1024,
  enquiryRateLimit: Object.freeze({
    windowMs: int(env.ENQUIRY_RATE_WINDOW_MIN, 15) * 60 * 1000,
    max: int(env.ENQUIRY_RATE_MAX, 20),
  }),
  // Where drawing uploads are stored: "local" (disk, default) or "s3" (any S3-compatible bucket).
  storage: Object.freeze({
    driver: (env.STORAGE_DRIVER ?? '').trim() || 'local',
    s3: Object.freeze({
      endpoint: (env.S3_ENDPOINT ?? '').trim(), // empty = AWS S3 itself
      bucket: (env.S3_BUCKET ?? '').trim(),
      region: (env.S3_REGION ?? '').trim() || 'auto', // R2 and most self-hosted S3 accept "auto"/any
      accessKeyId: (env.S3_ACCESS_KEY_ID ?? '').trim(),
      secretAccessKey: (env.S3_SECRET_ACCESS_KEY ?? '').trim(),
      keyPrefix: (env.S3_KEY_PREFIX ?? 'uploads').trim(),
      // path-style (host/bucket/key) is the safe default for custom endpoints (MinIO, R2); AWS uses virtual-host style.
      forcePathStyle: (env.S3_FORCE_PATH_STYLE ?? String(Boolean((env.S3_ENDPOINT ?? '').trim()))) === 'true',
    }),
  }),
  // Optional shared store for rate limiting across several instances. Unset = in-memory (one instance).
  redisUrl: (env.REDIS_URL ?? '').trim(),
  catalogueCacheMs: int(env.CATALOGUE_CACHE_SECONDS, 60) * 1000,
  paths: Object.freeze({
    public: path.join(ROOT_DIR, 'public'),
    uploads: path.join(ROOT_DIR, 'storage', 'uploads'),
    logs: path.join(ROOT_DIR, 'storage', 'logs'),
    // Numbered SQL migrations (backend/db/migrations in the repo; MIGRATIONS_DIR inside the Docker image).
    migrations: env.MIGRATIONS_DIR ? path.resolve(env.MIGRATIONS_DIR) : path.resolve(ROOT_DIR, '..', 'db', 'migrations'),
  }),
  log: Object.freeze({
    level: env.LOG_LEVEL || 'info',
    // pretty one-liners for humans in development, JSON everywhere else (what log collectors parse)
    format: env.LOG_FORMAT || ((env.NODE_ENV ?? 'development') === 'development' ? 'pretty' : 'json'),
    // Optional extra copy of the access/event logs in storage/logs (teaching feature, GET /api/logs/requests).
    // Off in production: container disks are ephemeral and stdout is the source of truth.
    toFile: (env.LOG_TO_FILE ?? String((env.NODE_ENV ?? 'development') !== 'production')) === 'true',
  }),
  requestLogFile: env.REQUEST_LOG_FILE ?? 'requests.log',
  eventLogFile: env.EVENT_LOG_FILE ?? 'events.log',
});
