# PS Laser Web Platform

Web platform for **PS Laser**, a sheet-metal and CNC laser-cutting job shop (Velu, Bhor, Pune), built as the CS3111 *Web Technologies* project (Group K4) at Vishwakarma Institute of Technology, Pune.

Live website: https://pslaser.online

| Application | Folder | Port |
|---|---|---|
| Website with instant estimate (Next.js, TypeScript) | `frontend/` | 3001 |
| PHP estimator and enquiry form | `backend/php-estimator` | 8000 |
| Spring Boot API: estimate, quotes, catalogue, JWT login | `backend/spring-api` | 8081 |
| Node.js API: enquiries and drawing upload | `backend/node-api` | 4000 |

```
frontend/   Next.js website (run: cd frontend && npm install && npm run dev)
backend/    node-api, spring-api, php-estimator, db (schema + seed), CONTRACT.md
docs/       guides, research, reports (PDF/DOCX), old deploy notes
archive/    earlier Vite + React version, kept for history
```

Data stores: MySQL/MariaDB database `pslaser` and a MongoDB activity log. Estimator rates are **sample data**.

## Documentation

- [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md): features, concepts, tech stack, how to run, demo script, team contributions
- [docs/PPT_CONTENT.md](docs/PPT_CONTENT.md): 20-slide presentation content, with images in [docs/ppt-assets/](docs/ppt-assets/)
- [backend/CONTRACT.md](backend/CONTRACT.md): shared schema, JWT, price formula, API shapes

## Run, deploy and operate

- Local development: `cd frontend && npm install && npm run dev`; `cd backend/node-api && npm install && npm start` (MySQL via XAMPP, see `docs/PROJECT_GUIDE.md`).
- Production-like rehearsal: `cp .env.example .env`, fill the secrets, `docker compose up --build` (Next.js + node-api + MySQL), then `node frontend/scripts/smoke.mjs --web http://localhost:3000 --api http://localhost:4000`.
- Production scope: Next.js (`frontend/`) + node-api (`backend/node-api/`) + MySQL. Spring and PHP are course demos and are not deployed.
- CI (`.github/workflows/ci.yml`): lint, typecheck, tests, build for both apps, then Docker image builds.
- **[RUNBOOK.md](RUNBOOK.md)**: post-deploy smoke tests, outage triage, rollback, MySQL backup/restore.

## Team

Vishal Sharma · Gaurav Shende · Rivan Shetty · Gandharv Shinde

## License

MIT (see `LICENSE`).
