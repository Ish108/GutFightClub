import Link from "next/link";
import Image from "next/image";
import { Phone } from "lucide-react";
import { SoundToggleButton } from "@/components/layout/SoundToggleButton";

const NAV_LINKS = [
  { href: "#programs", label: "PROGRAMS" },
  { href: "#first-class", label: "FIRST CLASS" },
  { href: "#reviews", label: "REVIEWS" },
  { href: "#location-map", label: "LOCATION" },
  { href: "#faq", label: "FAQ" },
] as const;

export function Topbar() {
  return (
    <header
      className="sticky top-0 w-full"
      style={{
        zIndex: "var(--z-topbar)",
        height: "var(--topbar-height)",
        backgroundColor: "var(--color-topbar-bg)",
        backdropFilter: "blur(var(--blur-topbar))",
        WebkitBackdropFilter: "blur(var(--blur-topbar))",
        borderBottom: "var(--border-hairline) solid var(--border)",
        boxShadow: "var(--shadow-topbar)",
      }}
    >
      <div
        className="mx-auto flex h-full w-full items-center justify-between"
        style={{
          maxWidth: "var(--container-wide)",
          paddingInline: "var(--gutter)",
        }}
      >
        <div
          className="flex items-center"
          style={{ gap: "var(--space-4)" }}
        >
          <Link
            href="#hero"
            aria-label="Guts Fight Club — Back to top"
            className="inline-flex items-center no-underline transition-opacity hover:opacity-90"
            style={{ gap: "var(--space-3)" }}
          >
            <Image
              src="/images/brand/logo-dark-hero.png"
              alt="Guts Fight Club — No Guts No Glory"
              width={140}
              height={40}
              priority
              style={{
                height: "var(--topbar-logo-h)",
                width: "auto",
                display: "block",
              }}
            />
          </Link>

          <div
            className="hidden items-center sm:inline-flex"
            style={{
              gap: "var(--space-2)",
              paddingLeft: "var(--space-4)",
              borderLeft: "var(--border-hairline) solid var(--border)",
            }}
          >
            <span
              aria-hidden="true"
              className="live-dot inline-block shrink-0"
              style={{
                width: "var(--space-2)",
                height: "var(--space-2)",
              }}
            />
            <span
              className="hud-tabular uppercase"
              style={{
                fontFamily: "var(--font-cond)",
                fontSize: "var(--text-micro)",
                fontWeight: "var(--weight-semibold)",
                letterSpacing: "var(--tracking-hud)",
                color: "var(--color-canvas)",
              }}
            >
              CHAMPA GALI · NEW DELHI
            </span>
          </div>
        </div>

        {/* 1-Click Section Jump Navigation (<= 5 items per Miller's Law) */}
        <nav
          aria-label="Section navigation"
          className="hidden items-center xl:flex"
          style={{ gap: "var(--space-5)" }}
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hud-tabular text-[var(--color-text-dark-secondary)] uppercase no-underline transition-colors hover:text-[var(--color-white)]"
              style={{
                fontFamily: "var(--font-cond)",
                fontSize: "var(--text-xs)",
                fontWeight: "var(--weight-bold)",
                letterSpacing: "var(--tracking-hud)",
                transitionDuration: "var(--dur-fast)",
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <nav
          aria-label="Primary actions"
          className="flex items-center"
          style={{ gap: "var(--space-3)" }}
        >
          <SoundToggleButton />

          <a
            href="tel:+919958579939"
            aria-label="Call Guts Fight Club at +91 99585 79939"
            className="hud-tabular inline-flex items-center text-[var(--color-text-dark-body)] uppercase no-underline transition-colors hover:text-[var(--color-white)]"
            style={{
              gap: "var(--space-2)",
              fontFamily: "var(--font-cond)",
              fontSize: "var(--text-sm)",
              fontWeight: "var(--weight-semibold)",
              letterSpacing: "var(--tracking-cond)",
              transitionDuration: "var(--dur-fast)",
            }}
          >
            <Phone
              aria-hidden="true"
              style={{
                width: "var(--space-4)",
                height: "var(--space-4)",
                color: "var(--color-red)",
              }}
            />
            <span className="hidden md:inline">+91 99585 79939</span>
          </a>

          <Link
            href="#trial"
            className="cta-primary no-underline"
            style={{
              fontSize: "var(--text-eyebrow)",
              paddingBlock: "var(--space-2)",
              paddingInline: "var(--space-4)",
            }}
          >
            ROUND ONE FREE
          </Link>
        </nav>
      </div>
    </header>
  );
}
