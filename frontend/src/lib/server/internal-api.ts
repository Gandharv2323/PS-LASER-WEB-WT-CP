import "server-only";
import { headers } from "next/headers";
import { resolveRequestId } from "@/lib/request-id";
import { clientIpFromForwardedFor, trustedProxyHops } from "./client-ip";

/**
 * Headers for calls from this server to node-api:
 *  - X-Request-Id: the id src/proxy.ts gave the visitor's request, so one id traces the request through
 *    the website's logs AND node-api's logs.
 *  - X-Internal-Key: shared secret (INTERNAL_API_KEY). node-api ignores X-Client-IP without it, so a random
 *    internet client cannot spoof its address or frame someone else.
 *  - X-Client-IP: the real visitor, derived from X-Forwarded-For using TRUSTED_PROXY_HOPS.
 * Without INTERNAL_API_KEY (local dev) only the request id is sent and node-api uses the socket address.
 */
export async function internalApiHeaders(): Promise<{ headers: Record<string, string>; requestId: string }> {
  const incoming = await headers();
  const requestId = resolveRequestId(incoming.get("x-request-id"));
  const out: Record<string, string> = { "X-Request-Id": requestId };
  const key = (process.env.INTERNAL_API_KEY ?? "").trim();
  if (key) {
    out["X-Internal-Key"] = key;
    const ip = clientIpFromForwardedFor(incoming.get("x-forwarded-for"), trustedProxyHops());
    if (ip) out["X-Client-IP"] = ip;
  }
  return { headers: out, requestId };
}
