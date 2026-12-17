// S3-compatible storage adapter: AWS S3, Cloudflare R2, MinIO, Backblaze B2, Ceph, ...
// The bucket is private. Files are never exposed through bucket URLs: staff downloads stream through
// the API (which checks the staff token first), so there is nothing to leak and no signed URL to expire.
//
// A locator is "s3:<object key>", e.g. s3:uploads/20261013-9f2c....dxf. The prefix lets several
// environments share one bucket.
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadBucketCommand } from '@aws-sdk/client-s3';
import { randomFileName } from '../utils/ids.js';
import { StorageNotFoundError } from './errors.js';

const SCHEME = 's3:';

/** Builds the SDK client from the config block. Exported separately so tests can inspect it. */
export function createS3Client(s3) {
  return new S3Client({
    region: s3.region,
    endpoint: s3.endpoint || undefined, // undefined = real AWS S3
    forcePathStyle: s3.forcePathStyle, // http://host/bucket/key: needed by MinIO and most self-hosted S3
    credentials: { accessKeyId: s3.accessKeyId, secretAccessKey: s3.secretAccessKey },
    // Only send/verify checksums when the API demands it: R2, MinIO and older gateways reject the
    // SDK's newer default of always adding CRC32 trailers.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    maxAttempts: 3,
  });
}

const isNotFound = (err) =>
  err?.name === 'NoSuchKey' || err?.name === 'NotFound' || err?.$metadata?.httpStatusCode === 404;

export function createS3Storage({ client, bucket, keyPrefix = '' }) {
  const prefix = keyPrefix ? `${keyPrefix.replace(/^\/+|\/+$/g, '')}/` : '';
  const keyOf = (locator) => (locator?.startsWith(SCHEME) ? locator.slice(SCHEME.length) : null);

  return {
    driver: 's3',
    owns: (locator) => Boolean(locator?.startsWith(SCHEME)),

    async put({ buffer, ext, contentType }) {
      const key = `${prefix}${randomFileName(ext)}`;
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType || 'application/octet-stream',
        ContentLength: buffer.length,
      }));
      return `${SCHEME}${key}`;
    },

    async open(locator) {
      const key = keyOf(locator);
      if (!key || !key.startsWith(prefix)) throw new StorageNotFoundError(locator); // wrong environment's object
      try {
        const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        return { stream: out.Body, size: out.ContentLength };
      } catch (err) {
        if (isNotFound(err)) throw new StorageNotFoundError(locator);
        throw err;
      }
    },

    async remove(locator) {
      const key = keyOf(locator);
      if (key && key.startsWith(prefix)) await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },

    /** Startup check: can we reach the bucket with these credentials? Resolves true/false, never throws. */
    async check() {
      try {
        await client.send(new HeadBucketCommand({ Bucket: bucket }));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err?.name ?? 'Error', status: err?.$metadata?.httpStatusCode };
      }
    },
  };
}
