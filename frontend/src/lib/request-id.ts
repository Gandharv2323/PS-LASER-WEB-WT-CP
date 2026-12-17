/** Same format node-api accepts (backend/node-api/src/middleware/request-id.js). */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

/** Keep a well-formed inbound id (e.g. set by a CDN/load balancer), otherwise mint a new one. */
export function resolveRequestId(incoming: string | null | undefined): string {
  return incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
}
