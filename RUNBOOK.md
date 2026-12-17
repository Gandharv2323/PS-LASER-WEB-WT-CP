# PS Laser Runbook

Operations guide for the production stack: **Next.js website (`web`) + Express API (`node-api`) + MySQL**.
Provider-neutral: commands use `docker compose` for the local prod-like stack; on a hosting platform use its
equivalent (service logs, redeploy a previous image, environment settings).

| Part | What it is | Port | Liveness | Readiness |
|---|---|---|---|---|
| `web` | Next.js standalone server | 3000 | `GET /api/health` | `GET /api/ready` (200 + `degraded` when node-api is down) |
| `node-api` | Express API: enquiries, uploads, catalogue | 4000 | `GET /healthz` | `GET /readyz` (503 when MySQL is unreachable or shutting down) |
| MySQL | data store | 3306 | | |

**Liveness** = "is the process alive" (restart it if not). **Readiness** = "can it serve right now" (route traffic away if not).
A database outage turns `node-api` *not ready* but does **not** make it *not alive*, so the platform does not restart-loop a healthy process.

Key facts that explain most incidents:
- The website keeps working without node-api: pages are static and the quote form falls back to a **WhatsApp link**. A backend outage is *degraded service*, not a full outage.
- Every request has an id (`X-Request-Id`). A visitor who sees an error gets **"Reference: xxxxxxxx"**; that string finds every log line of their request.
- Production refuses to start with missing/insecure config and exits with `Invalid environment (N problems)` listing each one. A crash-looping new release is almost always this.

---

## 1. Post-deploy smoke tests

Run after every deploy (read-only: it creates no data).

```bash
node frontend/scripts/smoke.mjs --web https://YOUR-SITE --api https://YOUR-API
# local stack:  node frontend/scripts/smoke.mjs --web http://localhost:3000 --api http://localhost:4000
```

All lines must say `PASS` (exit code 0). It checks:

| Side | Check |
|---|---|
| web | `/api/health` 200, `/api/ready` reports `enquiryApi: up`, `/` and `/quote` render, unknown URL gives the custom 404, `sitemap.xml` + `robots.txt`, security headers + `x-request-id`, `POST /api/estimate` returns the reference total |
| api | `/healthz`, `/readyz` (MySQL reachable), `/api/catalogue` returns machines with `Cache-Control`, `POST /api/enquiries` with an empty body returns 400 (validation path works) |

Then, by hand (2 minutes):
1. Open the site in a private window: home, **Estimate** page, **Contact** page (map loads). Browser console has no red errors.
2. Submit the enquiry form with an obviously fake test entry (name `SMOKE TEST`). Expect "Enquiry #N saved". Mark it `lost` in the admin/DB afterwards so nobody chases it.
3. View the page source: `<link rel="canonical">`/sitemap use the **production** domain (not localhost or staging).
4. If a CDN sits in front: purge its cache after the deploy. Static pages are sent with `s-maxage=31536000`, so an un-purged CDN can keep serving the previous release's HTML.
5. Check logs for 2 minutes: no `"level":"error"` lines (see section 2).

Roll back immediately (section 3) if any smoke check fails and the cause is not obvious within ~10 minutes.

---

## 2. Triage a 500 / outage

### 2.1 Severity (decide in the first 2 minutes)

| Sev | Meaning | Examples | Response |
|---|---|---|---|
| **SEV1** | Site unreachable or wrong for everyone | `web` down, every page 5xx, wrong domain/content live | Act now. Declare an incident, post a status update, consider immediate rollback |
| **SEV2** | Core function broken, site still up | Enquiries not saving (WhatsApp fallback works), `node-api` 503, estimate failing | Act within the hour. Tell the team, decide on rollback vs fix |
| **SEV3** | Minor / partial | One page broken, slow responses, 429s for a few visitors | Fix in normal working hours |

### 2.2 Find out what is down

```bash
curl -s -o /dev/null -w "web  liveness %{http_code}\n" https://YOUR-SITE/api/health
curl -s https://YOUR-SITE/api/ready                       # {"status":"ready"|"degraded","dependencies":{"enquiryApi":"up"|"down"}}
curl -s -w "\napi readiness %{http_code}\n" https://YOUR-API/readyz   # 503 => MySQL unreachable / shutting down
```

