# PS Laser Enquiry API (Node.js + Express)

CS3111 Unit VI. Stores website enquiries (with an optional CAD drawing) in the shared
`pslaser` MySQL database and returns a WhatsApp link, so every quote stays
WhatsApp-first. Staff routes accept the JWT issued by the Spring Boot API.
Syllabus mapping: [`docs/PROJECT_GUIDE.md`](../../docs/PROJECT_GUIDE.md).

## Run

```bash
cd backend/node-api
npm install            # exact versions from package-lock.json
cp .env.example .env   # optional - the defaults already match backend/CONTRACT.md
npm start              # Express API  -> http://localhost:4000  (docs page at /)
npm run dev            # same, restarts on file changes (node --watch)
npm run start:raw      # plain node:http server -> http://localhost:4001
npm test               # node:test + supertest (needs MySQL; cleans up its rows/files)
npm run lint           # syntax check of every .js/.cjs file
```

MySQL: XAMPP on `localhost:3306`, database `pslaser`, user `root`, no password
(`mysql -uroot < backend/db/schema.sql && mysql -uroot pslaser < backend/db/seed.sql`; `schema.sql` is safe to re-run, use `backend/db/reset-dev.sql` to wipe a dev database).

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/healthz` | - | liveness: `{status:"ok"}` (no dependencies touched) |
| GET | `/readyz` | - | readiness: pings MySQL; `503` if unreachable or shutting down |
| GET | `/api/health` | - | `{ok, db}` (same check as `/readyz`; `503` when MySQL is down) |
| POST | `/api/enquiries` | - (rate limited) | JSON or multipart; optional `drawing` (dxf/dwg/pdf/png/jpg, <= 10 MB) -> `201 {id, whatsappUrl}` |
| GET | `/api/enquiries` | admin/staff JWT | `?page&pageSize(<=100)&status` -> `{items, page, pageSize, total, totalPages}` |
| PATCH | `/api/enquiries/:id` | admin/staff JWT | `{status: new\|contacted\|quoted\|won\|lost}` -> updated enquiry |
| GET | `/api/enquiries/:id/drawing` | admin/staff JWT | streams the private upload as an attachment |
| GET | `/api/catalogue` | - | `{machines, services}`, 60 s memory cache, `X-Cache: HIT\|MISS`, `Cache-Control` + ETag |
| GET | `/api/logs/requests` | admin JWT | tail of the request log file (`?bytes=`), or `?download=1`; only when `LOG_TO_FILE=true` (default except production) |
| GET | `/` | - | static API docs page (`public/`) |

Errors use the Spring API shape: `{status, error, message, fieldErrors?, requestId}`.

`source` defaults to `node`; a caller may pass one of `next, php, spring, node`.

### curl

```bash
curl http://localhost:4000/api/health
curl -X POST http://localhost:4000/api/enquiries -H "Content-Type: application/json" \
  -d '{"name":"Asha Patil","phone":"9876543210","serviceSlug":"laser-cutting","message":"50 pcs MS 3 mm brackets"}'
curl -X POST http://localhost:4000/api/enquiries -F name="Asha Patil" -F phone=9876543210 \
  -F message="Please quote this part" -F drawing=@bracket.dxf

# Staff token: log in through Spring (POST http://localhost:8081/api/auth/login), or mint a
# dev token with the CONTRACT dev secret:
TOKEN=$(node -e "console.log(require('jsonwebtoken').sign({sub:'1',email:'admin@pslaser.local',role:'admin'},'pslaser-dev-secret-change-me-0123456789abcdef',{algorithm:'HS256',expiresIn:'8h'}))")
curl "http://localhost:4000/api/enquiries?status=new" -H "Authorization: Bearer $TOKEN"
curl -X PATCH http://localhost:4000/api/enquiries/12 -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"status":"contacted"}'
```

## Layout

```
src/
  server.js          listen + graceful shutdown (SIGINT/SIGTERM)
  raw-server.js      the same idea with only node:http (no Express), port 4001
  app.js             Express app factory: middleware chain + routers + 404/error handler
  config/            index.js (dotenv, paths), file-rules.cjs (CommonJS, loaded via createRequire)
  db/pool.js         mysql2/promise pool, ping, withTransaction
  storage/           upload adapters behind one interface: local.js (disk), s3.js (S3-compatible), index.js (STORAGE_DRIVER routing)
  routes/            health, catalogue, enquiries, logs
  middleware/        request-id, request-logger, cors, auth (JWT), validate (zod), upload (multer), rate-limit, error-handler
  services/          enquiry-service (SQL), catalogue-service (60 s cache)
  schemas/           zod request schemas
  events/            EventEmitter 'enquiry:created' -> WhatsApp link + audit log
  utils/             ids (crypto), whatsapp, file-logger (write streams), async-handler, http-error, redis (optional shared rate-limit store)
public/              API docs page, CSS, JS, logo, favicon (express.static)
storage/uploads/     private drawings with STORAGE_DRIVER=local (random names, never served statically)
storage/logs/        requests.log, events.log (only with LOG_TO_FILE=true; the real log is stdout)
test/                api.test.js (integration), storage*.test.js (adapters + S3 through a fake S3 server), env-storage, redis, db (migrations), units
```

Security notes: uploads are checked by extension + MIME whitelist and, for pdf/png/jpg, by
magic bytes before anything is stored; a request that fails after the upload deletes the stored object again. JWTs are verified with the
algorithm pinned to HS256. The JWT secret in `.env.example` is the shared dev value;
set a real one (same as Spring) before any deployment.

## Production notes

- **Logging:** structured JSON on stdout/stderr (`LOG_LEVEL`, `LOG_FORMAT`), request ids in every line, query strings sanitized.
  `uncaughtException` / `unhandledRejection` are logged, the server drains and exits 1.
- **Config is validated at start** (`npm run check-env`); in production missing/insecure values stop the process.
- **Migrations:** `npm run migrate` / `npm run migrate:status` (see `../db/migrations/README.md`). **TLS to MySQL:** `DB_SSL`, `DB_SSL_CA`.
- **Uploads (`STORAGE_DRIVER`):** `local` (default, `storage/uploads`) or `s3` (R2, AWS S3, MinIO, ... via `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`). The bucket is private; staff download through `GET /api/enquiries/:id/drawing`, which streams the object, so no bucket URL is ever exposed. Rows keep the locator they were saved with, so switching drivers keeps old drawings readable.
  Try S3 locally without a cloud account: run any S3-compatible server (for example `docker run -p 9190:9090 adobe/s3mock`, or a MinIO binary), create a bucket, then set `STORAGE_DRIVER=s3 S3_ENDPOINT=http://localhost:9190 S3_BUCKET=<bucket> S3_ACCESS_KEY_ID=<any> S3_SECRET_ACCESS_KEY=<any>` (http endpoints are allowed outside production only). `npm test` already covers the S3 driver without any server (fake S3 inside the test run).
- **Several instances:** set `STORAGE_DRIVER=s3` and `REDIS_URL` (shared enquiry rate-limit counters; unset = in-memory; Redis outage = fail-open). Everything else in the API is stateless.
- **Docker:** `docker build -f backend/node-api/Dockerfile -t pslaser/node-api backend` (context is `backend/`). Full local stack: root `docker-compose.yml`.
- **Operations:** see the root `RUNBOOK.md`.
