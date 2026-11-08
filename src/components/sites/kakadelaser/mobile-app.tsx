"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GENERAL_QUOTE_MESSAGE, contacts, machines, services, whatsapp } from "@/lib/pslaser/data";
import { routes } from "@/lib/site/nav";

/**
 * App-style mobile layer (phones only; hidden from 768 px up by mobile-app.css):
 *  - MobileQuickTiles: round shortcut row + square image tiles, like a shopping-app home.
 *  - MobileTabBar: fixed bottom navigation.
 * Desktop pages are unchanged.
 */

const SHORTCUTS = [
  { label: "Get Quote", icon: "bxl-whatsapp", href: whatsapp(GENERAL_QUOTE_MESSAGE), external: true },
  { label: "Estimate", icon: "bx-calculator", href: "/quote", external: false },
  { label: "Track", icon: "bx-package", href: "/track", external: false },
  { label: "Call", icon: "bxs-phone", href: `tel:${contacts[0].tel}`, external: true },
] as const;

const TILES = [
  { label: "Services", href: routes.engineering, image: services[0].image },
  { label: "Machines", href: "/#machines", image: machines[0].image },
  { label: "Gallery", href: routes.gallery, image: "/sites/pslaser/gallery/laser-cutting-bg.jpg" },
  { label: "Patterns", href: routes.patternDesign, image: "/sites/pslaser/products/laser-cut-jali-pattern.jpg" },
  { label: "Blog & Guides", href: routes.blogs, image: "/sites/pslaser/gallery/fabrication-welding-bg.jpg" },
  { label: "Contact Us", href: routes.contact, image: "/sites/pslaser/gallery/powder-coating-bg.jpg" },
] as const;

export function MobileQuickTiles() {
  return (
    <section className="ps-m-only ps-m-quick" aria-label="Quick actions">
      <div className="ps-m-shortcuts">
        {SHORTCUTS.map((s) => {
          const body = (
            <>
              <span className="ps-m-circle">
                <i className={`bx ${s.icon}`} aria-hidden="true" />
              </span>
              <span className="ps-m-label">{s.label}</span>
            </>
          );
          return s.external ? (
            <a key={s.label} href={s.href} {...(s.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {body}
            </a>
          ) : (
            <Link key={s.label} href={s.href}>
              {body}
            </Link>
          );
        })}
      </div>
      <h2 className="ps-m-heading">Explore PS Laser</h2>
      <div className="ps-m-tiles">
        {TILES.map((t) => (
          <Link key={t.label} href={t.href} className="ps-m-tile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.image} alt="" loading="lazy" />
            <span>{t.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

const TABS = [
  { label: "Home", icon: "bx-home-alt-2", href: routes.home },
  { label: "Services", icon: "bx-category", href: routes.engineering },
  { label: "Estimate", icon: "bx-calculator", href: "/quote" },
  { label: "Track", icon: "bx-package", href: "/track" },
  { label: "Contact", icon: "bx-phone", href: routes.contact },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav className="ps-m-only ps-m-tabbar" aria-label="App navigation">
      {TABS.map((t) => {
        const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
        return (
          <Link key={t.label} href={t.href} className={active ? "on" : undefined} aria-current={active ? "page" : undefined}>
            <i className={`bx ${t.icon}`} aria-hidden="true" />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
