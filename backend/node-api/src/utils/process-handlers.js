// Last-resort handlers. After an uncaught exception or unhandled rejection the process state is
// unknown, so we log it (with stack and any request context already attached to the error), run the
// graceful shutdown (stop accepting, drain, close the DB pool) and exit NON-ZERO so the platform
// restarts a clean instance. SIGINT/SIGTERM are normal stops (exit code 0).
export function registerProcessHandlers({ log, shutdown }) {
  process.on('uncaughtException', (err, origin) => {
    log.error('uncaught_exception', { err, origin });
    shutdown('uncaughtException', 1);
  });
  process.on('unhandledRejection', (reason) => {
    log.error('unhandled_rejection', { err: reason instanceof Error ? reason : new Error(String(reason)) });
    shutdown('unhandledRejection', 1);
  });
  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
}
