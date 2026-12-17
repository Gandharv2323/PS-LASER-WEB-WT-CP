// Child process for process.test.js: registers the real handlers, then crashes on purpose.
process.env.LOG_FORMAT = 'json';
const { registerProcessHandlers } = await import('../../src/utils/process-handlers.js');
const { logger } = await import('../../src/utils/logger.js');
registerProcessHandlers({
  log: logger,
  shutdown: (reason, exitCode) => {
    logger.info('shutdown_started', { reason, exitCode });
    process.exit(exitCode);
  },
});
const mode = process.argv[2];
if (mode === 'exception') setTimeout(() => { throw new Error('boom-exception'); }, 10);
if (mode === 'rejection') Promise.reject(new Error('boom-rejection'));
if (mode === 'sigterm') { setTimeout(() => process.emit('SIGTERM'), 10); }
