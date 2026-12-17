import Link from "next/link";
import { ErrorShell } from "@/components/site/error-shell";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <ErrorShell
      code="404"
      title="Page not found"
      message="The page you are looking for does not exist or has moved."
      actions={
        <>
          <Link href="/" style={primary}>Back to home</Link>
          <Link href="/quote" style={secondary}>Get an estimate</Link>
        </>
      }
    />
  );
}

const primary = { background: "#ef7d00", color: "#141414", padding: "12px 22px", borderRadius: 6, fontWeight: 700, textDecoration: "none" } as const;
const secondary = { border: "1px solid #ef7d00", color: "#ef7d00", padding: "12px 22px", borderRadius: 6, fontWeight: 700, textDecoration: "none" } as const;
