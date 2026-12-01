"use client";

import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface SmoothScrollProviderProps {
  children: ReactNode;
}

interface LenisStartDetail {
  resetTop?: boolean;
}

interface LenisScrollToDetail {
  target: number | string | HTMLElement;
  offset?: number;
  duration?: number;
  immediate?: boolean;
  lock?: boolean;
  onComplete?: () => void;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) {
      return;
    }

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      autoRaf: false,
    });

    let isStopped = false;
    let scrollToFallbackTimer = 0;

    lenis.scrollTo(0, { immediate: true, force: true });

    const resetTop = () => {
      window.clearTimeout(scrollToFallbackTimer);
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      lenis.scrollTo(0, { immediate: true, force: true });
      ScrollTrigger.refresh();
    };

    // Defer ScrollTrigger.refresh() until after Transition 6 emerges cleanly so
    // full-document layout recalculation never stalls the mid-transition animation
    const resetTopImmediate = () => {
      window.clearTimeout(scrollToFallbackTimer);
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      lenis.scrollTo(0, { immediate: true, force: true });
    };

    const handleLenisStop = () => {
      window.clearTimeout(scrollToFallbackTimer);
      isStopped = true;
      lenis.stop();
    };

    const handleLenisStart = (event: Event) => {
      const detail = (event as CustomEvent<LenisStartDetail | undefined>).detail;
      if (detail?.resetTop) {
        window.clearTimeout(scrollToFallbackTimer);
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: "instant" as ScrollBehavior,
        });
        lenis.scrollTo(0, { immediate: true, force: true });
      } else if (isStopped) {
        // Sync Lenis internal scroll target to current window.scrollY before resuming
        // so the next wheel tick never snaps back to a stale pre-transition position.
        lenis.scrollTo(window.scrollY, { immediate: true, force: true });
      }
      isStopped = false;
      lenis.start();
    };

    const handleLenisScrollTo = (event: Event) => {
      const detail = (event as CustomEvent<LenisScrollToDetail | undefined>).detail;
      if (!detail) return;

      window.clearTimeout(scrollToFallbackTimer);

      const finishOnce = (() => {
        let called = false;
        return () => {
          if (called) return;
          called = true;
          window.clearTimeout(scrollToFallbackTimer);
          detail.onComplete?.();
        };
      })();

      if (typeof detail.target === "number") {
        const resolvedTarget = Math.max(
          0,
          Math.round(detail.target + (detail.offset ?? 0))
        );
        if (detail.immediate || Math.abs(window.scrollY - resolvedTarget) <= 1) {
          window.scrollTo({
            top: resolvedTarget,
            left: 0,
            behavior: "instant" as ScrollBehavior,
          });
          lenis.scrollTo(resolvedTarget, { immediate: true, force: true });
          ScrollTrigger.update();
          finishOnce();
          return;
        }
      }

      if (isStopped) {
        lenis.scrollTo(window.scrollY, { immediate: true, force: true });
        isStopped = false;
      }

      lenis.start();

      const duration = detail.duration ?? 0.9;
      if (detail.lock && detail.onComplete) {
        scrollToFallbackTimer = window.setTimeout(
          finishOnce,
          Math.round((duration + 0.35) * 1000)
        );
      }

      lenis.scrollTo(detail.target, {
        offset: detail.offset ?? 0,
        duration,
        immediate: detail.immediate ?? false,
        lock: detail.lock ?? false,
        force: true,
        onComplete: finishOnce,
      });
    };

    window.addEventListener("guts:arena-entered", resetTop);
    window.addEventListener("guts:dimensional-loop-reset", resetTopImmediate);
    window.addEventListener("guts:lenis-stop", handleLenisStop);
    window.addEventListener("guts:lenis-start", handleLenisStart);
    window.addEventListener("guts:lenis-scroll-to", handleLenisScrollTo);

    const handleScroll = () => {
      ScrollTrigger.update();
    };

    lenis.on("scroll", handleScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      window.clearTimeout(scrollToFallbackTimer);
      window.removeEventListener("guts:arena-entered", resetTop);
      window.removeEventListener("guts:dimensional-loop-reset", resetTopImmediate);
      window.removeEventListener("guts:lenis-stop", handleLenisStop);
      window.removeEventListener("guts:lenis-start", handleLenisStart);
      window.removeEventListener("guts:lenis-scroll-to", handleLenisScrollTo);
      gsap.ticker.remove(tick);
      lenis.off("scroll", handleScroll);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
