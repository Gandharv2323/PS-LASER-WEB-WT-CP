import type { Metadata, Viewport } from "next";
import { getSiteUrl } from "@/lib/site";

/**
 * Minimal root layout. Styling lives in the route-group layouts:
 *  - src/app/(classic)/layout.tsx → main classic multi-page site at "/" (Bootstrap 4 + kakadelaser.css)
 *  - src/app/(site)/layout.tsx    → modern redesign at /modern (site.css, fonts, header/footer)
 *  - src/app/(legacy)/layout.tsx  → /advanced (Bootstrap-era CSS)
 */
export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "PS Laser | CNC Laser Cutting & Sheet Metal Fabrication in Bhor, Pune",
    template: "%s | PS Laser",
  },
  description:
    "PS Laser offers precision CNC fiber laser cutting, sheet metal fabrication, CNC bending, laser welding and powder coating at Velu, Bhor, Pune. Send your drawing for a quote.",
  applicationName: "PS Laser",
  icons: { icon: "/sites/pslaser/logo/favicon.png" },
};

export const viewport: Viewport = {
  themeColor: "#141414",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
