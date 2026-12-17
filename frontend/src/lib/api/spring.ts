/**
 * Server-side data access to the Spring Boot API (CONTRACT, base :8081).
 * Each function documents its rendering/caching strategy:
 *  - getMaterials: ISR — cached by Next's fetch cache, revalidated every hour.
 *  - springEstimate: never cached (POST).
 * Import only from Server Components, Server Actions or route handlers.
 */
import { apiFetch, ApiError, withFallback } from "./client";
import { SPRING_API } from "./config";
import { computeEstimate, validateEstimate } from "./estimate";
import { FALLBACK_MATERIALS } from "./fallback";
import { estimateSchema, materialsSchema } from "./schemas";
import type { DataSource, EstimateEnvelope, EstimateInput, Material } from "./types";

export const MATERIALS_REVALIDATE_SECONDS = 3600;

export async function getMaterials(): Promise<{ data: readonly Material[]; source: DataSource }> {
  if (!SPRING_API) return { data: FALLBACK_MATERIALS, source: "offline" }; // Spring not deployed: built-in rate card
  return withFallback(
    () =>
      apiFetch(`${SPRING_API}/api/materials`, materialsSchema, {
        next: { revalidate: MATERIALS_REVALIDATE_SECONDS, tags: ["materials"] },
      }),
    () => FALLBACK_MATERIALS,
  );
}

export type EstimateOutcome =
  | { ok: true; envelope: EstimateEnvelope }
  | { ok: false; status: number; message: string; fieldErrors?: Readonly<Record<string, string>> };

/** BFF logic: ask Spring, fall back to the TS formula when Spring is offline. */
export async function springEstimate(input: EstimateInput, signal?: AbortSignal): Promise<EstimateOutcome> {
  try {
    if (!SPRING_API) throw new ApiError("network", "SPRING_API_URL is not configured"); // use the TypeScript formula
    const estimate = await apiFetch(`${SPRING_API}/api/quotes/estimate`, estimateSchema, {
      method: "POST",
      json: input,
      cache: "no-store",
      signal,
    });
    return { ok: true, envelope: { source: "spring", estimate } };
  } catch (e) {
    if (e instanceof ApiError && e.kind === "http" && e.status >= 400 && e.status < 500 && e.status !== 404) {
      return { ok: false, status: e.status, message: e.body?.message ?? e.message, fieldErrors: e.body?.fieldErrors };
    }
    const v = validateEstimate(input);
    if (!v.ok) return { ok: false, status: 400, message: "Please check the highlighted fields.", fieldErrors: v.fieldErrors };
    return { ok: true, envelope: { source: "offline", estimate: computeEstimate(input) } };
  }
}
