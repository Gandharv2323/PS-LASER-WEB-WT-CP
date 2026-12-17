import { NODE_API } from "@/lib/api/config";
import { resolveRequestId } from "@/lib/request-id";
import { logJson } from "@/lib/server/log";

/**
 * READINESS probe: "can this instance serve visitors?" Reports whether the enquiry API
 * (node-api -> MySQL) is reachable, by calling its own /readyz with a short timeout.
 *
 * The public pages are static and the quote form degrades to WhatsApp, so an unreachable
 * backend means DEGRADED (HTTP 200, enquiryApi: "down"), not "take this web server out of
 * rotation". Alert on `enquiryApi: "down"`. A missing NODE_API_URL cannot reach this point in
 * production: instrumentation.ts refuses to start the server.
 */
export async function GET(request: Request) {
  const requestId = resolveRequestId(request.headers.get("x-request-id"));
  let enquiryApi: "up" | "down" | "unconfigured" = "unconfigured";
  if (NODE_API) {
    try {
      const res = await fetch(`${NODE_API}/readyz`, {
        cache: "no-store",
        signal: AbortSignal.timeout(2000),
        headers: { "X-Request-Id": requestId },
      });
      enquiryApi = res.ok ? "up" : "down";
    } catch {
      enquiryApi = "down";
    }
    if (enquiryApi === "down") logJson("warn", "readiness_enquiry_api_down", { requestId });
  }
  return Response.json(
    { status: enquiryApi === "up" ? "ready" : "degraded", dependencies: { enquiryApi } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
