"use client";

import { useEffect, useState } from "react";
import { Phone, ArrowRight } from "lucide-react";

/**
 * Mobile-only (< 48rem) sticky conversion bar.
 * - Hidden while on the Intro or above the Hero fold.
 * - Automatically hides when #fight-card is already visible in the viewport.
 */
export function MobileStickyBar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let trialInView = false;

    const updateVisibility = () => {
      const scrolledPastHero = window.scrollY > window.innerHeight * 0.72;
      const introLocked =
        document.documentElement.style.overflow === "hidden" ||
        document.body.style.overflow === "hidden";
      setVisible(scrolledPastHero && !trialInView && !introLocked);
    };

    const trialEl = document.getElementById("fight-card") ?? document.getElementById("trial");
    let observer: IntersectionObserver | null = null;
    if (trialEl && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          trialInView = Boolean(entries[0]?.isIntersecting);
          updateVisibility();
        },
        { threshold: 0.12 }
      );
      observer.observe(trialEl);
    }

    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("guts:arena-entered", updateVisibility);
    updateVisibility();

    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("guts:arena-entered", updateVisibility);
    };
  }, []);

  return (
    <div
      aria-label="Quick mobile booking actions"
      data-visible={visible ? "true" : "false"}
      className="mobile-sticky-bar md:hidden"
    >
      <a
        href="tel:+919958579939"
        aria-label="Call Guts Fight Club at +91 99585 79939"
        className="mobile-sticky-call hud-tabular no-underline"
      >
        <Phone
          aria-hidden="true"
          style={{
            width: "var(--space-4)",
            height: "var(--space-4)",
            color: "var(--color-red)",
          }}
        />
        <span>CALL NOW</span>
      </a>

      <a
        href="#fight-card"
        className="mobile-sticky-cta cta-primary no-underline"
      >
        <span>ROUND ONE FREE</span>
        <ArrowRight
          aria-hidden="true"
          style={{ width: "var(--space-4)", height: "var(--space-4)" }}
        />
      </a>
    </div>
  );
}
