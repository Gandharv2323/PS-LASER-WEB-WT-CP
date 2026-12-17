# PS Laser — full-stack contract (CS3111 Web Technologies mapping)

Every syllabus unit is implemented as a real PS Laser feature. All parts share one
MySQL database and the contracts below, so they can call each other.

## Folders, ports, units

| Folder | Tech | Port | Syllabus unit | Feature |
|---|---|---|---|---|
| `/` (Next.js app, `src/`) | Next.js 16, React 19, TypeScript | 3001 | Units II and V | Public website + `/quote` estimator, SSG/ISR, hooks, state, API integration |
| `backend/php-estimator/` | Plain PHP 8.2 + MySQL (PDO) | 8000 (`php -S`) | Unit I PHP | Laser-cutting cost estimator + drawing upload + enquiry form |
| `backend/spring-api/` | Spring Boot 3 (Java 21), Maven wrapper | 8081 | Unit IV | Main REST API: catalogue, estimates, quotes, auth (JWT), JPA MySQL + MongoDB |
| `backend/node-api/` | Node 24 + Express | 4000 | Unit VI | Enquiry + drawing-upload API, file-system logging, static resources |
| `backend/db/` | MySQL (XAMPP MariaDB 10.4) | 3306 | all | `schema.sql`, `seed.sql`, `generate-seed.ts` |

Other infra: MongoDB in Docker on 27017 (`docker run -d --name pslaser-mongo -p 27017:27017 mongo:7`), used by Spring Boot (NoSQL topic) and optionally Node.

## Database

- Host `localhost:3306`, database `pslaser`, user `root`, empty password (XAMPP default — dev only). Every service reads `DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD` env vars with those defaults.
- Start MySQL: `C:\xampp\mysql_start.bat` (or XAMPP control panel).
- Create (safe to re-run, never drops data): `mysql -uroot < backend/db/schema.sql`; demo data (dev only): `mysql -uroot pslaser < backend/db/seed.sql`.
- Wipe and rebuild locally (DESTRUCTIVE, dev only): `mysql -uroot < backend/db/reset-dev.sql`. Production: `schema.sql` only, plus numbered scripts in `backend/db/migrations/`.
- Tables: `users` (bcrypt `$2y$`), `machines`, `services`, `materials`, `rates` (SAMPLE prices, `is_sample=1`), `settings`, `enquiries`, `uploads`, `quotes`.
- Seed admin login: see `backend/db/SEED_CREDENTIALS.md` (test values only).

## Auth

- JWT HS256, secret from env `JWT_SECRET` (dev default `pslaser-dev-secret-change-me-0123456789abcdef`, ≥32 bytes). Claims: `sub` = user id, `email`, `role` (`admin|staff|customer`), `exp` 8 h.
- Spring Boot issues tokens (`POST /api/auth/login`). Node verifies the same tokens for admin routes.
- Header: `Authorization: Bearer <token>`.

## Price estimate formula (identical in PHP, Spring, Next)

Inputs: `materialCode, thicknessMm, lengthMm, widthMm, cutLengthMm, pierces, bends, powderCoat (bool), quantity`.

1. Validate: material exists; `0 < thicknessMm ≤ materials.max_thickness_mm`; `quantity ≥ 1`; dims > 0, ≤ 3000 × 1500 (laser bed).
2. Rate row = `rates` where `material_code = code AND thickness BETWEEN thickness_from_mm AND thickness_to_mm`.
3. `areaM2 = lengthMm × widthMm / 1e6`
4. `weightKg = areaM2 × thicknessMm × density_g_cm3`
5. `material = weightKg × material_rate_per_kg`
6. `cutting = (cutLengthMm / 1000) × cut_rate_per_m`
7. `piercing = pierces × pierce_rate`
8. `bending = bends × settings.bend_rate_inr`
9. `coating = powderCoat ? areaM2 × 2 × settings.powder_coat_rate_per_sqm : 0`
10. `perPart = material + cutting + piercing + bending + coating` (round 2 dp)
11. `subtotal = perPart × quantity`; `gst = subtotal × settings.gst_percent / 100`; `total = subtotal + gst` (round 2 dp)
12. Response always includes `isSample: true` while `settings.rates_are_sample = '1'`, and every UI shows "Indicative estimate — final quote on WhatsApp".

Estimate response JSON: `{ "materialCode", "thicknessMm", "quantity", "breakdown": { "material", "cutting", "piercing", "bending", "coating" }, "perPart", "subtotal", "gst", "total", "currency": "INR", "isSample": true }`.

## Spring Boot REST API (base `http://localhost:8081`)

Public:
- `POST /api/auth/login` `{email,password}` → `{token, user:{id,name,email,role}}`
- `POST /api/auth/register` `{name,email,phone,password}` → customer user + token
- `GET /api/machines`, `GET /api/machines/{slug}`
- `GET /api/services`, `GET /api/materials`
- `POST /api/quotes/estimate` (body = estimate inputs) → estimate JSON (not saved)
- `POST /api/quotes` (estimate inputs + `customerName`, `customerPhone`) → saved quote with `quoteNo`
Authenticated (JWT):
- `GET /api/me`, `GET /api/me/quotes` (customer's quotes by phone/email)
- Admin/staff: `GET /api/admin/enquiries`, `GET /api/admin/activity` (MongoDB)
Ops: `/actuator/health`, `/actuator/info`, `/actuator/metrics`.
Errors: `{ "status", "error", "message", "fieldErrors"?: {field: msg} }`.

## Node/Express API (base `http://localhost:4000`)

- `GET /healthz` (liveness, `{status:"ok"}`) and `GET /readyz` (readiness: pings MySQL, `503` if unreachable or shutting down)
- `GET /api/health` → `{ok, db}`; `200` when ready, `503` `{ok:false, db:false}` when MySQL is unreachable
- `POST /api/enquiries` JSON `{name, phone, email?, serviceSlug?, machineSlug?, message, source?}` or `multipart/form-data` with optional `drawing` file (dxf, dwg, pdf, png, jpg; ≤ 10 MB) → `201 {id, whatsappUrl}` (the file is kept in `uploads` storage: local disk or an S3-compatible bucket, see node-api `STORAGE_DRIVER`; `uploads.stored_path` holds an opaque locator, never a public URL)
- `GET /api/enquiries` (JWT admin/staff), `PATCH /api/enquiries/:id` `{status}` (JWT admin/staff)
- `GET /api/catalogue` → machines + services from MySQL
- Static: `GET /` serves `backend/node-api/public/` (API docs page).

## CORS

All APIs allow origins `http://localhost:3001` and `http://localhost:8000`.

## WhatsApp

`https://wa.me/917719976990?text=<urlencoded>` — every "Get Quote" stays WhatsApp-first; APIs additionally store the enquiry.

## Syllabus mapping

See [docs/PROJECT_GUIDE.md](../docs/PROJECT_GUIDE.md).
