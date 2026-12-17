// Migration runner + TLS option building. Needs the local MySQL (same as api.test.js).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mysql from 'mysql2/promise';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const { config } = await import('../src/config/index.js');
const { applyMigrations, migrationStatus } = await import('../src/db/migrate.js');
const { buildSslOptions } = await import('../src/db/ssl.js');
const { validateEnv } = await import('../src/config/validate-env.js');

const admin = await mysql.createConnection({ ...config.db, database: undefined });
const scratchDbs = [];
const tmpDirs = [];
after(async () => {
  for (const db of scratchDbs) await admin.query(`DROP DATABASE IF EXISTS \`${db}\``);
  await admin.end();
  for (const d of tmpDirs) await fs.rm(d, { recursive: true, force: true });
});

async function scratch() {
  const db = `pslaser_migtest_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await admin.query(`CREATE DATABASE \`${db}\``);
  scratchDbs.push(db);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'migs-'));
  tmpDirs.push(dir);
  return { db, dir, connection: { database: db } };
}

describe('migration runner (scratch database)', () => {
  test('applies pending files in numeric order, records them, second run is a no-op', async () => {
    const { dir, connection } = await scratch();
    await fs.writeFile(path.join(dir, '010_second.sql'), 'INSERT INTO t VALUES (2);');
    await fs.writeFile(path.join(dir, '002_first.sql'), 'CREATE TABLE t (n INT); INSERT INTO t VALUES (1);');
    await fs.writeFile(path.join(dir, 'notes.txt'), 'ignored');
    const first = await applyMigrations({ dir, connection });
    assert.deepEqual(first.applied, ['002_first.sql', '010_second.sql']);
    const second = await applyMigrations({ dir, connection });
    assert.deepEqual(second.applied, []);
    assert.deepEqual((await migrationStatus({ dir, connection })).pending, []);
  });

  test('a failing migration stops the run and is NOT recorded', async () => {
    const { dir, connection } = await scratch();
    await fs.writeFile(path.join(dir, '001_ok.sql'), 'CREATE TABLE ok (n INT);');
    await fs.writeFile(path.join(dir, '002_bad.sql'), 'ALTER TABLE does_not_exist ADD COLUMN x INT;');
    await fs.writeFile(path.join(dir, '003_after.sql'), 'CREATE TABLE after_bad (n INT);');
    await assert.rejects(applyMigrations({ dir, connection }), /002_bad\.sql failed/);
    const status = await migrationStatus({ dir, connection });
    assert.deepEqual(status.applied, ['001_ok.sql']);
    assert.deepEqual(status.pending, ['002_bad.sql', '003_after.sql']); // 003 never ran
  });
});

describe('real migrations on the pslaser database', () => {
  test('001 creates both indexes; running again changes nothing (idempotent)', async () => {
    await applyMigrations();
    const again = await applyMigrations();
    assert.deepEqual(again.applied, []);
    const [rows] = await admin.query(
      `SELECT table_name AS t, index_name AS i, GROUP_CONCAT(column_name ORDER BY seq_in_index) AS cols
         FROM information_schema.statistics WHERE table_schema = ? AND index_name IN (?, ?) GROUP BY table_name, index_name`,
      [config.db.database, 'idx_enquiries_status_created', 'idx_quotes_customer_phone'],
    );
    const byIndex = Object.fromEntries(rows.map((r) => [r.i, `${r.t}(${r.cols})`]));
    assert.equal(byIndex.idx_enquiries_status_created, 'enquiries(status,created_at)');
    assert.equal(byIndex.idx_quotes_customer_phone, 'quotes(customer_phone)');
  });

  test('the new index serves the admin list query without a filesort (old index needs one)', async () => {
    // FORCE INDEX: on a tiny table the optimizer would pick a full scan, which proves nothing.
    const explain = async (index) => {
      const [plan] = await admin.query(
        `EXPLAIN SELECT * FROM \`${config.db.database}\`.enquiries FORCE INDEX (${index}) WHERE status = 'new' ORDER BY created_at DESC, id DESC LIMIT 20`,
      );
      return plan.map((r) => `${r.key}|${r.Extra ?? ''}`).join(' ');
    };
    const withNew = await explain('idx_enquiries_status_created');
    assert.match(withNew, /idx_enquiries_status_created/);
    assert.doesNotMatch(withNew, /filesort/i);
    assert.match(await explain('idx_enquiries_status'), /filesort/i);
  });
});

