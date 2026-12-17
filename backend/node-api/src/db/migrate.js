// Minimal, safe SQL migration runner.
//   - files: backend/db/migrations/NNN_description.sql, applied in numeric order
//   - bookkeeping: table schema_migrations(version, applied_at); a file is recorded only AFTER it succeeded
//   - concurrency: MySQL advisory lock, so two instances deploying at once cannot both migrate
//   - failure: stops at the first error (later migrations may depend on it); nothing is recorded for it
// Migrations must be idempotent (see 001) because MySQL DDL cannot be rolled back.
import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { config } from '../config/index.js';

const FILE_PATTERN = /^(\d{3,})_[a-z0-9_]+\.sql$/;
const LOCK_NAME = 'pslaser_schema_migrations';

export async function listMigrationFiles(dir = config.paths.migrations) {
  const names = await fs.readdir(dir);
  return names.filter((n) => FILE_PATTERN.test(n)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
}

async function connect(overrides = {}) {
  return mysql.createConnection({
    ...config.db,
    connectionLimit: undefined,
    multipleStatements: true, // a migration file contains several statements
    charset: 'utf8mb4',
    ...overrides,
  });
}

async function ensureTable(conn) {
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(100) NOT NULL PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  const [rows] = await conn.query('SELECT version FROM schema_migrations');
  return new Set(rows.map((r) => r.version));
}

/** { applied: string[], pending: string[] } without changing anything. */
export async function migrationStatus({ dir = config.paths.migrations, connection } = {}) {
  const conn = await connect(connection);
  try {
    const done = await ensureTable(conn);
    const files = await listMigrationFiles(dir);
    return { applied: files.filter((f) => done.has(f)), pending: files.filter((f) => !done.has(f)) };
  } finally {
    await conn.end();
  }
}

/** Applies every pending migration. Returns { applied: string[], skipped: string[] }. Throws on the first failure. */
export async function applyMigrations({ dir = config.paths.migrations, connection, onApply = () => {} } = {}) {
  const conn = await connect(connection);
  try {
    const [[lock]] = await conn.query('SELECT GET_LOCK(?, 30) AS got', [LOCK_NAME]);
    if (lock.got !== 1) throw new Error('Could not get the migration lock within 30 s (another migration is running?)');
    try {
      const done = await ensureTable(conn);
      const files = await listMigrationFiles(dir);
      const applied = [];
      for (const file of files) {
        if (done.has(file)) continue;
        const sql = await fs.readFile(`${dir}/${file}`, 'utf8');
        onApply(file);
        try {
          await conn.query(sql);
        } catch (err) {
          err.message = `Migration ${file} failed: ${err.message}`;
          throw err;
        }
        await conn.query('INSERT INTO schema_migrations (version) VALUES (?)', [file]);
        applied.push(file);
      }
      return { applied, skipped: files.filter((f) => done.has(f)) };
    } finally {
      await conn.query('SELECT RELEASE_LOCK(?)', [LOCK_NAME]).catch(() => {});
    }
  } finally {
    await conn.end();
  }
}
