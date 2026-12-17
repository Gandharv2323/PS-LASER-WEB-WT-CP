// Fail-fast validation of the Phase 3 settings: STORAGE_DRIVER / S3_* / REDIS_URL.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

process.env.LOG_LEVEL = 'silent';
const { validateEnv } = await import('../src/config/validate-env.js');

const prodBase = {
  NODE_ENV: 'production', DB_HOST: 'db', DB_NAME: 'pslaser', DB_USER: 'app', DB_PASSWORD: 'pw',
  JWT_SECRET: 'x'.repeat(40) + '-real', INTERNAL_API_KEY: 'k'.repeat(40), TRUST_PROXY: '1',
  CORS_ORIGINS: 'https://pslaser.online',
};
const s3Ok = { STORAGE_DRIVER: 's3', S3_BUCKET: 'drawings', S3_ACCESS_KEY_ID: 'AKIA', S3_SECRET_ACCESS_KEY: 'secret', S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com' };
const has = (list, text) => list.some((m) => m.includes(text));

describe('STORAGE_DRIVER', () => {
  test('default (unset) and "local" are valid outside production', () => {
    assert.deepEqual(validateEnv({}).errors, []);
    assert.deepEqual(validateEnv({ STORAGE_DRIVER: 'local' }).errors, []);
  });

  test('unknown driver is rejected', () => {
    assert.ok(has(validateEnv({ STORAGE_DRIVER: 'gcs' }).errors, 'STORAGE_DRIVER must be local or s3'));
  });

  test('s3 without bucket/credentials fails fast, naming each missing variable (any environment)', () => {
    const { errors } = validateEnv({ STORAGE_DRIVER: 's3' });
    for (const name of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']) assert.ok(has(errors, name), name);
    assert.ok(has(errors, 'S3_REGION'), 'real AWS (no endpoint) needs a region');
  });

  test('s3 with an endpoint (R2/MinIO) does not need a region; AWS with a region does not need an endpoint', () => {
    assert.deepEqual(validateEnv({ ...s3Ok }).errors, []);
    const { S3_ENDPOINT, ...aws } = s3Ok;
    assert.deepEqual(validateEnv({ ...aws, S3_REGION: 'ap-south-1' }).errors, []);
  });

  test('endpoint must be a URL; https is mandatory in production except for localhost', () => {
    assert.ok(has(validateEnv({ ...s3Ok, S3_ENDPOINT: 'not a url' }).errors, 'S3_ENDPOINT'));
    assert.ok(has(validateEnv({ ...s3Ok, S3_ENDPOINT: 'ftp://x' }).errors, 'http:// or https://'));
    assert.deepEqual(validateEnv({ ...s3Ok, S3_ENDPOINT: 'http://minio:9000' }).errors, []); // dev: fine
    assert.ok(has(validateEnv({ ...prodBase, ...s3Ok, S3_ENDPOINT: 'http://minio.example.com:9000' }).errors, 'https:// in production'));
    assert.deepEqual(validateEnv({ ...prodBase, ...s3Ok }).errors, []);
  });

  test('bad S3_FORCE_PATH_STYLE / S3_KEY_PREFIX are rejected', () => {
    assert.ok(has(validateEnv({ ...s3Ok, S3_FORCE_PATH_STYLE: 'yes' }).errors, 'S3_FORCE_PATH_STYLE'));
    assert.ok(has(validateEnv({ ...s3Ok, S3_KEY_PREFIX: '../other' }).errors, 'S3_KEY_PREFIX'));
  });

  test('production + local: warns about ephemeral disk unless a persistent volume is acknowledged', () => {
    const warn = validateEnv({ ...prodBase }).warnings;
    assert.ok(has(warn, 'STORAGE_DRIVER=local in production'));
    assert.ok(has(warn, 'persistent volume'));
    assert.ok(!has(validateEnv({ ...prodBase, STORAGE_LOCAL_PERSISTENT: 'true' }).warnings, 'STORAGE_DRIVER=local'));
    assert.ok(!has(validateEnv({ ...prodBase, ...s3Ok }).warnings, 'STORAGE_DRIVER=local'));
    assert.ok(!has(validateEnv({}).warnings, 'STORAGE_DRIVER=local'), 'no noise in development');
  });

  test('S3_* set while the driver is local warns that uploads still go to disk', () => {
    assert.ok(has(validateEnv({ S3_BUCKET: 'b' }).warnings, 'uploads still go to local disk'));
  });
});

describe('REDIS_URL', () => {
  test('optional; valid redis:// and rediss:// URLs pass', () => {
    assert.deepEqual(validateEnv({}).errors, []);
    assert.deepEqual(validateEnv({ REDIS_URL: 'redis://localhost:6379' }).errors, []);
    assert.deepEqual(validateEnv({ REDIS_URL: 'rediss://:pw@cache.example.com:6380' }).errors, []);
  });

  test('garbage or wrong scheme is rejected', () => {
    assert.ok(has(validateEnv({ REDIS_URL: 'localhost:6379' }).errors, 'REDIS_URL'));
    assert.ok(has(validateEnv({ REDIS_URL: 'http://localhost:6379' }).errors, 'redis:// or rediss://'));
  });

  test('production: plain redis:// to a remote host warns (unencrypted); TLS or localhost does not', () => {
    assert.ok(has(validateEnv({ ...prodBase, REDIS_URL: 'redis://cache.internal:6379' }).warnings, 'not encrypted'));
    assert.ok(!has(validateEnv({ ...prodBase, REDIS_URL: 'rediss://cache.example.com:6380' }).warnings, 'not encrypted'));
    assert.ok(!has(validateEnv({ ...prodBase, REDIS_URL: 'redis://localhost:6379' }).warnings, 'not encrypted'));
  });
});
