/**
 * LIVENESS probe: "is this Node process up and able to answer?"
 * Touches no dependency (not node-api, not MySQL), so a backend outage never makes the platform
 * restart a healthy web server. Deliberately reveals nothing (no versions, env, hostnames).
 */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
