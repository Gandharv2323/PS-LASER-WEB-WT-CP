/**
 * Backend base URLs. SERVER-ONLY values: they are read from non-NEXT_PUBLIC_ env vars so the
 * internal addresses never reach the browser bundle (the browser only talks to our own /api routes).
 *
 *  - Development: falls back to the local CONTRACT ports so `npm run dev` works with no setup.
 *  - Production: NO localhost fallback. NODE_API_URL is validated at server start
 *    (src/instrumentation.ts -> src/lib/env.ts), so a missing value stops the deploy loudly
 *    instead of silently degrading every visitor to "WhatsApp only". SPRING_API_URL is optional;
 *    when unset the estimate runs on the built-in TypeScript formula.
 *
 * This file is also imported by browser code (API_TIMEOUT_MS), so it must never throw.
 */
const isProd = process.env.NODE_ENV === "production";

export const SPRING_API: string | undefined = process.env.SPRING_API_URL || (isProd ? undefined : "http://localhost:8081");
export const NODE_API: string = process.env.NODE_API_URL || (isProd ? "" : "http://localhost:4000");

/** Fail fast when a backend is down so pages fall back quickly instead of hanging. */
export const API_TIMEOUT_MS = 3000;