| What you see | Likely cause | First move |
|---|---|---|
| `web` liveness fails, pages 5xx/timeouts | `web` crashed / not started / out of memory | Read its logs. `Invalid environment` => a missing/wrong env var in this release |
| `web` fine, `/api/ready` says `degraded` | `node-api` down or unreachable from `web` (wrong `NODE_API_URL`, network) | Check `node-api` health next |
| `node-api` `/healthz` fails | `node-api` crashed (config, uncaught exception) | Logs; `Invalid environment` or `uncaught_exception` |
| `/healthz` OK but `/readyz` 503 (`database_unreachable`) | MySQL down, wrong credentials, TLS (`DB_SSL`) misconfigured, connection limit | Check MySQL, then `DB_*` / `DB_SSL*` settings |
| Enquiry form says "offline, nothing was stored" with a Reference | `web` could not reach `node-api` | Find the Reference in the logs (2.3) |
| Many HTTP 429 | rate limit hit (one visitor, or the proxy-IP setting is wrong) | Check `TRUST_PROXY` / `TRUSTED_PROXY_HOPS` / `INTERNAL_API_KEY` match on both services |
| Only one page 500s | a code bug on that route | Logs by request id, then rollback if recent release |

### 2.3 Inspect logs and trace one request

All services write **one JSON object per line** to stdout/stderr (`warn`/`error` on stderr). Set `LOG_LEVEL=debug` temporarily for more detail.

```bash
# recent errors (node-api)
docker compose logs --no-log-prefix --since 30m node-api | grep '"level":"error"'
# with jq:  ... | jq -c 'select(.level=="error")'

# everything about ONE visitor request: use the "Reference" shown to the visitor (first 8 characters
# are enough) or the X-Request-Id response header (browser dev tools > Network, or curl -i)
docker compose logs --no-log-prefix node-api web | grep 'ab12cd34'
# with jq:  ... | jq -c 'select(.requestId // "" | startswith("ab12cd34"))'
```

The `web` server and `node-api` use the **same request id** for one enquiry submission, so searching the id in both services shows the whole path.
On a hosting platform, search its log viewer for the same string.

Log messages worth knowing:

| `msg` | Service | Meaning |
|---|---|---|
| `unhandled_error` | node-api | A request crashed; has `err.message`, `err.stack`, `requestId`, sanitized `url`. The client only saw a generic 500 |
| `uncaught_exception` / `unhandled_rejection` | node-api | Process-level bug; it logs, drains, exits 1 and the platform should restart it. Repeating = crash loop: roll back |
| `database_unreachable_at_startup` | node-api | MySQL not reachable when starting |
| `enquiry_backend_failed` | web | The form could not reach/use node-api (`kind`: network, timeout, http; `status`) |
| `readiness_enquiry_api_down` | web | `/api/ready` could not reach node-api |
| `estimate_rate_limited` | web | A visitor exceeded the estimate limit |
| `request` with `"level":"warn"` / `"error"` | node-api | Access log: 4xx / 5xx responses, with `ms`, `ip`, `requestId` |
| `shutdown_started` / `shutdown_complete` | node-api | Normal stop or crash handling; `exitCode` 0 = normal, 1 = crash |

Never paste personal data (phones, messages) from the database into tickets or chat; logs deliberately do not contain them.

### 2.4 Tell users (do this early, before you have the cause)

- **Visitors:** the site's WhatsApp button keeps working; if enquiries are failing, put a short notice on the site or social page: *"Our online enquiry form is having trouble. Please message us on WhatsApp +91 77199 76990 and we will reply there."*
- **Team / owner, first message (within ~15 min for SEV1/SEV2):**
  > `[SEV2] Enquiry form not saving since 14:10. Website pages are fine; visitors are being sent to WhatsApp. Investigating (owner: <name>). Next update in 30 min.`
- **Updates** every 30 minutes (SEV1) or hourly (SEV2), even if the update is "no change".
- **Resolved:**
  > `[Resolved] Enquiry form working again as of 15:05. Cause: <one line>. Enquiries sent between 14:10 and 15:05 were not stored; they are in WhatsApp. Follow-up: <action>.`
- After an outage, check WhatsApp/phone for enquiries that arrived while the form was down and enter them.

### 2.5 Mitigate (cheapest first)

