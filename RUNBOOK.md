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
`node-api`: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_API_KEY`, `TRUST_PROXY`, `CORS_ORIGINS`; optional `DB_SSL*`, `LOG_LEVEL` (see `backend/node-api/.env.example`).
`web` and `node-api` must share the same `INTERNAL_API_KEY`. `TRUSTED_PROXY_HOPS` / `TRUST_PROXY` must equal the number of proxies/CDNs in front of each service, otherwise visitors' IPs are wrong and rate limiting misbehaves. Your proxy must pass the original `Host` (or `X-Forwarded-Host`), otherwise form submits fail with "Invalid Server Actions request".

### Known limits (planned follow-ups)

- **Uploads are on local disk**: run a single `node-api` instance (with its `uploads` volume) until drawings move to object storage.
- **Rate limiters are in memory** (`node-api` enquiries, `web` estimate): with several instances each counts separately.
- Spring Boot and PHP services are not part of this deployment.
