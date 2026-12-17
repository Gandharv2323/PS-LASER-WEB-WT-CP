// The application logger: structured JSON on stdout/stderr, level from LOG_LEVEL.
import { config } from '../config/index.js';
import { createLogger } from './log-core.js';

export { sanitizeUrl } from './log-core.js';
export const logger = createLogger({ level: config.log.level, format: config.log.format, base: { service: 'pslaser-node-api' } });
