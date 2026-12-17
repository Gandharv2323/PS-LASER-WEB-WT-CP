/**
 * Fail-fast validation of the server environment. Called once at server start from
 * src/instrumentation.ts. Pure (takes `env`), so it can be tested without booting Next.
 *
 * Development: only malformed values are errors (defaults in lib/api/config.ts apply).
 * Production: every value that would otherwise silently degrade the site or weaken security
 * must be set explicitly, otherwise the server refuses to start.
 */
export interface EnvReport {
  readonly errors: string[];
  readonly warnings: string[];
}

const MIN_SECRET_LENGTH = 32;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1", "0.0.0.0"]);

function urlProblem(name: string, value: string, production: boolean): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return `${name} is not a valid absolute URL (got "${value}").`;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return `${name} must start with http:// or https://.`;
  if (url.pathname !== "/" || url.search || url.hash) return `${name} must be a bare base URL without a path (e.g. http://node-api:4000).`;
  if (production && LOCAL_HOSTS.has(url.hostname)) return `${name} points at localhost, which is not reachable from a deployed server.`;
  return null;
}

export function validateServerEnv(env: Record<string, string | undefined> = process.env): EnvReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const production = env.NODE_ENV === "production";
  const get = (name: string) => (env[name] ?? "").trim();

  // --- Public site URL (canonical links, sitemap, robots). Baked into static pages at BUILD time. ---
  if (get("SITE_URL")) {
    const url = (() => { try { return new URL(get("SITE_URL")); } catch { return null; } })();
    if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
      errors.push(`SITE_URL is not a valid http(s) URL (got "${get("SITE_URL")}").`);
    } else if (get("SITE_URL") !== url.origin) {
      errors.push(`SITE_URL must be a bare origin without path or trailing slash (use ${url.origin}).`);
    } else if (production && (url.protocol === "http:" || LOCAL_HOSTS.has(url.hostname))) {
      warnings.push(`SITE_URL (${url.origin}) is http or localhost: canonical URLs and the sitemap will point there. Fine for local prod-like testing, wrong for a public deploy.`);
    }
  } else if (production) {
    errors.push("SITE_URL is required in production (e.g. https://pslaser.online). It must also be set when `next build` runs, because static pages bake it in.");
  }

  // --- Estimate endpoint rate limit (optional) ---
  for (const name of ["ESTIMATE_RATE_MAX", "ESTIMATE_RATE_WINDOW_SECONDS"]) {
    if (get(name) && !/^[1-9]\d{0,5}$/.test(get(name))) errors.push(`${name} must be a positive whole number (got "${get(name)}").`);
  }

  // --- Node API (enquiries) ---
  if (get("NODE_API_URL")) {
    const problem = urlProblem("NODE_API_URL", get("NODE_API_URL"), production);
    if (problem) errors.push(problem);
  } else if (production) {
    errors.push("NODE_API_URL is required in production (base URL of node-api, e.g. http://node-api:4000). Without it every enquiry would silently fall back to WhatsApp-only.");
  }

  // --- Spring API: optional; unset => built-in TypeScript estimate formula ---
  if (get("SPRING_API_URL")) {
    const problem = urlProblem("SPRING_API_URL", get("SPRING_API_URL"), production);
    if (problem) errors.push(problem);
  }

  // --- Secret shared with node-api: lets us forward the visitor's IP safely ---
  if (get("INTERNAL_API_KEY") && get("INTERNAL_API_KEY").length < MIN_SECRET_LENGTH) {
    errors.push(`INTERNAL_API_KEY must be at least ${MIN_SECRET_LENGTH} characters (use the same value as node-api).`);
  }
  if (production && !get("INTERNAL_API_KEY")) {
    errors.push("INTERNAL_API_KEY is required in production (same value as node-api). Without it node-api cannot tell visitors apart and rate-limits the whole site as one client.");
  }

  // --- Reverse proxy depth: how many proxies sit in front of THIS server ---
  const hops = get("TRUSTED_PROXY_HOPS");
  if (hops && !/^\d+$/.test(hops)) {
    errors.push(`TRUSTED_PROXY_HOPS must be a whole number (got "${hops}"). Use 0 if visitors connect directly to this server.`);
  } else if (production && !hops) {
    errors.push("TRUSTED_PROXY_HOPS is required in production: the number of proxies/CDNs in front of this server (0 = none). It decides which X-Forwarded-For entry is the real visitor, so it must never be guessed.");
  }

  return { errors, warnings };
}

/** Throws one error listing every problem in production; only warns in development. */
export function assertServerEnv(env: Record<string, string | undefined> = process.env): void {
  const { errors, warnings } = validateServerEnv(env);
  for (const w of warnings) console.warn(`[env] warning: ${w}`);
  if (errors.length === 0) return;
  const message = `Invalid environment (${errors.length} problem${errors.length > 1 ? "s" : ""}):\n${errors.map((e) => `  - ${e}`).join("\n")}\nSee frontend/.env.example.`;
  if (env.NODE_ENV === "production") throw new Error(message);
  console.warn(`[env] ${message}`);
}
