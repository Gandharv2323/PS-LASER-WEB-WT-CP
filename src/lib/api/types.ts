/**
 * Shared, strict DTO types for the PS Laser APIs (services/CONTRACT.md).
 * Unit V — TypeScript integration: literal unions, discriminated unions, generics and
 * utility types (Pick / Omit / Partial / Readonly / Record / ReturnType-style inference).
 */

/* ----------------------------------------------------------------------------------------
 * Literal unions (single source of truth: `as const` tuples -> union types)
 * -------------------------------------------------------------------------------------- */

export const MATERIAL_CODES = ["MS", "SS", "AL", "BR", "CU"] as const;
export type MaterialCode = (typeof MATERIAL_CODES)[number];

/** Where a value came from: the live API or the typed offline fallback. */
export type DataSource = "spring" | "offline";

/* ----------------------------------------------------------------------------------------
 * Catalogue
 * -------------------------------------------------------------------------------------- */

export interface Material {
  readonly code: MaterialCode;
  readonly name: string;
  readonly maxThicknessMm: number;
  readonly densityGCm3: number;
}

/** One `rates` row (SAMPLE prices). Only used by the offline TS estimator. */
export interface RateRow {
  readonly materialCode: MaterialCode;
  readonly thicknessFromMm: number;
  readonly thicknessToMm: number;
  readonly cutRatePerM: number;
  readonly pierceRate: number;
  readonly materialRatePerKg: number;
}

export interface RateSettings {
  readonly bendRateInr: number;
  readonly powderCoatRatePerSqm: number;
  readonly gstPercent: number;
  readonly ratesAreSample: boolean;
}

/* ----------------------------------------------------------------------------------------
 * Estimate (CONTRACT "Price estimate formula")
 * -------------------------------------------------------------------------------------- */

export interface EstimateInput {
  materialCode: MaterialCode;
  thicknessMm: number;
  lengthMm: number;
  widthMm: number;
  cutLengthMm: number;
  pierces: number;
  bends: number;
  powderCoat: boolean;
  quantity: number;
}

/** Keys of the cost breakdown, derived from a const tuple so UI tables stay in sync. */
export const BREAKDOWN_KEYS = ["material", "cutting", "piercing", "bending", "coating"] as const;
export type BreakdownKey = (typeof BREAKDOWN_KEYS)[number];
export type Breakdown = Readonly<Record<BreakdownKey, number>>;

export interface EstimateResult {
  readonly materialCode: MaterialCode;
  readonly thicknessMm: number;
  readonly quantity: number;
  readonly breakdown: Breakdown;
  readonly perPart: number;
  readonly subtotal: number;
  readonly gst: number;
  readonly total: number;
  readonly currency: "INR";
  readonly isSample: boolean;
}

/** What our BFF route handler (/api/estimate) returns to the browser. */
export interface EstimateEnvelope {
  readonly source: DataSource;
  readonly estimate: EstimateResult;
}

/** Numeric fields of the estimate input (utility type: filter keys by value type). */
export type NumericKeys<T> = { [K in keyof T]-?: T[K] extends number ? K : never }[keyof T];
export type EstimateNumberField = NumericKeys<EstimateInput>;

/** Field-level validation messages, same shape Spring returns in `fieldErrors`. */
export type FieldErrors<T> = Partial<Record<keyof T & string, string>>;

/* ----------------------------------------------------------------------------------------
 * Enquiries (Node API :4000)
 * -------------------------------------------------------------------------------------- */

export interface EnquiryInput {
  name: string;
  phone: string;
  email?: string;
  serviceSlug?: string;
  machineSlug?: string;
  message: string;
  source?: string;
}

export interface EnquiryCreated {
  readonly id: number;
  readonly whatsappUrl: string;
}

/* ----------------------------------------------------------------------------------------
 * Errors + request state
 * -------------------------------------------------------------------------------------- */

/** Spring error body (CONTRACT "Errors"). */
export interface ApiErrorBody {
  readonly status: number;
  readonly error: string;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

/**
 * Discriminated union for any async request. `status` is the discriminant, so
 * `if (s.status === "success") s.data` narrows without casts.
 */
export type RequestState<T, E = string> =
  | { readonly status: "idle" }
  | { readonly status: "loading"; readonly previous?: T }
  | { readonly status: "success"; readonly data: T; readonly source?: DataSource }
  | { readonly status: "error"; readonly error: E; readonly fieldErrors?: Readonly<Record<string, string>> };

/** Extract the data type out of a RequestState (conditional type + infer). */
export type DataOf<S> = S extends { status: "success"; data: infer D } ? D : never;
