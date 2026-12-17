// Minimal in-process S3 look-alike (path-style: /<bucket>/<key>) so the REAL AWS SDK can be exercised
// locally without a cloud account or MinIO. Supports exactly what the storage adapter uses:
// PutObject, GetObject, DeleteObject, HeadBucket. Records every request for assertions.
import http from 'node:http';

export async function startFakeS3({ bucket = 'test-bucket' } = {}) {
  const objects = new Map(); // key -> { body: Buffer, contentType }
  const requests = []; // { method, path, headers }
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const url = new URL(req.url, 'http://x');
      requests.push({ method: req.method, path: url.pathname, headers: req.headers });
      const [, b, ...rest] = url.pathname.split('/');
      const key = decodeURIComponent(rest.join('/'));
      const xml = (status, code) => {
        res.writeHead(status, { 'content-type': 'application/xml' });
        res.end(`<?xml version="1.0"?><Error><Code>${code}</Code><Message>${code}</Message></Error>`);
      };
      if (b !== bucket) return xml(404, 'NoSuchBucket');
      if (!req.headers.authorization?.startsWith('AWS4-HMAC-SHA256 ')) return xml(403, 'AccessDenied');
      if (req.method === 'HEAD' && !key) { res.writeHead(200); return res.end(); }
      if (req.method === 'PUT') {
        objects.set(key, { body: Buffer.concat(chunks), contentType: req.headers['content-type'] });
        res.writeHead(200, { etag: '"fake"' });
        return res.end();
      }
      if (req.method === 'GET') {
        const o = objects.get(key);
        if (!o) return xml(404, 'NoSuchKey');
        res.writeHead(200, { 'content-type': o.contentType ?? 'application/octet-stream', 'content-length': o.body.length });
        return res.end(o.body);
      }
      if (req.method === 'DELETE') {
        objects.delete(key);
        res.writeHead(204);
        return res.end();
      }
      return xml(405, 'MethodNotAllowed');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    bucket,
    endpoint: `http://127.0.0.1:${port}`,
    objects,
    requests,
    close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }),
  };
}