1. **Bad release?** Roll back (section 3). Do this early for SEV1; it is the fastest reliable fix.
2. **Process stuck/crashed?** Restart the affected service once; if it crashes again, read the logs, do not loop restarts.
3. **Config?** Fix the environment variable and redeploy. Startup validation prints exactly which ones.
4. **Database?** Check disk space, connections and credentials; restore from backup only if data is damaged (section 4).
5. **Traffic spike?** Add `web` instances (stateless). `node-api` currently keeps uploads on local disk and its rate limiter in memory, so run **one** instance until object storage is added (see "Known limits").

### 2.6 After the incident

Write a short note: timeline, impact (how long, how many enquiries missed), root cause, what stopped it, what prevents a repeat. Add the new check or alert to this runbook.

---

## 3. Roll back to the last stable release

**Principle:** every release is an immutable, tagged image (use the git commit short SHA as the tag). Rolling back means redeploying the previous tags, nothing is rebuilt.

Before you need it: keep the last known-good tags written down (a pinned note or the deploy log):
`pslaser/web:<sha>` and `pslaser/node-api:<sha>`.

1. **Declare it** and post the SEV update (section 2.4).
2. **Identify the last stable tags.** The release before the one that broke things (deploy log, or `git log --oneline` + the CI-built images).
3. **Redeploy `node-api` first, then `web`**, pinned to those tags.
   - Hosting platform: redeploy / "rollback to deployment" on each service.
   - Compose: edit `image:` tags (or `--build` from the stable commit: `git checkout <stable-sha>`), then `docker compose up -d`.
4. **Database:** migrations in `backend/db/migrations` are additive (new index/column), so the **previous app version works with the newer schema; do not roll the database back.** Restore a backup (section 4) only if a migration or bug damaged data.
5. **Config:** if the bad release needed new env vars, the old release ignores them. If you changed existing values, put the old values back.
6. **Verify:** run the smoke tests (section 1). Purge the CDN cache.
7. **Communicate** resolved (section 2.4), then create a ticket to fix forward on a branch. Do not redeploy the broken commit until fixed.

Git alternative when tags are unavailable: `git revert <bad-commit>` on `main`, let CI pass, deploy.

---

## 4. MySQL backup and restore

Use a dedicated MySQL user in production (not `root`). Put credentials in the environment (`MYSQL_PWD`) or an option file, never on the command line (it shows up in process lists and shell history).

### Backup (do this daily, and before every migration or risky deploy)

```bash
# Docker/compose (password comes from the container's own env):
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot \
  --single-transaction --routines --triggers --no-tablespaces --set-gtid-purged=OFF pslaser' \
  | gzip > "pslaser-$(date +%F-%H%M).sql.gz"

# Managed / remote MySQL (add the TLS flags your provider requires, e.g. --ssl-mode=VERIFY_CA --ssl-ca=ca.pem):
MYSQL_PWD="$DB_PASSWORD" mysqldump -h "$DB_HOST" -u "$DB_USER" \
  --single-transaction --routines --triggers --no-tablespaces --set-gtid-purged=OFF "$DB_NAME" \
  | gzip > "pslaser-$(date +%F-%H%M).sql.gz"

gzip -t pslaser-*.sql.gz && echo "archive readable"
```

`--single-transaction` takes a consistent snapshot without locking writes (InnoDB). Copy the file **off the database server** (object storage / another machine), keep daily backups for 14 days and weekly for 3 months, and encrypt them (they contain customer phone numbers and e-mails).
Managed MySQL providers also offer automated snapshots/point-in-time recovery: enable them as well.
**Drawings:** uploaded files live in `/app/storage/uploads` (the `uploads` volume), not in MySQL. Back that volume up too (`docker run --rm -v pslaser_uploads:/data -v "$PWD":/out busybox tar czf /out/uploads-$(date +%F).tgz -C /data .`).

### Restore

**Always rehearse into a scratch database first** (do this every quarter, a backup you never restored is a hope, not a backup):

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e \
  "DROP DATABASE IF EXISTS pslaser_restore_check; CREATE DATABASE pslaser_restore_check CHARACTER SET utf8mb4"'
