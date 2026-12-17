// Entry point: `npm start` -> node src/server.js
// Starts the Express app on PORT (4000) and shuts down gracefully.
import { createApp } from './app.js';
import { config } from './config/index.js';
import { closePool, pingDb } from './db/pool.js';
import { closeLogs } from './utils/file-logger.js';
import { closeRedis } from './utils/redis.js';
import { getStorage } from './storage/index.js';
import { markShuttingDown } from './utils/lifecycle.js';
import { logger } from './utils/logger.js';
import { registerProcessHandlers } from './utils/process-handlers.js';

const app = createApp();

const server = app.listen(config.port, async () => {
  const db = await pingDb({ timeoutMs: config.readinessTimeoutMs });
  logger.info('server_started', {
    port: config.port,
    env: config.env,
    db: db ? 'up' : 'down',
    trustProxy: config.trustProxy,
    logLevel: config.log.level,
    storage: getStorage().driver,
    rateLimitStore: config.redisUrl ? 'redis' : 'memory',
    probes: ['/healthz', '/readyz'],
  });
  const storageCheck = await getStorage().check();
  if (!storageCheck.ok) logger.warn('storage_unreachable_at_startup', { driver: config.storage.driver, bucket: config.storage.s3.bucket, ...storageCheck });
  if (!db) logger.warn('database_unreachable_at_startup', { host: config.db.host, port: config.db.port });
});

server.on('error', (err) => {
  logger.error('listen_failed', { port: config.port, err });
  process.exit(1);
});

// Graceful shutdown: stop accepting connections, finish in-flight requests, close the MySQL pool and
// flush log streams, then exit with `exitCode` (0 = normal stop, 1 = crash after a fatal error).
let shuttingDown = false;
async function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  markShuttingDown(); // /readyz now answers 503 so load balancers stop routing here
  logger.info('shutdown_started', { reason, exitCode });
  const force = setTimeout(() => {
    logger.error('shutdown_forced', { afterMs: 10_000 });
    process.exit(1);
  }, 10_000);
  force.unref();

  server.close(async () => {
    await closePool().catch(() => {});
    await closeRedis().catch(() => {});
    await closeLogs();
    logger.info('shutdown_complete', { exitCode });
    process.exit(exitCode);
  });
  server.closeIdleConnections(); // keep-alive sockets would otherwise delay close()
}

registerProcessHandlers({ log: logger, shutdown });
