/**
 * Runtime schemas for every API response we consume. Each is typed as Schema<DTO>, so
 * the compiler checks that the schema really produces the DTO from ./types.
 */
import {
  BREAKDOWN_KEYS,
  MATERIAL_CODES,
  type ApiErrorBody,
  type Breakdown,
  type EnquiryCreated,
  type EstimateEnvelope,
  type EstimateResult,
  type Material,
} from "./types";
import {
  boolean,
  isObject,
  list,
  literal,
  nullable,
  number,
  object,
  string,
  withDefault,
  type Schema,
} from "./validate";

export const materialCode = literal(MATERIAL_CODES);

export const materialSchema: Schema<Material> = object({
  code: [materialCode, "materialCode", "material_code"],
  name: [string],
  maxThicknessMm: [number, "max_thickness_mm", "maxThickness"],
  densityGCm3: [number, "density_g_cm3", "density", "densityGcm3"],
});
export const materialsSchema: Schema<Material[]> = list(materialSchema);

const breakdownSchema: Schema<Breakdown> = (v, path = "breakdown") => {
  const o = isObject(v) ? v : {};
  const out = {} as Record<(typeof BREAKDOWN_KEYS)[number], number>;
  for (const k of BREAKDOWN_KEYS) out[k] = withDefault(number, 0)(o[k], `${path}.${k}`);
  return out;
};

export const estimateSchema: Schema<EstimateResult> = object({
  materialCode: [materialCode, "material_code"],
  thicknessMm: [number, "thickness_mm"],
  quantity: [number],
  breakdown: [breakdownSchema],
  perPart: [number, "per_part"],
  subtotal: [number],
  gst: [number],
  total: [number],
  currency: [literal(["INR"] as const)],
  isSample: [withDefault(boolean, true), "is_sample", "sample"],
});

export const estimateEnvelopeSchema: Schema<EstimateEnvelope> = object({
  source: [literal(["spring", "offline"] as const)],
  estimate: [estimateSchema],
});

export const enquiryCreatedSchema: Schema<EnquiryCreated> = object({
  id: [number],
  whatsappUrl: [string, "whatsapp_url"],
});

export const apiErrorSchema: Schema<ApiErrorBody> = object({
  status: [withDefault(number, 0)],
  error: [withDefault(string, "Error")],
  message: [withDefault(string, "Request failed")],
  fieldErrors: [
    (v: unknown) => {
      if (!isObject(v)) return undefined;
      const out: Record<string, string> = {};
      for (const [k, msg] of Object.entries(v)) out[k] = String(msg);
      return out;
    },
    "field_errors",
    "errors",
  ],
});

/** Request body validation for our BFF (/api/estimate). */
export const estimateInputSchema: Schema<import("./types").EstimateInput> = object({
  materialCode: [materialCode],
  thicknessMm: [number],
  lengthMm: [number],
  widthMm: [number],
  cutLengthMm: [number],
  pierces: [number],
  bends: [withDefault(number, 0)],
  powderCoat: [withDefault(boolean, false)],
  quantity: [number],
});
