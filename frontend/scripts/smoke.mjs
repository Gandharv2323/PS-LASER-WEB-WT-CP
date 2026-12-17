// Post-deploy smoke test. Read-only: it never creates data (the enquiry check sends an INVALID body on purpose).
//   node scripts/smoke.mjs --web https://pslaser.online --api https://api.pslaser.online
//   node scripts/smoke.mjs --web http://localhost:3000 --api http://localhost:4000
// Either flag may be omitted to check only one side. Env fallbacks: WEB_URL, API_URL. Exit code 1 if any check fails.
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const web = (flag("web") ?? process.env.WEB_URL ?? "").replace(/\/$/, "");
const api = (flag("api") ?? process.env.API_URL ?? "").replace(/\/$/, "");
if (!web && !api) {
  console.error("usage: node scripts/smoke.mjs --web <url> [--api <url>]");
  process.exit(2);
}

const results = [];
async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail: detail ?? "", ms: Date.now() - started });
  } catch (e) {
    results.push({ name, ok: false, detail: e instanceof Error ? e.message : String(e), ms: Date.now() - started });
  }
}
const get = (url, init = {}) => fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), ...init });
const expect = (cond, message) => { if (!cond) throw new Error(message); };

if (web) {
  await check("web  GET /api/health (liveness)", async () => {
    const r = await get(`${web}/api/health`);
    expect(r.status === 200, `HTTP ${r.status}`);
    expect((await r.json()).status === "ok", "body is not {status:ok}");
  });
  await check("web  GET /api/ready (enquiry API reachable)", async () => {
    const r = await get(`${web}/api/ready`);
    const body = await r.json();
    expect(r.status === 200, `HTTP ${r.status}`);
    expect(body.dependencies?.enquiryApi === "up", `enquiryApi is "${body.dependencies?.enquiryApi}" (site works but enquiries fall back to WhatsApp)`);
  });
  await check("web  GET / renders", async () => {
    const r = await get(`${web}/`);
    expect(r.status === 200, `HTTP ${r.status}`);
    expect((await r.text()).includes("PS Laser"), "page does not mention PS Laser");
  });
  await check("web  GET /quote renders", async () => {
    const r = await get(`${web}/quote`);
    expect(r.status === 200, `HTTP ${r.status}`);
  });
  await check("web  unknown page -> custom 404", async () => {
    const r = await get(`${web}/this-page-does-not-exist`);
    expect(r.status === 404, `HTTP ${r.status}`);
    expect((await r.text()).includes("Page not found"), "custom 404 page not shown");
  });
  await check("web  sitemap.xml + robots.txt", async () => {
    for (const p of ["/sitemap.xml", "/robots.txt"]) expect((await get(`${web}${p}`)).status === 200, `${p} is not 200`);
  });
  await check("web  security headers + request id", async () => {
    const h = (await get(`${web}/`)).headers;
    for (const name of ["x-content-type-options", "x-frame-options", "referrer-policy", "x-request-id"]) expect(h.get(name), `missing ${name}`);
    return `x-request-id=${h.get("x-request-id")}`;
  });
  await check("web  POST /api/estimate computes", async () => {
    const r = await get(`${web}/api/estimate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ materialCode: "MS", thicknessMm: 2, lengthMm: 500, widthMm: 300, cutLengthMm: 1600, pierces: 4, bends: 2, powderCoat: true, quantity: 10 }),
    });
    expect(r.status === 200, `HTTP ${r.status}`);
    const body = await r.json();
    expect(body.estimate?.total === 2933.83, `unexpected total ${body.estimate?.total}`);
    return `source=${body.source}`;
  });
}

if (api) {
  await check("api  GET /healthz (liveness)", async () => {
    const r = await get(`${api}/healthz`);
    expect(r.status === 200, `HTTP ${r.status}`);
  });
  await check("api  GET /readyz (MySQL reachable)", async () => {
    const r = await get(`${api}/readyz`);
    const body = await r.json();
    expect(r.status === 200, `HTTP ${r.status}: ${JSON.stringify(body)}`);
  });
  await check("api  GET /api/catalogue (data + cache headers)", async () => {
    const r = await get(`${api}/api/catalogue`);
    expect(r.status === 200, `HTTP ${r.status}`);
    expect((await r.json()).machines?.length > 0, "no machines returned (database seeded?)");
    expect(/max-age=\d+/.test(r.headers.get("cache-control") ?? ""), "no Cache-Control max-age");
  });
  await check("api  POST /api/enquiries rejects an invalid body (nothing is stored)", async () => {
    const r = await get(`${api}/api/enquiries`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(r.status === 400, `HTTP ${r.status} (expected 400 validation error)`);
    expect(r.headers.get("x-request-id"), "no X-Request-Id header");
  });
}

const width = Math.max(...results.map((r) => r.name.length));
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(width)}  ${String(r.ms).padStart(5)} ms  ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} checks FAILED` : `\nAll ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
