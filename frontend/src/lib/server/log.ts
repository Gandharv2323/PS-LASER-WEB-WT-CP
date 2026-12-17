/**
 * Structured server logs, same shape as node-api: one JSON object per line,
 * warn/error on stderr, info/debug on stdout. Never pass personal data (names, phones, messages).
 */
type Level = "debug" | "info" | "warn" | "error";

export function logJson(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, service: "pslaser-web", ...fields });
  (level === "warn" || level === "error" ? console.error : console.log)(line);
}
