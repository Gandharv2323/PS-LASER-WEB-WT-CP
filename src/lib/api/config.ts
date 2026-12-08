/** API base URLs (CONTRACT ports). Override with env vars when deploying. */
export const SPRING_API = process.env.SPRING_API_URL ?? process.env.NEXT_PUBLIC_SPRING_API_URL ?? "http://localhost:8081";
export const NODE_API = process.env.NODE_API_URL ?? process.env.NEXT_PUBLIC_NODE_API_URL ?? "http://localhost:4000";

/** Fail fast when a backend is down so pages fall back quickly instead of hanging. */
export const API_TIMEOUT_MS = 3000;
