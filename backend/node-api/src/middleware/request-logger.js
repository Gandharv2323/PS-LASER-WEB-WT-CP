// Access logger: measures each request with process.hrtime.bigint() and, when the response
// 'finish' event fires, emits ONE structured line (level by status: 5xx error, 4xx warn, else info).
// The URL is sanitized (sensitive query values redacted). With LOG_TO_FILE=true the same record is
// also appended to storage/logs/requests.log (stream-based file logging, read via GET /api/logs/requests).
import { logRequest } from '../utils/file-logger.js';
import { logger, sanitizeUrl } from '../utils/logger.js';
import { clientIp } from '../utils/client-ip.js';

export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const record = {
      requestId: req.id,
      method: req.method,
      url: sanitizeUrl(req.originalUrl),
      status: res.statusCode,
      ms: Math.round(ms * 10) / 10,
      ip: clientIp(req),
      user: req.user?.sub ?? null,
    };
    logRequest(record);
    const level = record.status >= 500 ? 'error' : record.status >= 400 ? 'warn' : 'info';
    logger[level]('request', record);
  });
  next();
}
