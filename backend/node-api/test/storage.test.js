// Storage adapters (local disk, S3-compatible) and the facade that routes locators to them.
// S3 is tested two ways: a recording mock client (command shapes) and the real AWS SDK against an
// in-process fake S3 server (endpoint, path-style addressing, request signing). No cloud account needed.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { buffer, text } from 'node:stream/consumers';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const { createLocalStorage } = await import('../src/storage/local.js');
const { createS3Storage, createS3Client } = await import('../src/storage/s3.js');
const { createStorage, StorageNotFoundError } = await import('../src/storage/index.js');
const { startFakeS3 } = await import('./fixtures/fake-s3.mjs');

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'storage-'));
const rootDir = path.join(tmp, 'app');
const uploadsDir = path.join(rootDir, 'storage', 'uploads');
after(() => fs.rm(tmp, { recursive: true, force: true }));

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from('rest-of-file')]);

describe('local adapter', () => {
  const local = createLocalStorage({ dir: uploadsDir, rootDir });

  test('put writes a random-named file and returns the project-relative locator used since v1', async () => {
    const locator = await local.put({ buffer: PNG, ext: '.png' });
    assert.match(locator, /^storage\/uploads\/\d{8}-[0-9a-f]{32}\.png$/);
    assert.deepEqual(await fs.readFile(path.join(rootDir, locator)), PNG);
  });

  test('open streams the file back; remove deletes it and is idempotent', async () => {
    const locator = await local.put({ buffer: PNG, ext: '.png' });
    const { stream, size } = await local.open(locator);
    assert.equal(size, PNG.length);
    assert.deepEqual(await buffer(stream), PNG);
    await local.remove(locator);
    await local.remove(locator); // second delete must not throw
    await assert.rejects(local.open(locator), StorageNotFoundError);
  });

  test('locators that are not plain files inside the uploads folder are refused (path traversal)', async () => {
    for (const bad of ['storage/uploads/../../.env', '../secret', '/etc/passwd', 'storage/uploads/a/b.png', 'storage/uploads/..%2f.env', 's3:uploads/x.png', '']) {
      await assert.rejects(local.open(bad), StorageNotFoundError, bad);
    }
    await local.remove('storage/uploads/../../package.json'); // silently ignored, nothing deleted
  });
});

describe('S3 adapter with a recording mock client', () => {
  function mockClient(handler) {
    const calls = [];
    return { calls, send: async (command) => { calls.push(command); return handler(command); } };
  }

  test('put sends the object to <prefix>/<random name> with its content type and returns an s3: locator', async () => {
    const client = mockClient(() => ({}));
    const s3 = createS3Storage({ client, bucket: 'b', keyPrefix: '/uploads/' });
    const locator = await s3.put({ buffer: PNG, ext: '.png', contentType: 'image/png' });
    assert.match(locator, /^s3:uploads\/\d{8}-[0-9a-f]{32}\.png$/);
    const [cmd] = client.calls;
    assert.equal(cmd.constructor.name, 'PutObjectCommand');
    assert.equal(cmd.input.Bucket, 'b');
    assert.equal(`s3:${cmd.input.Key}`, locator);
    assert.equal(cmd.input.ContentType, 'image/png');
    assert.equal(cmd.input.ContentLength, PNG.length);
  });

  test('open returns the body stream + size; a missing key becomes StorageNotFoundError', async () => {
    const present = createS3Storage({ client: mockClient(() => ({ Body: Readable.from(['hello']), ContentLength: 5 })), bucket: 'b', keyPrefix: 'uploads' });
    const { stream, size } = await present.open('s3:uploads/x.png');
    assert.equal(size, 5);
    assert.equal(await text(stream), 'hello');

    const missing = createS3Storage({ client: mockClient(() => { throw Object.assign(new Error('x'), { name: 'NoSuchKey', $metadata: { httpStatusCode: 404 } }); }), bucket: 'b' });
    await assert.rejects(missing.open('s3:k'), StorageNotFoundError);

    const broken = createS3Storage({ client: mockClient(() => { throw Object.assign(new Error('boom'), { name: 'InternalError', $metadata: { httpStatusCode: 500 } }); }), bucket: 'b' });
    await assert.rejects(broken.open('s3:k'), /boom/); // real outages are NOT disguised as 404
  });

  test('keys outside this environment\'s prefix are neither read nor deleted', async () => {
    const client = mockClient(() => ({}));
    const s3 = createS3Storage({ client, bucket: 'b', keyPrefix: 'prod' });
    await assert.rejects(s3.open('s3:staging/x.png'), StorageNotFoundError);
    await s3.remove('s3:staging/x.png');
    await s3.remove('s3:../other/x.png');
    assert.equal(client.calls.length, 0);
    await s3.remove('s3:prod/x.png');
    assert.equal(client.calls[0].constructor.name, 'DeleteObjectCommand');
  });

  test('check() reports reachability without throwing', async () => {
    assert.deepEqual(await createS3Storage({ client: mockClient(() => ({})), bucket: 'b' }).check(), { ok: true });
    const denied = createS3Storage({ client: mockClient(() => { throw Object.assign(new Error('no'), { name: 'Forbidden', $metadata: { httpStatusCode: 403 } }); }), bucket: 'b' });
    assert.deepEqual(await denied.check(), { ok: false, error: 'Forbidden', status: 403 });
  });
});

