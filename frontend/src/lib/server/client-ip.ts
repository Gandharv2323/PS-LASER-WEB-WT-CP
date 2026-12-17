import net from "node:net";

/** Number of proxies/CDNs between the internet and this server (env TRUSTED_PROXY_HOPS, default 0). */
export function trustedProxyHops(env: Record<string, string | undefined> = process.env): number {
  const n = Number.parseInt(env.TRUSTED_PROXY_HOPS ?? "0", 10);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

function normalise(candidate: string): string | undefined {
  const c = candidate.trim();
  if (net.isIP(c)) return c;
  const v4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(c); // "203.0.113.5:4711"
  if (v4WithPort && net.isIP(v4WithPort[1])) return v4WithPort[1];
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(c); // "[2001:db8::1]:4711"
  if (bracketed && net.isIP(bracketed[1])) return bracketed[1];
  return undefined;
}

/**
 * The visitor's IP, taken from X-Forwarded-For WITHOUT trusting what the visitor wrote.
 *
 * Every proxy appends the address it received the connection from, so only the entries added by
 * our own proxies (the LAST `hops` ones) can be believed; anything further left may be forged by
 * the client. With `hops` proxies in front, the visitor is the entry `hops` positions from the
 * right. Returns undefined (=> node-api falls back to this server's address) when hops is 0, the
 * header is missing/too short, or the entry is not a valid IP.
 */
export function clientIpFromForwardedFor(forwardedFor: string | null | undefined, hops: number): string | undefined {
  if (!forwardedFor || hops <= 0) return undefined;
  const entries = forwardedFor.split(",").map((s) => s.trim()).filter(Boolean);
  const index = entries.length - hops;
  if (index < 0) return undefined;
  return normalise(entries[index]);
}
