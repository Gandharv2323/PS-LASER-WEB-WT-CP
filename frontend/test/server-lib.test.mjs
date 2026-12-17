// Unit tests for the pure server helpers (no Next.js runtime needed).
// Run: npm test   (Node 24 strips the TypeScript types natively)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateServerEnv } from "../src/lib/env.ts";
import { clientIpFromForwardedFor, trustedProxyHops } from "../src/lib/server/client-ip.ts";
import { getSiteUrl } from "../src/lib/site.ts";
import { resolveRequestId } from "../src/lib/request-id.ts";
import { FixedWindowLimiter } from "../src/lib/server/rate-limit.ts";

const goodProd = {
  NODE_ENV: "production",
  NODE_API_URL: "http://node-api:4000",
  INTERNAL_API_KEY: "k".repeat(40),
  TRUSTED_PROXY_HOPS: "1",
  SITE_URL: "https://pslaser.online",
};

test("env: development with nothing set is valid", () => {
  assert.deepEqual(validateServerEnv({}).errors, []);
});

test("env: complete production config is valid (SPRING_API_URL optional)", () => {
  assert.deepEqual(validateServerEnv(goodProd).errors, []);
});

test("env: production with nothing set reports every missing value", () => {
  const { errors } = validateServerEnv({ NODE_ENV: "production" });
  for (const name of ["NODE_API_URL", "INTERNAL_API_KEY", "TRUSTED_PROXY_HOPS", "SITE_URL"]) {
    assert.ok(errors.some((e) => e.startsWith(name)), `expected an error for ${name}`);
  }
});

test("env: production rejects localhost, short key, bad hop count, URL with a path", () => {
  assert.ok(validateServerEnv({ ...goodProd, NODE_API_URL: "http://localhost:4000" }).errors.some((e) => e.includes("localhost")));
  assert.ok(validateServerEnv({ ...goodProd, INTERNAL_API_KEY: "short" }).errors.length);
  assert.ok(validateServerEnv({ ...goodProd, TRUSTED_PROXY_HOPS: "one" }).errors.length);
  assert.ok(validateServerEnv({ ...goodProd, NODE_API_URL: "http://node-api:4000/api" }).errors.length);
  assert.ok(validateServerEnv({ ...goodProd, SPRING_API_URL: "not a url" }).errors.length);
});

test("client IP: only entries added by OUR proxies are believed", () => {
  // one proxy: it appended the visitor's address as the last entry; "6.6.6.6" was forged by the visitor
  assert.equal(clientIpFromForwardedFor("6.6.6.6, 203.0.113.9", 1), "203.0.113.9");
  // CDN + load balancer: visitor is two from the right
  assert.equal(clientIpFromForwardedFor("203.0.113.9, 172.70.0.1", 2), "203.0.113.9");
  assert.equal(clientIpFromForwardedFor("2001:db8::7", 1), "2001:db8::7");
  assert.equal(clientIpFromForwardedFor("203.0.113.9:4711", 1), "203.0.113.9");
  assert.equal(clientIpFromForwardedFor("[2001:db8::7]:4711", 1), "2001:db8::7");
});

test("client IP: no trusted proxy, missing/short/garbage header -> undefined (never guess)", () => {
  assert.equal(clientIpFromForwardedFor("203.0.113.9", 0), undefined);
  assert.equal(clientIpFromForwardedFor(null, 1), undefined);
  assert.equal(clientIpFromForwardedFor("", 1), undefined);
  assert.equal(clientIpFromForwardedFor("203.0.113.9", 2), undefined); // chain shorter than expected
  assert.equal(clientIpFromForwardedFor("not-an-ip", 1), undefined);
});

test("hops: parsed defensively", () => {
  assert.equal(trustedProxyHops({}), 0);
  assert.equal(trustedProxyHops({ TRUSTED_PROXY_HOPS: "2" }), 2);
  assert.equal(trustedProxyHops({ TRUSTED_PROXY_HOPS: "-1" }), 0);
  assert.equal(trustedProxyHops({ TRUSTED_PROXY_HOPS: "x" }), 0);
});

test("env: SITE_URL must be a bare origin; http/localhost in production is only a warning (local prod-like runs)", () => {
  assert.ok(validateServerEnv({ ...goodProd, SITE_URL: "pslaser.online" }).errors.length);
  assert.ok(validateServerEnv({ ...goodProd, SITE_URL: "https://pslaser.online/" }).errors.length);
  assert.ok(validateServerEnv({ ...goodProd, SITE_URL: "https://pslaser.online/blog" }).errors.length);
  const local = validateServerEnv({ ...goodProd, SITE_URL: "http://localhost:3000" });
  assert.deepEqual(local.errors, []);
  assert.equal(local.warnings.length, 1);
  assert.deepEqual(validateServerEnv({ ...goodProd }).warnings, []);
});

test("env: estimate rate-limit settings must be positive whole numbers", () => {
  assert.ok(validateServerEnv({ ESTIMATE_RATE_MAX: "0" }).errors.length);
  assert.ok(validateServerEnv({ ESTIMATE_RATE_WINDOW_SECONDS: "ten" }).errors.length);
  assert.deepEqual(validateServerEnv({ ESTIMATE_RATE_MAX: "30", ESTIMATE_RATE_WINDOW_SECONDS: "60" }).errors, []);
});

test("site url: normalised origin from SITE_URL, localhost fallback only when unset", () => {
  assert.equal(getSiteUrl({ SITE_URL: "https://staging.pslaser.online" }), "https://staging.pslaser.online");
  assert.equal(getSiteUrl({ SITE_URL: "https://pslaser.online/some/path/" }), "https://pslaser.online");
  assert.equal(getSiteUrl({}), "http://localhost:3001");
  assert.equal(getSiteUrl({ SITE_URL: "not a url" }), "http://localhost:3001");
});

test("request id: well-formed inbound ids are kept, anything else is replaced with a UUID", () => {
  assert.equal(resolveRequestId("abc12345-def"), "abc12345-def");
  for (const bad of [undefined, null, "", "short", "has spaces in it here", 'quote"inside-it', "x".repeat(65)]) {
    assert.match(resolveRequestId(bad), /^[0-9a-f-]{36}$/);
  }
});

test("rate limiter: allows `limit` hits per window, then blocks with Retry-After; window resets", () => {
  let now = 1_000_000;
  const limiter = new FixedWindowLimiter(3, 60_000, () => now);
  assert.deepEqual([1, 2, 3].map(() => limiter.check("a").allowed), [true, true, true]);
  const blocked = limiter.check("a");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 60);
  assert.equal(limiter.check("b").allowed, true); // separate visitors do not share a budget
  now += 30_000;
  assert.equal(limiter.check("a").retryAfterSeconds, 30);
  now += 30_001;
  assert.equal(limiter.check("a").allowed, true); // new window
});

test("rate limiter: shared fallback bucket can have a higher ceiling; memory stays bounded", () => {
  const limiter = new FixedWindowLimiter(2, 60_000, () => 0, 100);
  assert.equal([1, 2, 3, 4, 5].every(() => limiter.check("unknown", 20).allowed), true);
  for (let i = 0; i < 1000; i++) limiter.check(`ip-${i}`);
  assert.ok(limiter.hits.size <= 100); // pruned instead of growing without bound
});
