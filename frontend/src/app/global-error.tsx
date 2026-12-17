"use client"; // Error boundaries must be Client Components

/**
 * Last resort: errors in the root layout itself. Replaces the whole document, so it must
 * render its own <html>/<body> and carry its own (inline) styles.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#141414", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
        <main>
          <p style={{ color: "#ef7d00", fontWeight: 700, letterSpacing: 2, margin: 0 }}>500</p>
          <h1 style={{ margin: "8px 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#bbb", maxWidth: 420, margin: "0 auto 20px" }}>
            The site hit an unexpected problem. Please try again, or message us on WhatsApp.
          </p>
          {error.digest ? <p style={{ color: "#888", fontSize: 13 }}>Reference: {error.digest}</p> : null}
          <button type="button" onClick={() => retry()} style={{ background: "#ef7d00", color: "#141414", padding: "12px 22px", borderRadius: 6, fontWeight: 700, border: 0, cursor: "pointer", marginRight: 8 }}>
            Try again
          </button>
          <a href="https://wa.me/917719976990" style={{ color: "#ef7d00", fontWeight: 700 }}>WhatsApp us</a>
        </main>
      </body>
    </html>
  );
}
