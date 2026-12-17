// Health probes. Three endpoints, two meanings:
//
//   GET /healthz     LIVENESS.  "Is the process running?" No dependencies are touched, so a
//                    database outage never makes the platform restart a healthy process.
//                    Body is deliberately minimal (no versions, OS or memory details).
//   GET /readyz      READINESS. "Can this instance serve traffic?" Pings MySQL (bounded by
//                    READINESS_TIMEOUT_MS) and answers 503 when it is unreachable or when the
//                    process is shutting down, so load balancers route around it.
//   GET /api/health  Same check as /readyz in the CONTRACT shape {ok, db} (kept for existing callers).
import { Router } from 'express';
import { config } from '../config/index.js';
import { pingDb } from '../db/pool.js';
import { isShuttingDown } from '../utils/lifecycle.js';
import { asyncHandler } from '../utils/async-handler.js';

async function checkReadiness() {
  if (isShuttingDown()) return { ready: false, db: null, reason: 'shutting_down' };
  const db = await pingDb({ timeoutMs: config.readinessTimeoutMs });
  return { ready: db, db, reason: db ? 'ok' : 'database_unreachable' };
}

const noStore = (res) => res.set('Cache-Control', 'no-store');

/** Mounted at "/" (before request logging so probes do not flood the access log). */
export const probeRouter = Router();

probeRouter.get('/healthz', (req, res) => {
  noStore(res).json({ status: 'ok' });
});

probeRouter.get(
  '/readyz',
  asyncHandler(async (req, res) => {
    const { ready, db, reason } = await checkReadiness();
    noStore(res).status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'unavailable',
      reason,
      checks: { database: db === null ? 'skipped' : db ? 'up' : 'down' },
    });
  }),
);

/** Mounted at /api/health. */
export const healthRouter = Router();

healthRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { ready, db } = await checkReadiness();
    noStore(res).status(ready ? 200 : 503).json({ ok: ready, db: Boolean(db) });
  }),
);
