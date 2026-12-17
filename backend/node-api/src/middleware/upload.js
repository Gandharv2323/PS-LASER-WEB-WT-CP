// Drawing upload with multer (multipart/form-data). The file is received into memory (capped by
// UPLOAD_MAX_MB, one file per request), validated (extension + MIME + magic bytes) and only THEN handed to
// the storage adapter (src/storage). So a rejected upload never touches disk or the bucket, and the same
// code path serves the local and S3 drivers. The customer's original name is only stored in the DB.
import { createRequire } from 'node:module';
import multer from 'multer';
import { config } from '../config/index.js';
import { HttpError } from '../utils/http-error.js';

// ESM -> CommonJS interop: build a require() function scoped to this module.
const require = createRequire(import.meta.url);
const { ALLOWED_DRAWING_TYPES, MAGIC_BYTES, extensionOf, isAllowedDrawing } = require('../config/file-rules.cjs');

const allowedList = Object.keys(ALLOWED_DRAWING_TYPES).map((ext) => ext.slice(1)).join(', ');

export const drawingUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxBytes, files: 1, fields: 20, fieldSize: 64 * 1024 },
  fileFilter(req, file, cb) {
    if (file.fieldname !== 'drawing') {
      return cb(new HttpError(400, 'Unexpected file field', { [file.fieldname]: 'Only a "drawing" file is accepted' }));
    }
    if (!isAllowedDrawing(file.originalname, file.mimetype)) {
      return cb(new HttpError(400, 'Unsupported drawing type', { drawing: `Allowed types: ${allowedList}` }));
    }
    return cb(null, true);
  },
}).single('drawing');

/** After upload: compare the file's first bytes with the expected signature (pdf/png/jpg). */
export function verifyMagicBytes(req, res, next) {
  if (!req.file) return next();
  const expected = MAGIC_BYTES[extensionOf(req.file.originalname)];
  if (expected && !req.file.buffer.subarray(0, expected.length).equals(expected)) {
    throw new HttpError(400, 'Unsupported drawing type', { drawing: 'File content does not match its extension' });
  }
  return next();
}
