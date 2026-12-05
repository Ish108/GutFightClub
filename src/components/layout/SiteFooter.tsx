"use client";

import type { RefObject } from "react";
import Image from "next/image";
import { ArrowUpRight, MapPin, Phone, RotateCw } from "lucide-react";
import { FOOTER_LINKS, GUTS_BRAND_META } from "@/data/faqAndFightCard";

export interface SiteFooterProps {
  portalProgressRef?: RefObject<HTMLDivElement | null>;
  onTriggerRift?: () => void;
}

export function SiteFooter({
  portalProgressRef,
  onTriggerRift,
}: SiteFooterProps) {
  const handleTriggerRift = () => {
    if (onTriggerRift) {
      onTriggerRift();
      return;
    }
    window.dispatchEvent(new CustomEvent("guts:trigger-dimensional-rift"));
  };

  return (
    <footer className="site-footer" aria-label="Guts Fight Club footer and dimensional loop portal">
      {/* Main Minimalist Obsidian Footer */}
      <div className="site-footer-main">
        <div className="site-footer-inner">
          <div className="site-footer-grid">
            {/* Column 1: Official Dark Logo + Motto + Coordinates */}
            <div className="site-footer-brand">
              <a
                href="#hero"
                aria-label="Guts Fight Club — Back to Round 01"
                className="site-footer-logo-link"
              >
                <Image
                  src={GUTS_BRAND_META.logoDarkSrc}
                  alt="Guts Fight Club — No Guts No Glory"
                  width={160}
                  height={46}
                  className="site-footer-logo"
                />
              </a>

              <p className="site-footer-motto">{GUTS_BRAND_META.tagline}</p>

              <p className="site-footer-coords hud-tabular">
                <span className="live-dot site-footer-dot" aria-hidden="true" />
                <span>{GUTS_BRAND_META.coordsLabel} · CHAMPA GALI</span>
              </p>
            </div>

            {/* Column 2: Verified Champa Gali Gym Address & Direct Line */}
            <div className="site-footer-col">
              <h3 className="site-footer-heading hud-tabular">THE MAT // CHAMPA GALI</h3>
              <address className="site-footer-address">
                <span>{GUTS_BRAND_META.address}</span>
              </address>

              <div className="site-footer-contact-list">
                <a
                  href={GUTS_BRAND_META.phoneHref}
                  className="site-footer-contact-link hud-tabular"
                >
                  <Phone className="site-footer-icon" aria-hidden="true" />
                  <span>{GUTS_BRAND_META.phoneDisplay}</span>
                </a>

                <a
                  href={GUTS_BRAND_META.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="site-footer-contact-link"
                >
                  <span>INSTAGRAM · {GUTS_BRAND_META.instagramHandle}</span>
                  <ArrowUpRight className="site-footer-icon" aria-hidden="true" />
                </a>

                <a
                  href={GUTS_BRAND_META.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="site-footer-contact-link"
                >
                  <MapPin className="site-footer-icon" aria-hidden="true" />
                  <span>OPEN IN GOOGLE MAPS</span>
                  <ArrowUpRight className="site-footer-icon" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Column 3: Quick Section Navigation */}
            <nav
              className="site-footer-col"
              aria-label="Fight card section navigation"
            >
              <h3 className="site-footer-heading hud-tabular">FIGHT CARD INDEX</h3>
              <ul className="site-footer-nav-list">
                {FOOTER_LINKS.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="site-footer-nav-link hud-tabular">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="site-footer-legal hud-tabular">
            <span>© {new Date().getFullYear()} {GUTS_BRAND_META.brandName} · {GUTS_BRAND_META.altName}</span>
            <span>SULTAN SADAN · WESTEND MARG · NEW DELHI 110030</span>
          </div>
        </div>
      </div>

      {/* Bottom Dimensional Rift Portal Threshold Bar */}
      <div
        className="portal-threshold"
        data-portal-threshold="true"
        role="region"
        aria-label="Dimensional loop portal back to Round 01"
      >
        <div className="portal-threshold-glow" aria-hidden="true" />

        <div className="portal-threshold-inner">
          <p className="portal-threshold-kicker hud-tabular">
            END OF THE FIGHT CARD // KEEP SCROLLING TO OPEN THE SINGULARITY
          </p>

          <div className="portal-bar-track" aria-hidden="true">
            <div ref={portalProgressRef} className="portal-bar-fill" />
          </div>

          <button
            type="button"
            onClick={handleTriggerRift}
            className="portal-trigger-btn hud-tabular"
          >
            <RotateCw className="portal-trigger-icon" aria-hidden="true" />
            <span>ENTER THE SINGULARITY ↻</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
