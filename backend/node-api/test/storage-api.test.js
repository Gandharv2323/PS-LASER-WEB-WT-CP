// End-to-end with STORAGE_DRIVER=s3: the real Express app + real MySQL + the real AWS SDK talking to an
// in-process fake S3 server. Proves uploads leave the local disk entirely and downloads still work.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import request from 'supertest';

const { startFakeS3 } = await import('./fixtures/fake-s3.mjs');
const fake = await startFakeS3({ bucket: 'drawings' });

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.REQUEST_LOG_FILE = 'requests-s3test.log';
process.env.EVENT_LOG_FILE = 'events-s3test.log';
process.env.STORAGE_DRIVER = 's3';
process.env.S3_ENDPOINT = fake.endpoint;
process.env.S3_BUCKET = 'drawings';
process.env.S3_ACCESS_KEY_ID = 'AKIATESTKEY';
process.env.S3_SECRET_ACCESS_KEY = 'test-secret';

const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config/index.js');
const { pool, closePool } = await import('../src/db/pool.js');
const { closeLogs } = await import('../src/utils/file-logger.js');
const { getStorage } = await import('../src/storage/index.js');
const { createEnquiry } = await import('../src/services/enquiry-service.js');
const path = await import('node:path');

const app = createApp({ rateLimiter: (req, res, next) => next() });
const token = jwt.sign({ sub: '2', email: 'staff@pslaser.local', role: 'staff' }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '1h' });
const DXF = Buffer.from('0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n');
const created = [];
const localFiles = async () => (await fs.readdir(config.paths.uploads).catch(() => [])).filter((f) => f !== '.gitkeep');

after(async () => {
  if (created.length) {
    await pool.query('DELETE FROM uploads WHERE enquiry_id IN (?)', [created]);
    await pool.query('DELETE FROM enquiries WHERE id IN (?)', [created]);
  }
  await closePool();
  await closeLogs();
  await fs.rm(path.join(config.paths.logs, 'requests-s3test.log'), { force: true });
  await fs.rm(path.join(config.paths.logs, 'events-s3test.log'), { force: true });
  await fake.close();
});

describe('STORAGE_DRIVER=s3 through the HTTP API', () => {
  test('config picked the s3 driver', () => {
    assert.equal(config.storage.driver, 's3');
    assert.equal(getStorage().driver, 's3');
    assert.equal(config.storage.s3.forcePathStyle, true); // default for a custom endpoint
  });

  test('multipart upload goes to the bucket (not local disk) and the DB stores an s3: locator', async () => {
    const before = await localFiles();
    const res = await request(app)
      .post('/api/enquiries')
      .field('name', 'S3 Test Customer')
      .field('phone', '+91 98765 43210')
      .field('message', 'Automated S3 driver test - safe to delete')
      .attach('drawing', DXF, { filename: 'bracket.dxf', contentType: 'application/octet-stream' })
      .expect(201);
    created.push(res.body.id);

    assert.deepEqual(await localFiles(), before, 'nothing written to local disk');
    const [[row]] = await pool.execute('SELECT stored_path, size_bytes FROM uploads WHERE enquiry_id = ?', [res.body.id]);
    assert.match(row.stored_path, /^s3:uploads\/\d{8}-[0-9a-f]{32}\.dxf$/);
    assert.deepEqual(fake.objects.get(row.stored_path.slice(3)).body, DXF);
  });

  test('staff download streams the object back; no bucket URL or locator leaks anywhere', async () => {
    const id = created[0];
    const res = await request(app).get(`/api/enquiries/${id}/drawing`).set('Authorization', `Bearer ${token}`).buffer(true).parse((r, cb) => {
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    }).expect(200);
    assert.ok(res.body.equals(DXF));
    assert.match(res.headers['content-disposition'], /bracket\.dxf/);
    assert.equal(res.headers['cache-control'], 'private, no-store');
    assert.ok(!JSON.stringify(res.headers).includes(fake.endpoint));

    const list = await request(app).get('/api/enquiries').set('Authorization', `Bearer ${token}`).expect(200);
    assert.ok(!JSON.stringify(list.body).includes('s3:') && !JSON.stringify(list.body).includes(fake.endpoint));
    await request(app).get(`/api/enquiries/${id}/drawing`).expect(401); // still staff-only
  });

  test('object deleted from the bucket -> 404 (not 500)', async () => {
    const [[row]] = await pool.execute('SELECT stored_path FROM uploads WHERE enquiry_id = ?', [created[0]]);
    const saved = fake.objects.get(row.stored_path.slice(3));
    fake.objects.delete(row.stored_path.slice(3));
    await request(app).get(`/api/enquiries/${created[0]}/drawing`).set('Authorization', `Bearer ${token}`).expect(404);
    fake.objects.set(row.stored_path.slice(3), saved);
  });

  test('rejected uploads never reach the bucket (wrong type, bad magic bytes, invalid fields)', async () => {
    const puts = () => fake.requests.filter((r) => r.method === 'PUT').length;
    const before = puts();
    await request(app).post('/api/enquiries').field('name', 'x y').field('phone', '+91 98765 43210').field('message', 'long enough message here')
      .attach('drawing', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/x-msdownload' }).expect(400);
    await request(app).post('/api/enquiries').field('name', 'x y').field('phone', '+91 98765 43210').field('message', 'long enough message here')
      .attach('drawing', Buffer.from('not a png'), { filename: 'part.png', contentType: 'image/png' }).expect(400);
    await request(app).post('/api/enquiries').field('name', 'x').field('phone', 'bad').field('message', 'hi')
      .attach('drawing', DXF, { filename: 'part.dxf', contentType: 'application/dxf' }).expect(400);
    assert.equal(puts(), before);
  });

  test('DB failure after the upload deletes the stored object again (no orphans)', async () => {
    const keysBefore = new Set(fake.objects.keys());
    const bad = { name: null, phone: '1', message: 'm', source: 'node' }; // NULL into NOT NULL column -> INSERT fails in every SQL mode
    await assert.rejects(createEnquiry(bad, { originalname: 'p.dxf', mimetype: 'application/dxf', size: DXF.length, buffer: DXF }));
    assert.deepEqual(new Set(fake.objects.keys()), keysBefore);
    assert.ok(fake.requests.some((r) => r.method === 'DELETE'), 'a DELETE was issued for the orphan');
  });
});
