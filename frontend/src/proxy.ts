import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestId } from "@/lib/request-id";

/**
 * Gives every request ONE id that follows it everywhere:
 *   request header  x-request-id -> server components, route handlers, server actions (-> node-api)
 *   response header X-Request-Id -> the browser/CDN, so a user report ("Reference: ...") finds the logs.
 * (Next.js 16 "proxy" = the former middleware.) Static assets are excluded below.
 */
export function proxy(request: NextRequest) {
  const id = resolveRequestId(request.headers.get("x-request-id"));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", id);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("X-Request-Id", id);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|sites/|favicon.ico).*)"],
};
