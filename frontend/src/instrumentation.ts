/**
 * Runs once when a server instance starts, before it accepts requests (Next.js instrumentation).
 * A misconfigured production deploy (missing NODE_API_URL, INTERNAL_API_KEY, ...) must STOP
 * here. Next.js alone would keep the process alive answering 500 to everything, so we log the
 * problems and exit non-zero: the platform sees a crashed deploy, not a half-alive one.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertServerEnv } = await import("./lib/env");
    try {
      assertServerEnv();
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }
}
