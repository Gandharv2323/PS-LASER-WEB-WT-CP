// Process-level safety nets, tested for real in a child process (no DB needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const run = (mode) =>
  spawnSync(process.execPath, ['test/fixtures/crash.mjs', mode], {
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'test', LOG_LEVEL: 'info', LOG_FORMAT: 'json' },
    timeout: 15_000,
  });
const parse = (text) => text.split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('uncaughtException: logged to stderr as JSON with stack, graceful shutdown, exit code 1', () => {
  const r = run('exception');
  assert.equal(r.status, 1);
  const fatal = parse(r.stderr).find((e) => e.msg === 'uncaught_exception');
  assert.ok(fatal, 'expected an uncaught_exception log line');
  assert.equal(fatal.level, 'error');
  assert.equal(fatal.err.message, 'boom-exception');
  assert.match(fatal.err.stack, /boom-exception/);
  assert.ok(parse(r.stdout).some((e) => e.msg === 'shutdown_started' && e.reason === 'uncaughtException' && e.exitCode === 1));
});

test('unhandledRejection: logged then exit code 1', () => {
  const r = run('rejection');
  assert.equal(r.status, 1);
  const fatal = parse(r.stderr).find((e) => e.msg === 'unhandled_rejection');
  assert.equal(fatal?.err.message, 'boom-rejection');
});

test('SIGTERM: clean shutdown, exit code 0', () => {
  const r = run('sigterm');
  assert.equal(r.status, 0);
  assert.ok(parse(r.stdout).some((e) => e.msg === 'shutdown_started' && e.reason === 'SIGTERM' && e.exitCode === 0));
});
