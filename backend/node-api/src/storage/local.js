// Local-disk storage adapter (default; development, tests, single-instance deployments).
//
// A "locator" is the opaque string saved in uploads.stored_path. For this driver it is the
// project-relative POSIX path used since the first version, e.g.
//   storage/uploads/20261013-9f2c4e1ab37d5c08e6f1a2b3c4d5e6f7.dxf
// so rows written before the storage adapter existed keep working unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { randomFileName } from '../utils/ids.js';
import { StorageNotFoundError } from './errors.js';

const LOCATOR_RE = /^storage\/uploads\/([A-Za-z0-9._-]+)$/;

export function createLocalStorage({ dir, rootDir }) {
  const root = path.resolve(rootDir);
  const base = path.resolve(dir);

  /** locator -> absolute path; null when it is not a plain file name inside the uploads folder. */
  function resolve(locator) {
    const m = LOCATOR_RE.exec(locator ?? '');
    if (!m || m[1].includes('..')) return null;
    const abs = path.join(base, m[1]);
    return abs.startsWith(base + path.sep) ? abs : null;
  }

  return {
    driver: 'local',
    owns: (locator) => LOCATOR_RE.test(locator ?? ''),

    async put({ buffer, ext }) {
      await fs.promises.mkdir(base, { recursive: true });
      const abs = path.join(base, randomFileName(ext));
      await fs.promises.writeFile(abs, buffer, { flag: 'wx', mode: 0o640 }); // never overwrite
      return path.relative(root, abs).split(path.sep).join('/');
    },

    async open(locator) {
      const abs = resolve(locator);
      if (!abs) throw new StorageNotFoundError(locator);
      try {
        const { size } = await fs.promises.stat(abs);
        return { stream: fs.createReadStream(abs), size };
      } catch (err) {
        if (err.code === 'ENOENT') throw new StorageNotFoundError(locator);
        throw err;
      }
    },

    async remove(locator) {
      const abs = resolve(locator);
      if (abs) await fs.promises.rm(abs, { force: true });
    },
  };
}
