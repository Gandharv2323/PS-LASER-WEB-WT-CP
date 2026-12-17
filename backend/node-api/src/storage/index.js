// Upload storage facade. The rest of the app only sees this small interface:
//
//   storage.put({ buffer, ext, contentType }) -> locator   (string saved in uploads.stored_path)
//   storage.open(locator)                     -> { stream, size }   (throws StorageNotFoundError)
//   storage.remove(locator)                   -> void (idempotent)
//
// STORAGE_DRIVER chooses where NEW files go (local | s3). Existing rows are read by whichever adapter
// owns their locator, so switching a live site from local to s3 keeps old drawings downloadable
// as long as the old uploads folder is still mounted.
import { config, ROOT_DIR } from '../config/index.js';
import { createLocalStorage } from './local.js';
import { createS3Client, createS3Storage } from './s3.js';
import { StorageNotFoundError } from './errors.js';

export { StorageNotFoundError } from './errors.js';

/** Pure factory (testable): driver for new files + all adapters able to read existing locators. */
export function createStorage(cfg, { s3Client, rootDir = ROOT_DIR, uploadsDir = cfg.paths?.uploads } = {}) {
  const local = createLocalStorage({ dir: uploadsDir, rootDir });
  const s3 = cfg.storage.driver === 's3'
    ? createS3Storage({ client: s3Client ?? createS3Client(cfg.storage.s3), bucket: cfg.storage.s3.bucket, keyPrefix: cfg.storage.s3.keyPrefix })
    : null;
  const writer = s3 ?? local;
  const readers = [s3, local].filter(Boolean);
  const forLocator = (locator) => readers.find((a) => a.owns(locator));

  return {
    driver: writer.driver,
    put: (file) => writer.put(file),
    open(locator) {
      const adapter = forLocator(locator);
      if (!adapter) return Promise.reject(new StorageNotFoundError(locator));
      return adapter.open(locator);
    },
    async remove(locator) {
      await forLocator(locator)?.remove(locator);
    },
    check: () => (s3 ? s3.check() : Promise.resolve({ ok: true })),
  };
}

let instance;
/** Process-wide storage built from config (lazy so importing the module never touches disk or network). */
export function getStorage() {
  instance ??= createStorage(config);
  return instance;
}