gunzip -c pslaser-YYYY-MM-DD-HHMM.sql.gz | docker compose exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot pslaser_restore_check'
# compare row counts with the live database, then drop the scratch DB
```

**Real restore after data loss/corruption** (this overwrites current data: decide deliberately, and take a fresh backup of the damaged state first, it may contain rows the old backup lacks):

1. Stop writes: scale `node-api` to 0 (the website stays up and uses WhatsApp fallback). Post a status update.
2. Restore into the live database:
   ```bash
   gunzip -c pslaser-YYYY-MM-DD-HHMM.sql.gz | docker compose exec -T mysql sh -c \
     'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot pslaser'
   ```
3. Bring the schema up to date: `docker compose run --rm migrate` (or `npm run migrate` in `backend/node-api`).
4. Start `node-api`, run the smoke tests, tell users it is resolved, and reconcile enquiries received on WhatsApp/phone since the backup time.

Never run `backend/db/reset-dev.sql` or load `seed.sql` against production: the first drops the database, the second adds a demo admin and sample rates.

---

## 5. Routine operations

| Task | How |
|---|---|
| Apply DB migrations | `cd backend/node-api && npm run migrate` (compose: `docker compose run --rm migrate`). `npm run migrate:status` lists pending. Back up first |
| Validate config without starting | `cd backend/node-api && npm run check-env`; the web server validates at start |
| Rotate `INTERNAL_API_KEY` | Change it on **both** `web` and `node-api` together (a mismatch makes node-api rate-limit the whole site as one visitor until fixed) |
| Rotate `JWT_SECRET` | Changing it signs out every staff session |
| Change the public domain | Update `SITE_URL` on `web` **and rebuild the image** with `--build-arg SITE_URL=...` (static pages bake it in), purge the CDN |
| Local prod-like rehearsal | `cp .env.example .env`, fill the secrets, `docker compose up --build`, run the smoke tests, `docker compose down -v` when done |

### Required environment (the server prints what is missing)

`web`: `SITE_URL`, `NODE_API_URL`, `INTERNAL_API_KEY`, `TRUSTED_PROXY_HOPS` (see `frontend/.env.example`).
`node-api`: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_API_KEY`, `TRUST_PROXY`, `CORS_ORIGINS`; optional `DB_SSL*`, `LOG_LEVEL`, and the two scaling switches below (see `backend/node-api/.env.example`).

| Switch | Values | Use it when |
|---|---|---|
| `STORAGE_DRIVER` | `local` (default) or `s3` | `s3` as soon as the API runs on more than one instance or on a host whose disk is wiped on deploy. Needs `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `S3_REGION` (AWS) or `S3_ENDPOINT` (R2, MinIO, B2; `https://` in production). `local` in production logs a warning unless `STORAGE_LOCAL_PERSISTENT=true` (a persistent volume is mounted at `storage/uploads`) |
| `REDIS_URL` | unset (default) or `redis://` / `rediss://` | Several `node-api` instances: shares the enquiry rate-limit counters. Unset = per-instance memory. Redis down = the limiter lets requests through and logs `redis_error` |

The upload bucket is **private**: drawings are only served through `GET /api/enquiries/:id/drawing` (staff token). Never make it public. Switching `STORAGE_DRIVER` is safe: old rows keep their original locator (`storage/uploads/...` or `s3:...`) and stay readable while the files still exist.
`web` and `node-api` must share the same `INTERNAL_API_KEY`. `TRUSTED_PROXY_HOPS` / `TRUST_PROXY` must equal the number of proxies/CDNs in front of each service, otherwise visitors' IPs are wrong and rate limiting misbehaves. Your proxy must pass the original `Host` (or `X-Forwarded-Host`), otherwise form submits fail with "Invalid Server Actions request".

### Known limits

- **Uploads**: with `STORAGE_DRIVER=local` run a single `node-api` instance and keep its `uploads` volume; with `s3` the API is stateless and can scale out. Uploads are received in memory (max `UPLOAD_MAX_MB`, one file per request, rate limited) before being stored.
- **Rate limiters**: the **enquiry** limiter (`node-api`) is shared across instances when `REDIS_URL` is set. The **`/api/estimate`** limiter in `web` is still per instance (in memory): it only protects a cheap calculation, so with N instances a visitor can make up to N x `ESTIMATE_RATE_MAX` calls per window. The enquiry limiter is the one that guards the database, WhatsApp and file storage.
- Redis is only a counter store: losing it never loses data and never blocks enquiries (fail-open).
- Spring Boot and PHP services are not part of this deployment.

---

## 6. Going live checklist

