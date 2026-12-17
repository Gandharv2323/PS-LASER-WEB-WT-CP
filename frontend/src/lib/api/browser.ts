/**
 * Browser-side calls. They go to our own Next.js route handlers (BFF), not straight to
 * Spring: same-origin (no CORS), and the BFF owns fallbacks.
 */
import { apiFetch } from "./client";
import { estimateEnvelopeSchema } from "./schemas";
import type { EstimateEnvelope, EstimateInput } from "./types";

export function postEstimate(input: EstimateInput, signal?: AbortSignal): Promise<EstimateEnvelope> {
  return apiFetch("/api/estimate", estimateEnvelopeSchema, { method: "POST", json: input, signal, timeoutMs: 6000 });
}
