"use client"; // Error boundaries must be Client Components

import { ErrorShell } from "@/components/site/error-shell";

/**
 * Catches errors thrown while rendering any page. Next.js 16: the recovery prop is `retry`
 * (re-fetches and re-renders the segment); the digest matches the server-side log line.
 * Nothing from the original error message is shown to visitors.
 */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <ErrorShell
      code="500"
      title="Something went wrong"
      message="We could not load this page. Please try again, or message us on WhatsApp and we will help."
      reference={error.digest}
      actions={
        <>
          <button type="button" onClick={() => retry()} style={primary}>Try again</button>
          <a href="https://wa.me/917719976990" style={secondary}>WhatsApp us</a>
        </>
      }
    />
  );
}

const primary = { background: "#ef7d00", color: "#141414", padding: "12px 22px", borderRadius: 6, fontWeight: 700, border: 0, cursor: "pointer", font: "inherit" } as const;
const secondary = { border: "1px solid #ef7d00", color: "#ef7d00", padding: "12px 22px", borderRadius: 6, fontWeight: 700, textDecoration: "none" } as const;
