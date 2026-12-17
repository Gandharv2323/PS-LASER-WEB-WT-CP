import { NextResponse } from "next/server";
import { estimateInputSchema } from "@/lib/api/schemas";
import { springEstimate } from "@/lib/api/spring";
import { safeParse } from "@/lib/api/validate";
import { resolveRequestId } from "@/lib/request-id";
import { clientIpFromForwardedFor, trustedProxyHops } from "@/lib/server/client-ip";
import { logJson } from "@/lib/server/log";
import { FixedWindowLimiter } from "@/lib/server/rate-limit";

const intEnv = (name: string, fallback: number) => {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};
const LIMIT = intEnv("ESTIMATE_RATE_MAX", 60);
const limiter = new FixedWindowLimiter(LIMIT, intEnv("ESTIMATE_RATE_WINDOW_SECONDS", 60) * 1000);

/**
 * BFF proxy: browser -> Next.js -> Spring POST /api/quotes/estimate.
 * Validates the body, forwards it, and falls back to the TypeScript formula when Spring
 * is offline (response `source: "offline"`), so the UI always gets the same typed shape.
 *
 * Rate limited per visitor IP (real IP from X-Forwarded-For via TRUSTED_PROXY_HOPS, never client-written
 * entries). When the IP cannot be determined, visitors share one bucket with a 10x ceiling so the endpoint
 * is still bounded without punishing everyone for one noisy client.
 */
export async function POST(request: Request) {
  const ip = clientIpFromForwardedFor(request.headers.get("x-forwarded-for"), trustedProxyHops());
  const verdict = limiter.check(ip ?? "unknown", ip ? undefined : LIMIT * 10);
  if (!verdict.allowed) {
    logJson("warn", "estimate_rate_limited", { requestId: resolveRequestId(request.headers.get("x-request-id")), ip: ip ?? "unknown" });
    return NextResponse.json(
      { status: 429, error: "Too Many Requests", message: "Too many estimate requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ status: 400, error: "Bad Request", message: "Body must be JSON" }, { status: 400 });
  }
  const parsed = safeParse(estimateInputSchema, body);
  if (!parsed.ok) {
    return NextResponse.json({ status: 400, error: "Bad Request", message: parsed.error.message }, { status: 400 });
  }
  const outcome = await springEstimate(parsed.value, request.signal);
  if (!outcome.ok) {
    return NextResponse.json(
      { status: outcome.status, error: "Bad Request", message: outcome.message, fieldErrors: outcome.fieldErrors },
      { status: outcome.status },
    );
  }
  return NextResponse.json(outcome.envelope, { headers: { "Cache-Control": "no-store" } });
}