Work top to bottom; each step says how to know it worked. Provider-neutral: use your host's names for "service", "environment variables" and "domain".
A platform that only runs Next.js (serverless/static-edge) can host `web`, but `node-api` and MySQL still need a long-running host and a database.

**A. Prepare the pieces**
- [ ] MySQL 8 database + a dedicated user limited to that database (not root); note host/port. Managed MySQL over a public network: set `DB_SSL=true` (+ `DB_SSL_CA`).
- [ ] Object storage: an S3-compatible **private** bucket and an access key that can read/write/delete objects in that bucket only. (Or, for a single instance: a persistent volume at `storage/uploads` and `STORAGE_LOCAL_PERSISTENT=true`.)
- [ ] Only if you run more than one `node-api` instance: a Redis instance, `REDIS_URL` pointing at it.
- [ ] Generate secrets (`JWT_SECRET`, `INTERNAL_API_KEY`: `node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"`). Store them in the host's secret store, never in git.

**B. Environment variables** (names in section 5; examples in `frontend/.env.example`, `backend/node-api/.env.example`)
- [ ] `node-api`: `NODE_ENV=production`, `DB_*`, `JWT_SECRET`, `INTERNAL_API_KEY`, `TRUST_PROXY` (number of proxies in front), `CORS_ORIGINS=https://<your-domain>`, `STORAGE_DRIVER` + `S3_*`, optional `REDIS_URL`.
- [ ] `web`: `SITE_URL=https://<your-domain>` (**also as a build argument**: static pages bake it in), `NODE_API_URL=<internal address of node-api>`, the same `INTERNAL_API_KEY`, `TRUSTED_PROXY_HOPS`.
- [ ] Check without starting: `cd backend/node-api && npm run check-env` (prints every problem). A wrong value makes the service exit at startup with a list; that is the intended safety net.

**C. Database**
- [ ] Fresh database: load `backend/db/schema.sql` **only** (never `seed.sql` / `reset-dev.sql` in production), then `npm run migrate`.
- [ ] Existing database: **back it up first** (section 4), then `npm run migrate`; `npm run migrate:status` must show nothing pending.

**D. Deploy and verify (before DNS points at it)**
- [ ] Build and start both images (`docker build -f backend/node-api/Dockerfile backend`, `docker build --build-arg SITE_URL=https://<your-domain> frontend`).
- [ ] `GET /healthz` and `GET /readyz` on `node-api` return 200; `GET /api/health` and `/api/ready` on `web` return 200 (`degraded` = node-api unreachable from web: fix `NODE_API_URL`).
- [ ] Startup log of `node-api` (`server_started`) shows the intended `storage` driver and `rateLimitStore`, and **no** `storage_unreachable_at_startup` / `database_unreachable_at_startup` warnings.
- [ ] Run the smoke tests (section 1), then submit one real enquiry **with a drawing** from the website. Then: it appears in the staff list, the drawing downloads, and with `s3` the object exists in the bucket (and is **not** publicly readable). Delete that test enquiry afterwards.

**E. Domain and HTTPS**
- [ ] Point DNS (`A`/`AAAA`/`CNAME`, apex and `www`) at your proxy/CDN/host; it must issue the TLS certificate and redirect `http` to `https`. Pick one canonical host and redirect the other to it.
- [ ] The proxy forwards the original `Host` (or `X-Forwarded-Host`) and appends the client IP to `X-Forwarded-For`. Set `TRUSTED_PROXY_HOPS` (web) and `TRUST_PROXY` (node-api) to the real number of hops, then check in the logs that an enquiry shows your own public IP, not the proxy's.
- [ ] `SITE_URL` equals the live address exactly (scheme + host, no trailing slash); `/robots.txt` and `/sitemap.xml` show that address.
- [ ] Open the live site: padlock, no mixed-content warnings, contact map loads, an enquiry submits. Purge the CDN cache after every deploy (static pages are cached for a year).

**F. After launch**
- [ ] Uptime monitor on `web /api/ready` and `node-api /readyz` (alert on non-200 for 2+ minutes); alerts go to a person who can read this runbook.
- [ ] Daily MySQL backup scheduled and one **restore tested** into a scratch database (section 4). The bucket needs its own retention/versioning setting at your provider.
- [ ] Save the previous image/release id somewhere reachable: that is your rollback (section 3).