describe('S3 adapter + real AWS SDK against a fake S3 server', () => {
  test('round trip: signed requests, path-style URLs, put/get/delete, bucket check', async () => {
    const fake = await startFakeS3({ bucket: 'drawings' });
    try {
      const client = createS3Client({ endpoint: fake.endpoint, region: 'auto', accessKeyId: 'AKIATESTKEY', secretAccessKey: 'secret', forcePathStyle: true });
      const s3 = createS3Storage({ client, bucket: 'drawings', keyPrefix: 'uploads' });
      assert.deepEqual(await s3.check(), { ok: true });

      const locator = await s3.put({ buffer: PNG, ext: '.png', contentType: 'image/png' });
      const key = locator.slice(3);
      assert.deepEqual(fake.objects.get(key).body, PNG);
      assert.equal(fake.objects.get(key).contentType, 'image/png');

      const put = fake.requests.find((r) => r.method === 'PUT');
      assert.equal(put.path, `/drawings/${key}`); // path-style: bucket in the path, not the hostname
      assert.match(put.headers.authorization, /^AWS4-HMAC-SHA256 Credential=AKIATESTKEY\/\d{8}\/auto\/s3\/aws4_request/);
      assert.equal(put.headers['x-amz-checksum-crc32'], undefined); // compatibility: no default checksum trailers

      const { stream, size } = await s3.open(locator);
      assert.equal(size, PNG.length);
      assert.deepEqual(await buffer(stream), PNG);

      await s3.remove(locator);
      assert.equal(fake.objects.size, 0);
      await assert.rejects(s3.open(locator), StorageNotFoundError);
    } finally {
      await fake.close();
    }
  });

  test('wrong bucket / unreachable endpoint -> check() is false (startup warning), put() rejects', async () => {
    const fake = await startFakeS3({ bucket: 'drawings' });
    try {
      const base = { endpoint: fake.endpoint, region: 'auto', accessKeyId: 'k', secretAccessKey: 's', forcePathStyle: true };
      assert.equal((await createS3Storage({ client: createS3Client(base), bucket: 'nope' }).check()).ok, false);
      const deadClient = createS3Client({ ...base, endpoint: 'http://127.0.0.1:1' });
      const dead = createS3Storage({ client: deadClient, bucket: 'drawings' });
      assert.equal((await dead.check()).ok, false);
      await assert.rejects(dead.put({ buffer: PNG, ext: '.png' }));
    } finally {
      await fake.close();
    }
  });
});

describe('storage facade (STORAGE_DRIVER routing)', () => {
  const base = { paths: { uploads: uploadsDir } };

  test('driver=local: writes locally, has no S3 reader, check() is trivially ok', async () => {
    const storage = createStorage({ ...base, storage: { driver: 'local', s3: {} } }, { rootDir });
    assert.equal(storage.driver, 'local');
    assert.match(await storage.put({ buffer: PNG, ext: '.png' }), /^storage\/uploads\//);
    await assert.rejects(storage.open('s3:uploads/x.png'), StorageNotFoundError);
    assert.deepEqual(await storage.check(), { ok: true });
  });

  test('driver=s3: new files go to the bucket, legacy local rows stay readable after switching', async () => {
    const legacy = await createLocalStorage({ dir: uploadsDir, rootDir }).put({ buffer: PNG, ext: '.png' });
    const sent = [];
    const client = { send: async (c) => { sent.push(c.constructor.name); return c.constructor.name === 'GetObjectCommand' ? { Body: Readable.from(['x']), ContentLength: 1 } : {}; } };
    const storage = createStorage({ ...base, storage: { driver: 's3', s3: { bucket: 'b', keyPrefix: 'uploads' } } }, { rootDir, s3Client: client });
    assert.equal(storage.driver, 's3');
    assert.match(await storage.put({ buffer: PNG, ext: '.png' }), /^s3:uploads\//);
    assert.equal((await storage.open(legacy)).size, PNG.length); // served from disk, no S3 call
    assert.ok(!sent.includes('GetObjectCommand'));
    await storage.open('s3:uploads/y.png');
    assert.ok(sent.includes('GetObjectCommand'));
  });
});
