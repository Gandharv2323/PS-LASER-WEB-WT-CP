import "bootstrap/dist/css/bootstrap.min.css";
import "boxicons/css/boxicons.min.css";
import "aos/dist/aos.css";
import "owl.carousel/dist/assets/owl.carousel.min.css";
import "./kakadelaser.css";
import "./mobile-app.css";

import type { Metadata } from "next";
import { AosInit } from "@/components/sites/kakadelaser/aos-init";
import { SiteFooter } from "@/components/sites/kakadelaser/site-footer";
import { company, contacts, MAP_LAT, MAP_LNG } from "@/lib/pslaser/data";
import { getSiteUrl } from "@/lib/site";
import { MobileTabBar } from "@/components/sites/kakadelaser/mobile-app";
import { FloatingButtons, SiteHeader } from "@/components/sites/kakadelaser/site-header";

export const metadata: Metadata = {
  openGraph: { siteName: "PS Laser", type: "website", locale: "en_IN" },
};

const BASE = getSiteUrl();

/** schema.org LocalBusiness, built only from facts already shown on the site. */
const localBusiness = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": `${BASE}/#business`,
  name: company.brand,
  legalName: company.legalName,
  url: BASE,
  image: `${BASE}${company.factoryPhoto}`,
  logo: `${BASE}${company.logo}`,
  description:
    "CNC fiber laser cutting, sheet metal fabrication, CNC bending, laser welding and powder coating at Velu, Bhor, Pune.",
  telephone: contacts[0].tel,
  email: company.email,
  hasMap: company.mapUrl,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Gat No. 753, At Post Velu",
    addressLocality: "Velu, Tal. Bhor",
    addressRegion: "Maharashtra",
    postalCode: "412205",
    addressCountry: "IN",
  },
  geo: { "@type": "GeoCoordinates", latitude: MAP_LAT, longitude: MAP_LNG },
  areaServed: ["Bhor", "Velu", "Khed Shivapur", "Pune"],
};

/**
 * Classic PS Laser site (Bootstrap 4 + kakadelaser.css, orange). Supplies header, footer,
 * floating WhatsApp, back-to-top and AOS for every page in this group. Pages render only
 * their main content (starting with <PageBanner/>). Everything sits inside .ps-home so the
 * orange scoped rules apply. Contract: docs/research/pslaser/classic-pages.md
 */
export default function ClassicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="ps-home">
      {/* React 19 hoists this stylesheet into <head>. kakadelaser.css expects "Roboto" by name. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Roboto:wght@100;300;400;500;700;900&display=swap"
        precedence="default"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness).replace(/</g, "\\u003c") }}
      />
      <AosInit />
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      <FloatingButtons />
      <MobileTabBar />
    </div>
  );
}
