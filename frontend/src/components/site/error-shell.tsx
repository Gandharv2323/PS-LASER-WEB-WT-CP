import type { ReactNode } from "react";

/** Self-contained (inline-styled) layout for 404/500 pages: it renders outside the route-group
 *  layouts, so it cannot rely on their stylesheets. Works as a Server or Client Component. */
export function ErrorShell({ code, title, message, reference, actions }: {
  code: string;
  title: string;
  message: string;
  reference?: string;
  actions: ReactNode;
}) {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#141414", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
      <div>
        <p style={{ color: "#ef7d00", fontWeight: 700, letterSpacing: 2, margin: 0 }}>{code}</p>
        <h1 style={{ margin: "8px 0 12px", fontSize: 32 }}>{title}</h1>
        <p style={{ color: "#bbb", maxWidth: 440, margin: "0 auto 20px", lineHeight: 1.5 }}>{message}</p>
        {reference ? <p style={{ color: "#888", fontSize: 13, margin: "0 0 16px" }}>Reference: {reference}</p> : null}
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>{actions}</div>
      </div>
    </main>
  );
}