describe('migration 002 (enquiries.created_at)', () => {
  const indexCols = async (db) => {
    const [rows] = await admin.query(
      `SELECT GROUP_CONCAT(column_name ORDER BY seq_in_index) AS cols FROM information_schema.statistics
        WHERE table_schema = ? AND table_name = 'enquiries' AND index_name = 'idx_enquiries_created' GROUP BY index_name`,
      [db],
    );
    return rows[0]?.cols ?? null;
  };

  test('creates the index on the real database; re-running is a no-op', async () => {
    await applyMigrations();
    assert.equal(await indexCols(config.db.database), 'created_at');
    assert.ok((await migrationStatus()).applied.includes('002_add_enquiries_created_at_index.sql'));
    assert.deepEqual((await applyMigrations()).applied, []);
  });

  test('on a database that has the old table without the index: adds it; where it already exists: leaves it', async () => {
    const { db, connection } = await scratch();
    await admin.query(`CREATE TABLE \`${db}\`.enquiries (id INT AUTO_INCREMENT PRIMARY KEY, status VARCHAR(20), created_at TIMESTAMP NULL)`);
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mig002-'));
    tmpDirs.push(dir);
    await fs.copyFile(path.resolve(config.paths.migrations, '002_add_enquiries_created_at_index.sql'), path.join(dir, '002_add_enquiries_created_at_index.sql'));
    assert.equal(await indexCols(db), null);
    assert.deepEqual((await applyMigrations({ dir, connection })).applied, ['002_add_enquiries_created_at_index.sql']);
    assert.equal(await indexCols(db), 'created_at');

    // pre-existing index (database built from the current schema.sql): the script must not fail or duplicate it
    await admin.query(`DELETE FROM \`${db}\`.schema_migrations`);
    assert.deepEqual((await applyMigrations({ dir, connection })).applied, ['002_add_enquiries_created_at_index.sql']);
    const [[{ n }]] = await admin.query(`SELECT COUNT(*) AS n FROM information_schema.statistics WHERE table_schema = ? AND table_name = 'enquiries' AND index_name = 'idx_enquiries_created'`, [db]);
    assert.equal(Number(n), 1);
  });

  test('unfiltered admin list (ORDER BY created_at DESC, id DESC LIMIT n) sorts without a filesort', async () => {
    const explain = async (index) => {
      const [plan] = await admin.query(
        `EXPLAIN SELECT * FROM \`${config.db.database}\`.enquiries FORCE INDEX (${index}) ORDER BY created_at DESC, id DESC LIMIT 20`,
      );
      return plan.map((r) => `${r.key}|${r.Extra ?? ''}`).join(' ');
    };
    const plan = await explain('idx_enquiries_created');
    assert.match(plan, /idx_enquiries_created/);
    assert.doesNotMatch(plan, /filesort/i);
  });

  test('schema.sql defines the same index (kept in sync)', async () => {
    const schema = await fs.readFile(path.resolve(config.paths.migrations, '..', 'schema.sql'), 'utf8');
    assert.match(schema, /INDEX idx_enquiries_created \(created_at\)/);
  });
});

describe('MySQL TLS options', () => {
  test('off by default; DB_SSL=true verifies certificates unless told otherwise', () => {
    assert.equal(buildSslOptions({}), undefined);
    assert.equal(buildSslOptions({ DB_SSL: 'false' }), undefined);
    assert.deepEqual(buildSslOptions({ DB_SSL: 'true' }), { rejectUnauthorized: true });
    assert.deepEqual(buildSslOptions({ DB_SSL: 'true', DB_SSL_REJECT_UNAUTHORIZED: 'false' }), { rejectUnauthorized: false });
  });

  test('inline PEM (with escaped newlines) is accepted as the CA', () => {
    const pem = '-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----';
    assert.equal(buildSslOptions({ DB_SSL: 'true', DB_SSL_CA: pem }).ca, '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----');
  });

  test('env validation: bad flags, CA without DB_SSL, missing CA file, unverified TLS in production', () => {
    assert.ok(validateEnv({ DB_SSL: 'yes' }).errors.length);
    assert.ok(validateEnv({ DB_SSL_CA: '-----BEGIN CERTIFICATE-----\nx\n-----END CERTIFICATE-----' }).errors.some((e) => e.includes('DB_SSL')));
    assert.ok(validateEnv({ DB_SSL: 'true', DB_SSL_CA: '/no/such/ca.pem' }).errors.some((e) => e.includes('DB_SSL_CA')));
    assert.deepEqual(validateEnv({ DB_SSL: 'true' }).errors, []);
    const prod = validateEnv({ NODE_ENV: 'production', DB_SSL: 'true', DB_SSL_REJECT_UNAUTHORIZED: 'false' });
    assert.ok(prod.warnings.some((w) => w.includes('NOT verified')));
  });
});
