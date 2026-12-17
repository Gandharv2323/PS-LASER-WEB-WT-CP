import "server-only";
import { headers } from "next/headers";
import { resolveRequestId } from "@/lib/request-id";

/** The id src/proxy.ts attached to this request (falls back to a fresh one if the proxy did not run). */
export async function currentRequestId(): Promise<string> {
  return resolveRequestId((await headers()).get("x-request-id"));
}
