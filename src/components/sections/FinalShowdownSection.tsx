"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { YourFightCardStage } from "@/components/trial/YourFightCardStage";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { playSound } from "@/lib/soundManager";

type ShowdownState = "outside" | "entering" | "inside";

interface LenisScrollToDetail {
  target: number | string | HTMLElement;
  offset?: number;
  duration?: number;
  immediate?: boolean;
  lock?: boolean;
  onComplete?: () => void;
}

const DEFAULT_RETURN_THRESHOLD = 420;
const DEFAULT_PORTAL_THRESHOLD = 340;
const DEFAULT_CURTAIN_CLOSE_SEC = 0.46;
const DEFAULT_CURTAIN_HOLD_SEC = 1.15;
const DEFAULT_CURTAIN_OPEN_SEC = 0.88;
const MAX_SINGLE_TICK = 120;
const RETURN_DECAY_DELAY = 280;
const PORTAL_DECAY_DELAY = 340;
const ARRIVAL_CUSHION = 280;

const subscribeEmpty = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function readTokenNumber(tokenName: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readTokenDurationSec(tokenName: string, fallbackSec: number): number {
  if (typeof window === "undefined") return fallbackSec;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  if (!raw) return fallbackSec;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallbackSec;
  if (raw.endsWith("ms")) return parsed / 1000;
  return parsed;
}

export function FinalShowdownSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const fightCardStageRef = useRef<HTMLDivElement | null>(null);

  // Transition 5 — Arena Blackout & Dual Spotlight Curtain Portal Refs
  const curtainOverlayRef = useRef<HTMLDivElement | null>(null);
  const curtainLeftRef = useRef<HTMLDivElement | null>(null);
  const curtainRightRef = useRef<HTMLDivElement | null>(null);
  const curtainSeamRef = useRef<HTMLDivElement | null>(null);
  const beamLeftRef = useRef<HTMLDivElement | null>(null);
  const beamRightRef = useRef<HTMLDivElement | null>(null);
  const curtainCrestRef = useRef<HTMLDivElement | null>(null);

  // Top Hard-Scroll Return Guard Refs
  const returnBarRef = useRef<HTMLDivElement | null>(null);
  const returnPillRef = useRef<HTMLDivElement | null>(null);

  // Footer Dimensional Portal Charge Bar Ref
  const portalProgressRef = useRef<HTMLDivElement | null>(null);

  // State machine ref (ZERO setState on scroll/wheel/RAF!)
  const showdownStateRef = useRef<ShowdownState>("outside");

  const isMounted = useSyncExternalStore(
    subscribeEmpty,
    getClientSnapshot,
    getServerSnapshot
  );

  const triggerDimensionalRift = useCallback(() => {
    if (typeof window === "undefined") return;
    if (document.documentElement.dataset.dimensionalRiftActive === "true") {
      return;
    }
    window.dispatchEvent(new CustomEvent("guts:trigger-dimensional-rift"));
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const mm = gsap.matchMedia();

    // -------------------------------------------------------------------------
    // DESKTOP (>= 48rem) + NO REDUCED MOTION:
    // Transition 5 Main Event Arena Blackout & Dual Spotlight Curtain + Return Guard + Portal Charge
    // -------------------------------------------------------------------------
    mm.add(
      "(min-width: 48rem) and (prefers-reduced-motion: no-preference)",
      () => {
        const overlayEl = curtainOverlayRef.current;
        const leftLeafEl = curtainLeftRef.current;
        const rightLeafEl = curtainRightRef.current;
        const seamEl = curtainSeamRef.current;
        const leftBeamEl = beamLeftRef.current;
        const rightBeamEl = beamRightRef.current;
        const crestEl = curtainCrestRef.current;
        const stageEl = fightCardStageRef.current;
        const returnBarEl = returnBarRef.current;
        const returnPillEl = returnPillRef.current;
        const portalBarEl = portalProgressRef.current;

        const returnThreshold = readTokenNumber(
          "--t5-return-threshold",
          DEFAULT_RETURN_THRESHOLD
        );
        const portalThreshold = readTokenNumber(
          "--portal-charge-threshold",
          DEFAULT_PORTAL_THRESHOLD
        );
        const closeSec = readTokenDurationSec(
          "--dur-curtain-close",
          DEFAULT_CURTAIN_CLOSE_SEC
        );
        const holdSec = readTokenDurationSec(
          "--dur-curtain-hold",
          DEFAULT_CURTAIN_HOLD_SEC
        );
        const openSec = readTokenDurationSec(
          "--dur-curtain-open",
          DEFAULT_CURTAIN_OPEN_SEC
        );

        let enterTl: gsap.core.Timeline | null = null;
        let reverseTl: gsap.core.Timeline | null = null;
        let scrollAlignTween: gsap.core.Tween | null = null;
        let decayTween: gsap.core.Tween | null = null;
        let portalDecayTween: gsap.core.Tween | null = null;
        let decayTimer = 0;
        let portalDecayTimer = 0;
        let anchorBypassTimer = 0;
        let returnFallbackTimer = 0;

        let anchorBypass = false;
        let isInternalScrollDispatch = false;
        let returnAccum = 0;
        let portalAccum = 0;
        let lastScrollY = window.scrollY;
        let wasBelowTopBoundary = false;
        let arrivedTopAt = 0;

        const getTopbarOffset = () => {
          const header = document.querySelector<HTMLElement>("header");
          return header ? header.offsetHeight : 64;
        };

        const getAlignedSectionTop = () => {
          const topbarH = getTopbarOffset();
          return Math.max(
            0,
            Math.round(
              sectionEl.getBoundingClientRect().top + window.scrollY - topbarH
            )
          );
        };

        const getForwardTriggerY = (topbarH: number) =>
          Math.min(window.innerHeight * 0.85, topbarH + 680);

        const dispatchInternalLenisScrollTo = (detail: LenisScrollToDetail) => {
          isInternalScrollDispatch = true;
          window.dispatchEvent(
            new CustomEvent<LenisScrollToDetail>("guts:lenis-scroll-to", {
              detail,
            })
          );
          isInternalScrollDispatch = false;
        };

        const clampToAlignedTop = () => {
          const alignedTop = getAlignedSectionTop();
          lastScrollY = alignedTop;
          window.scrollTo({
            top: alignedTop,
            left: 0,
            behavior: "instant" as ScrollBehavior,
          });
          dispatchInternalLenisScrollTo({
            target: alignedTop,
            immediate: true,
          });
        };

        const isBlocked = () =>
          document.body.style.overflow === "hidden" ||
          document.documentElement.style.overflow === "hidden" ||
          document.documentElement.dataset.dimensionalRiftActive === "true" ||
          document.documentElement.dataset.replayLightboxOpen === "true" ||
          document.documentElement.dataset.sportDimensionOpen === "true" ||
          Boolean(document.querySelector("[data-sport-dimension]"));

        const armAnchorBypass = (durationMs: number) => {
          anchorBypass = true;
          window.clearTimeout(anchorBypassTimer);
          anchorBypassTimer = window.setTimeout(() => {
            anchorBypass = false;
          }, durationMs);
        };

        const setFightCardOutside = () => {
          if (!stageEl) return;
          gsap.set(stageEl, {
            scale: 0.94,
            y: 26,
            autoAlpha: 0.45,
            transformOrigin: "50% 12%",
            force3D: true,
          });
        };

        const setFightCardInside = () => {
          if (!stageEl) return;
          gsap.set(stageEl, {
            scale: 1,
            y: 0,
            autoAlpha: 1,
            transformOrigin: "50% 12%",
            force3D: true,
          });
        };

        const hideCurtainsImmediately = () => {
          if (overlayEl) gsap.set(overlayEl, { autoAlpha: 0, force3D: true });
          if (leftLeafEl) {
            gsap.set(leftLeafEl, { xPercent: -102, force3D: true });
          }
          if (rightLeafEl) {
            gsap.set(rightLeafEl, { xPercent: 102, force3D: true });
          }
          if (seamEl) {
            gsap.set(seamEl, {
              xPercent: -50,
              scaleY: 0,
              autoAlpha: 0,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }
          if (leftBeamEl) {
            gsap.set(leftBeamEl, {
              scaleY: 0.6,
              rotation: -20,
              autoAlpha: 0,
              transformOrigin: "50% 0%",
              force3D: true,
            });
          }
          if (rightBeamEl) {
            gsap.set(rightBeamEl, {
              scaleY: 0.6,
              rotation: 20,
              autoAlpha: 0,
              transformOrigin: "50% 0%",
              force3D: true,
            });
          }
          if (crestEl) {
            gsap.set(crestEl, {
              x: 0,
              y: 0,
              xPercent: 0,
              yPercent: 0,
              scale: 1.12,
              autoAlpha: 0,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }
        };

        const resetReturnGuard = (immediate: boolean) => {
          window.clearTimeout(decayTimer);
          decayTween?.kill();
          decayTween = null;
          returnAccum = 0;

          if (returnBarEl) {
            if (immediate) {
              gsap.set(returnBarEl, { scaleX: 0, force3D: true });
            } else {
              gsap.to(returnBarEl, {
                scaleX: 0,
                duration: 0.24,
                ease: "power2.out",
                overwrite: true,
                force3D: true,
              });
            }
          }

          if (returnPillEl) {
            if (immediate) {
              gsap.set(returnPillEl, {
                xPercent: -50,
                y: -8,
                autoAlpha: 0,
                force3D: true,
              });
            } else {
              gsap.to(returnPillEl, {
                xPercent: -50,
                y: -8,
                autoAlpha: 0,
                duration: 0.2,
                ease: "power2.out",
                overwrite: true,
                force3D: true,
              });
            }
          }
        };

        const updateReturnVisuals = (energy: number) => {
          const clamped = Math.max(0, Math.min(1, energy));
          if (returnBarEl) {
            gsap.to(returnBarEl, {
              scaleX: clamped,
              duration: 0.14,
              ease: "power2.out",
              overwrite: true,
              force3D: true,
            });
          }
          if (returnPillEl) {
            gsap.to(returnPillEl, {
              xPercent: -50,
              y: clamped > 0.01 ? 0 : -8,
              autoAlpha: clamped > 0.01 ? 1 : 0,
              duration: 0.18,
              ease: "power2.out",
              overwrite: true,
              force3D: true,
            });
          }
        };

        const scheduleReturnDecay = () => {
          window.clearTimeout(decayTimer);
          decayTimer = window.setTimeout(() => {
            const proxy = { val: returnAccum };
            decayTween?.kill();
            decayTween = gsap.to(proxy, {
              val: 0,
              duration: 0.34,
              ease: "power2.out",
              onUpdate: () => {
                returnAccum = proxy.val;
                if (returnBarEl) {
                  gsap.set(returnBarEl, {
                    scaleX: Math.max(0, returnAccum / returnThreshold),
                    force3D: true,
                  });
                }
              },
              onComplete: () => {
                returnAccum = 0;
                if (returnBarEl) {
                  gsap.set(returnBarEl, { scaleX: 0, force3D: true });
                }
                if (returnPillEl) {
                  gsap.to(returnPillEl, {
                    xPercent: -50,
                    y: -8,
                    autoAlpha: 0,
                    duration: 0.2,
                    ease: "power2.out",
                    overwrite: true,
                    force3D: true,
                  });
                }
              },
            });
          }, RETURN_DECAY_DELAY);
        };

        // Portal Charge Bar & Live Black Hole Gravitational Pull helpers
        const dispatchRiftCharge = (charge: number) => {
          window.dispatchEvent(
            new CustomEvent("guts:rift-charge", {
              detail: { charge: Math.max(0, Math.min(1, charge)) },
            })
          );
        };

        const resetPortalCharge = (immediate: boolean) => {
          window.clearTimeout(portalDecayTimer);
          portalDecayTween?.kill();
          portalDecayTween = null;
          portalAccum = 0;

          dispatchRiftCharge(0);

          const bar = portalProgressRef.current ?? portalBarEl;
          if (bar) {
            if (immediate) {
              gsap.set(bar, { scaleX: 0, force3D: true });
            } else {
              gsap.to(bar, {
                scaleX: 0,
                duration: 0.28,
                ease: "power2.out",
                overwrite: true,
                force3D: true,
              });
            }
          }

          // Section 6 is never scaled during the pull (avoids full-section re-raster lag)
          gsap.set(sectionEl, { clearProps: "transform" });
        };

        const updatePortalVisuals = (energy: number) => {
          const clamped = Math.max(0, Math.min(1, energy));
          dispatchRiftCharge(clamped);

          const bar = portalProgressRef.current ?? portalBarEl;
          if (bar) {
            gsap.to(bar, {
              scaleX: clamped,
              duration: 0.14,
              ease: "power2.out",
              overwrite: true,
              force3D: true,
            });
          }

        };

        const schedulePortalDecay = () => {
          window.clearTimeout(portalDecayTimer);
          portalDecayTimer = window.setTimeout(() => {
            const proxy = { val: portalAccum };
            portalDecayTween?.kill();
            portalDecayTween = gsap.to(proxy, {
              val: 0,
              duration: 0.42,
              ease: "power2.out",
              onUpdate: () => {
                portalAccum = proxy.val;
                const decayedEnergy = Math.max(
                  0,
                  Math.min(1, portalAccum / portalThreshold)
                );
                dispatchRiftCharge(decayedEnergy);

                const bar = portalProgressRef.current ?? portalBarEl;
                if (bar) {
                  gsap.set(bar, {
                    scaleX: decayedEnergy,
                    force3D: true,
                  });
                }

              },
              onComplete: () => {
                portalAccum = 0;
                dispatchRiftCharge(0);
                const bar = portalProgressRef.current ?? portalBarEl;
                if (bar) {
                  gsap.set(bar, { scaleX: 0, force3D: true });
                }
              },
            });
          }, PORTAL_DECAY_DELAY);
        };

        const settleInsideImmediately = (markBelowTop = false) => {
          enterTl?.kill();
          reverseTl?.kill();
          scrollAlignTween?.kill();
          resetReturnGuard(true);
          hideCurtainsImmediately();
          setFightCardInside();
          showdownStateRef.current = "inside";
          wasBelowTopBoundary = markBelowTop;
          arrivedTopAt = performance.now();
        };

        const resetOutsideImmediately = () => {
          enterTl?.kill();
          reverseTl?.kill();
          scrollAlignTween?.kill();
          resetReturnGuard(true);
          resetPortalCharge(true);
          hideCurtainsImmediately();
          setFightCardOutside();
          showdownStateRef.current = "outside";
          wasBelowTopBoundary = false;
        };

        // =====================================================================
        // TRANSITION 5 FORWARD: MAIN EVENT ARENA BLACKOUT & DUAL SPOTLIGHT CURTAIN
        // =====================================================================
        const enterMainEventCurtain = () => {
          if (
            showdownStateRef.current !== "outside" ||
            anchorBypass ||
            isBlocked()
          ) {
            return;
          }

          showdownStateRef.current = "entering";
          playSound("main-event-spotlight");
          resetReturnGuard(true);
          resetPortalCharge(true);
          enterTl?.kill();
          reverseTl?.kill();
          scrollAlignTween?.kill();

          window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

          // Align #trial flush beneath Topbar behind the closing Obsidian curtains
          const alignedTop = getAlignedSectionTop();
          const alignDist = Math.abs(window.scrollY - alignedTop);
          if (alignDist > 4) {
            const scrollProxy = { y: window.scrollY };
            scrollAlignTween = gsap.to(scrollProxy, {
              y: alignedTop,
              duration: closeSec,
              ease: "power3.out",
              onUpdate: () => {
                window.scrollTo({
                  top: scrollProxy.y,
                  left: 0,
                  behavior: "instant" as ScrollBehavior,
                });
              },
              onComplete: () => {
                scrollAlignTween = null;
              },
            });
          } else {
            window.scrollTo({
              top: alignedTop,
              left: 0,
              behavior: "instant" as ScrollBehavior,
            });
          }

          const beat2Start = Math.max(0.18, closeSec - 0.08);
          const openStart = closeSec + holdSec;
          const totalEnd = openStart + openSec;

          const tl = gsap.timeline({
            defaults: { force3D: true },
            onComplete: () => {
              hideCurtainsImmediately();
              setFightCardInside();
              const finalTop = getAlignedSectionTop();
              showdownStateRef.current = "inside";
              wasBelowTopBoundary = false;
              arrivedTopAt = performance.now();
              lastScrollY = finalTop;

              window.scrollTo({
                top: finalTop,
                left: 0,
                behavior: "instant" as ScrollBehavior,
              });
              dispatchInternalLenisScrollTo({
                target: finalTop,
                immediate: true,
              });
              window.dispatchEvent(new CustomEvent("guts:lenis-start"));
            },
          });

          if (overlayEl) {
            tl.set(overlayEl, { autoAlpha: 1 }, 0);
          }

          // Beat 1: Left & Right armored Obsidian curtains slam inward into blackout
          if (leftLeafEl) {
            tl.fromTo(
              leftLeafEl,
              { xPercent: -102 },
              { xPercent: 0, duration: closeSec, ease: "power3.out" },
              0
            ).to(
              leftLeafEl,
              { xPercent: -104, duration: openSec, ease: "power3.inOut" },
              openStart
            );
          }

          if (rightLeafEl) {
            tl.fromTo(
              rightLeafEl,
              { xPercent: 102 },
              { xPercent: 0, duration: closeSec, ease: "power3.out" },
              0
            ).to(
              rightLeafEl,
              { xPercent: 104, duration: openSec, ease: "power3.inOut" },
              openStart
            );
          }

          // Stage Fight Card behind sealed blackout curtains ready for the reveal rise
          if (stageEl) {
            tl.set(
              stageEl,
              {
                scale: 0.94,
                y: 26,
                autoAlpha: 0.2,
                transformOrigin: "50% 12%",
              },
              closeSec + 0.02
            ).to(
              stageEl,
              {
                scale: 1,
                y: 0,
                autoAlpha: 1,
                duration: Math.max(0.42, openSec - 0.04),
                ease: "power3.out",
              },
              openStart + 0.04
            );
          }

          // Beat 2: Vertical Fight Red plasma seam ignites at center
          if (seamEl) {
            tl.fromTo(
              seamEl,
              {
                xPercent: -50,
                scaleY: 0,
                autoAlpha: 0,
                transformOrigin: "50% 50%",
              },
              {
                xPercent: -50,
                scaleY: 1,
                autoAlpha: 1,
                duration: 0.24,
                ease: "power3.out",
              },
              beat2Start
            ).to(
              seamEl,
              {
                xPercent: -50,
                scaleY: 0,
                autoAlpha: 0,
                duration: 0.16,
                ease: "power2.in",
              },
              openStart - 0.04
            );
          }

          // Beat 2: Diagonal overhead arena spotlight cones sweep in
          if (leftBeamEl) {
            tl.fromTo(
              leftBeamEl,
              {
                scaleY: 0.6,
                rotation: -22,
                autoAlpha: 0,
                transformOrigin: "50% 0%",
              },
              {
                scaleY: 1,
                rotation: -15,
                autoAlpha: 1,
                duration: 0.3,
                ease: "power3.out",
              },
              beat2Start + 0.02
            ).to(
              leftBeamEl,
              {
                scaleY: 0.85,
                autoAlpha: 0,
                duration: 0.2,
                ease: "power2.in",
              },
              openStart - 0.06
            );
          }

          if (rightBeamEl) {
            tl.fromTo(
              rightBeamEl,
              {
                scaleY: 0.6,
                rotation: 22,
                autoAlpha: 0,
                transformOrigin: "50% 0%",
              },
              {
                scaleY: 1,
                rotation: 15,
                autoAlpha: 1,
                duration: 0.3,
                ease: "power3.out",
              },
              beat2Start + 0.02
            ).to(
              rightBeamEl,
              {
                scaleY: 0.85,
                autoAlpha: 0,
                duration: 0.2,
                ease: "power2.in",
              },
              openStart - 0.06
            );
          }

          // Beat 2: MAIN EVENT championship crest punches center-frame and holds cleanly
          if (crestEl) {
            tl.fromTo(
              crestEl,
              {
                x: 0,
                y: 0,
                xPercent: 0,
                yPercent: 0,
                scale: 1.12,
                autoAlpha: 0,
                transformOrigin: "50% 50%",
              },
              {
                x: 0,
                y: 0,
                xPercent: 0,
                yPercent: 0,
                scale: 1,
                autoAlpha: 1,
                duration: 0.24,
                ease: "power3.out",
              },
              beat2Start + 0.04
            ).to(
              crestEl,
              {
                scale: 0.96,
                autoAlpha: 0,
                duration: 0.18,
                ease: "power2.in",
              },
              openStart - 0.08
            );
          }

          if (overlayEl) {
            tl.set(overlayEl, { autoAlpha: 0 }, totalEnd);
          }

          enterTl = tl;
        };

        // =====================================================================
        // TRANSITION 5 REVERSE: HARD-SCROLL RETURN TO SECTION 5 #faq
        // =====================================================================
        const triggerReturnToFaq = () => {
          if (showdownStateRef.current === "entering") return;
          showdownStateRef.current = "entering";
          resetReturnGuard(false);
          resetPortalCharge(true);
          enterTl?.kill();
          reverseTl?.kill();
          scrollAlignTween?.kill();

          window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

          const finishReturn = (() => {
            let done = false;
            return () => {
              if (done) return;
              done = true;
              window.clearTimeout(returnFallbackTimer);
              hideCurtainsImmediately();
              setFightCardOutside();
              showdownStateRef.current = "outside";
              wasBelowTopBoundary = false;
              lastScrollY = window.scrollY;
              window.dispatchEvent(new CustomEvent("guts:lenis-start"));
            };
          })();

          const partCurtainsAndFinish = () => {
            const partTl = gsap.timeline({
              defaults: { force3D: true },
              onComplete: finishReturn,
            });
            if (seamEl) {
              partTl.to(
                seamEl,
                {
                  xPercent: -50,
                  scaleY: 0,
                  autoAlpha: 0,
                  duration: 0.14,
                  ease: "power2.in",
                },
                0
              );
            }
            if (leftLeafEl) {
              partTl.to(
                leftLeafEl,
                { xPercent: -104, duration: 0.48, ease: "power3.inOut" },
                0.04
              );
            }
            if (rightLeafEl) {
              partTl.to(
                rightLeafEl,
                { xPercent: 104, duration: 0.48, ease: "power3.inOut" },
                0.04
              );
            }
            reverseTl = partTl;
          };

          const tl = gsap.timeline({
            defaults: { force3D: true },
            onComplete: () => {
              const topbarH = getTopbarOffset();
              const faqEl = document.querySelector<HTMLElement>("#faq");
              const targetY = faqEl
                ? Math.max(
                    0,
                    Math.round(
                      faqEl.getBoundingClientRect().top +
                        window.scrollY -
                        topbarH
                    )
                  )
                : Math.max(0, window.scrollY - window.innerHeight);

              window.clearTimeout(returnFallbackTimer);
              returnFallbackTimer = window.setTimeout(finishReturn, 1800);

              dispatchInternalLenisScrollTo({
                target: faqEl ?? targetY,
                offset: faqEl ? -topbarH : 0,
                duration: 0.62,
                lock: true,
                onComplete: partCurtainsAndFinish,
              });
            },
          });

          if (overlayEl) tl.set(overlayEl, { autoAlpha: 1 }, 0);
          if (leftBeamEl) tl.set(leftBeamEl, { autoAlpha: 0 }, 0);
          if (rightBeamEl) tl.set(rightBeamEl, { autoAlpha: 0 }, 0);
          if (crestEl) tl.set(crestEl, { autoAlpha: 0 }, 0);

          if (leftLeafEl) {
            tl.fromTo(
              leftLeafEl,
              { xPercent: -102 },
              { xPercent: 0, duration: 0.26, ease: "power3.out" },
              0
            );
          }
          if (rightLeafEl) {
            tl.fromTo(
              rightLeafEl,
              { xPercent: 102 },
              { xPercent: 0, duration: 0.26, ease: "power3.out" },
              0
            );
          }
          if (seamEl) {
            tl.fromTo(
              seamEl,
              {
                xPercent: -50,
                scaleY: 0,
                autoAlpha: 0,
                transformOrigin: "50% 50%",
              },
              {
                xPercent: -50,
                scaleY: 1,
                autoAlpha: 1,
                duration: 0.18,
                ease: "power3.out",
              },
              0.08
            );
          }

          reverseTl = tl;
        };

        const ctx = gsap.context(() => {
          hideCurtainsImmediately();
          resetReturnGuard(true);
          resetPortalCharge(true);

          const initialRect = sectionEl.getBoundingClientRect();
          const initialTopbarH = getTopbarOffset();
          if (initialRect.top <= initialTopbarH + 40) {
            settleInsideImmediately(initialRect.top < initialTopbarH - 8);
          } else {
            showdownStateRef.current = "outside";
            wasBelowTopBoundary = false;
            setFightCardOutside();
          }

          const normalizeWheelDeltaY = (e: WheelEvent) => {
            if (e.deltaMode === 1) return e.deltaY * 34;
            if (e.deltaMode === 2) return e.deltaY * 300;
            return e.deltaY;
          };

          const onWheel = (e: WheelEvent) => {
            if (isBlocked()) return;

            if (showdownStateRef.current === "entering") {
              e.preventDefault();
              e.stopPropagation();
              return;
            }

            if (anchorBypass) return;

            const deltaY = normalizeWheelDeltaY(e);
            if (Math.abs(deltaY) < 0.5) return;

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            // 1. Approaching #trial from Section 5 #faq -> Main Event Blackout Curtain!
            if (showdownStateRef.current === "outside") {
              if (
                deltaY > 4 &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 120
              ) {
                e.preventDefault();
                e.stopPropagation();
                enterMainEventCurtain();
              }
              return;
            }

            // 2. Inside Section 6: Bottom-of-Page Dimensional Rift Charge Detector
            const atDocumentBottom =
              window.scrollY + window.innerHeight >=
              document.documentElement.scrollHeight - 40;

            if (deltaY > 0 && atDocumentBottom) {
              e.preventDefault();
              e.stopPropagation();

              portalDecayTween?.kill();
              portalDecayTween = null;

              portalAccum += Math.min(Math.abs(deltaY), MAX_SINGLE_TICK);
              const portalEnergy = Math.min(portalAccum / portalThreshold, 1);
              updatePortalVisuals(portalEnergy);

              if (portalEnergy >= 1) {
                window.clearTimeout(portalDecayTimer);
                portalAccum = 0;
                triggerDimensionalRift();
              } else {
                schedulePortalDecay();
              }
              return;
            }

            // If user scrolls upward while portal charge is active, decay it cleanly
            if (deltaY < 0 && portalAccum > 0) {
              resetPortalCharge(false);
            }

            // 3. Top of #trial Hard-Scroll Return Guard back to Section 5 #faq
            const isAlignedAtTop = Math.abs(rect.top - topbarH) <= 28;
            if (!isAlignedAtTop) {
              if (deltaY > 0 && returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            if (deltaY > 0) {
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            // Upward push at top of #trial
            e.preventDefault();
            e.stopPropagation();

            const now = performance.now();
            if (wasBelowTopBoundary) {
              wasBelowTopBoundary = false;
              arrivedTopAt = now;
              clampToAlignedTop();
              return;
            }

            if (Math.abs(rect.top - topbarH) > 2) {
              clampToAlignedTop();
            }

            if (now - arrivedTopAt < ARRIVAL_CUSHION) {
              return;
            }

            decayTween?.kill();
            decayTween = null;

            returnAccum += Math.min(Math.abs(deltaY), MAX_SINGLE_TICK);
            const energy = Math.min(returnAccum / returnThreshold, 1);
            updateReturnVisuals(energy);

            if (energy >= 1) {
              triggerReturnToFaq();
            } else {
              scheduleReturnDecay();
            }
          };

          const onWindowScroll = () => {
            const currentY = window.scrollY;
            const scrollingDown = currentY > lastScrollY;
            lastScrollY = currentY;

            if (
              isBlocked() ||
              showdownStateRef.current === "entering" ||
              anchorBypass
            ) {
              return;
            }

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            if (showdownStateRef.current === "outside") {
              if (
                scrollingDown &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 120
              ) {
                enterMainEventCurtain();
              } else if (rect.bottom <= topbarH + 120) {
                settleInsideImmediately(true);
              }
              return;
            }

            // showdownStateRef.current === "inside"
            if (rect.top < topbarH - 8) {
              wasBelowTopBoundary = true;
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
            } else if (rect.top >= topbarH - 8 && rect.top <= topbarH + 2) {
              if (wasBelowTopBoundary) {
                wasBelowTopBoundary = false;
                arrivedTopAt = performance.now();
                clampToAlignedTop();
              }
            } else if (rect.top > topbarH + 2) {
              if (rect.top <= window.innerHeight * 0.65) {
                if (wasBelowTopBoundary) {
                  wasBelowTopBoundary = false;
                  arrivedTopAt = performance.now();
                }
                clampToAlignedTop();
              } else {
                resetOutsideImmediately();
              }
            }
          };

          const onAnchorClick = (e: MouseEvent) => {
            if (isBlocked()) return;
            const target = e.target as HTMLElement | null;
            const anchor = target?.closest(
              "a[href]"
            ) as HTMLAnchorElement | null;
            if (!anchor) return;

            const rawHref = anchor.getAttribute("href") ?? "";
            const isSection6Link =
              rawHref === "#trial" ||
              rawHref === "/#trial" ||
              rawHref === "#fight-card" ||
              rawHref === "/#fight-card";

            const isUpperLink =
              rawHref === "#hero" ||
              rawHref === "/#hero" ||
              rawHref === "#tale-of-the-tape" ||
              rawHref === "/#tale-of-the-tape" ||
              rawHref === "#programs" ||
              rawHref === "/#programs" ||
              rawHref === "#first-class" ||
              rawHref === "/#first-class" ||
              rawHref === "#proof" ||
              rawHref === "/#proof" ||
              rawHref === "#reviews" ||
              rawHref === "/#reviews" ||
              rawHref === "#location" ||
              rawHref === "/#location" ||
              rawHref === "#location-map" ||
              rawHref === "/#location-map" ||
              rawHref === "#faq" ||
              rawHref === "/#faq";

            if (isSection6Link) {
              armAnchorBypass(2200);
              settleInsideImmediately(
                rawHref !== "#trial" && rawHref !== "/#trial"
              );
              return;
            }

            if (isUpperLink) {
              armAnchorBypass(2200);
              resetOutsideImmediately();
            }
          };

          const onLenisScrollTo = (event: Event) => {
            if (isInternalScrollDispatch) return;
            const detail = (
              event as CustomEvent<LenisScrollToDetail | undefined>
            ).detail;
            if (!detail || detail.target === undefined) return;

            const rawTarget = detail.target;
            const targetId =
              typeof rawTarget === "string"
                ? rawTarget
                : rawTarget instanceof HTMLElement
                  ? `#${rawTarget.id}`
                  : "";

            if (targetId === "#trial" || targetId === "#fight-card") {
              armAnchorBypass(2200);
              settleInsideImmediately(targetId !== "#trial");
            } else if (
              targetId === "#hero" ||
              targetId === "#tale-of-the-tape" ||
              targetId === "#programs" ||
              targetId === "#first-class" ||
              targetId === "#proof" ||
              targetId === "#reviews" ||
              targetId === "#location" ||
              targetId === "#location-map" ||
              targetId === "#faq"
            ) {
              armAnchorBypass(2200);
              resetOutsideImmediately();
            }
          };

          const onDimensionalLoopReset = () => {
            armAnchorBypass(1400);
            window.clearTimeout(returnFallbackTimer);
            lastScrollY = 0;
            resetOutsideImmediately();
          };

          window.addEventListener("wheel", onWheel, {
            passive: false,
            capture: true,
          });
          window.addEventListener("scroll", onWindowScroll, { passive: true });
          window.addEventListener("guts:lenis-scroll-to", onLenisScrollTo);
          window.addEventListener(
            "guts:dimensional-loop-reset",
            onDimensionalLoopReset
          );
          document.addEventListener("click", onAnchorClick, true);

          return () => {
            window.removeEventListener("wheel", onWheel, true);
            window.removeEventListener("scroll", onWindowScroll);
            window.removeEventListener("guts:lenis-scroll-to", onLenisScrollTo);
            window.removeEventListener(
              "guts:dimensional-loop-reset",
              onDimensionalLoopReset
            );
            document.removeEventListener("click", onAnchorClick, true);
          };
        }, sectionEl);

        return () => {
          window.clearTimeout(decayTimer);
          window.clearTimeout(portalDecayTimer);
          window.clearTimeout(anchorBypassTimer);
          window.clearTimeout(returnFallbackTimer);
          enterTl?.kill();
          reverseTl?.kill();
          scrollAlignTween?.kill();
          decayTween?.kill();
          portalDecayTween?.kill();
          gsap.set(sectionEl, { clearProps: "transform" });
          dispatchRiftCharge(0);
          if (showdownStateRef.current === "entering") {
            window.dispatchEvent(new CustomEvent("guts:lenis-start"));
          }
          showdownStateRef.current = "outside";
          ctx.revert();
        };
      }
    );

    // -------------------------------------------------------------------------
    // MOBILE (< 48rem) & REDUCED MOTION: Natural Scroll, Zero Trapping
    // -------------------------------------------------------------------------
    mm.add(
      "(max-width: 47.9375rem), (prefers-reduced-motion: reduce)",
      () => {
        showdownStateRef.current = "inside";
        if (curtainOverlayRef.current) {
          gsap.set(curtainOverlayRef.current, { autoAlpha: 0 });
        }
        if (fightCardStageRef.current) {
          gsap.set(fightCardStageRef.current, {
            scale: 1,
            y: 0,
            autoAlpha: 1,
            clearProps: "transform",
          });
        }

        const onDimensionalLoopReset = () => {
          if (portalProgressRef.current) {
            gsap.set(portalProgressRef.current, { scaleX: 0, force3D: true });
          }
        };

        window.addEventListener(
          "guts:dimensional-loop-reset",
          onDimensionalLoopReset
        );
        return () => {
          window.removeEventListener(
            "guts:dimensional-loop-reset",
            onDimensionalLoopReset
          );
        };
      }
    );

    return () => mm.revert();
  }, [isMounted, triggerDimensionalRift]);

  const arenaCurtainPortal = isMounted
    ? createPortal(
        <div
          ref={curtainOverlayRef}
          className="arena-curtain-overlay"
          aria-hidden="true"
        >
          {/* Left Armored Obsidian Arena Curtain */}
          <div
            ref={curtainLeftRef}
            className="arena-curtain-leaf arena-curtain-left"
          >
            <div className="arena-curtain-ribs" />
            <div className="arena-curtain-bevel arena-curtain-bevel-right" />
          </div>

          {/* Right Armored Obsidian Arena Curtain */}
          <div
            ref={curtainRightRef}
            className="arena-curtain-leaf arena-curtain-right"
          >
            <div className="arena-curtain-ribs" />
            <div className="arena-curtain-bevel arena-curtain-bevel-left" />
          </div>

          {/* Dual Diagonal Overhead Arena Spotlight Cones (Pure-GPU, Zero Blur) */}
          <div
            ref={beamLeftRef}
            className="arena-curtain-beam arena-curtain-beam-left"
          />
          <div
            ref={beamRightRef}
            className="arena-curtain-beam arena-curtain-beam-right"
          />

          {/* Center Vertical Fight Red Plasma Seam */}
          <div ref={curtainSeamRef} className="arena-curtain-seam">
            <span className="arena-curtain-seam-core" />
          </div>

          {/* Centered Main Event Championship Crest */}
          <div ref={curtainCrestRef} className="arena-curtain-crest">
            <span className="arena-curtain-eyebrow hud-tabular">
              ALL EXCUSES CLEARED // CHAMPA GALI
            </span>
            <span className="arena-curtain-headline">
              MAIN <span className="arena-curtain-accent">EVENT</span>
            </span>
            <span className="arena-curtain-sub hud-tabular">
              YOUR FIGHT CARD · ROUND ONE ON US
            </span>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <section
      ref={sectionRef}
      id="trial"
      aria-label="Your fight card, free trial booking, and club footer"
      className="final-showdown-section"
    >
      {/* Top Hard-Scroll Return Guard HUD (Desktop Only -> Section 5 #faq) */}
      <div className="final-return-guard" aria-hidden="true">
        <div className="final-return-bar-track">
          <div ref={returnBarRef} className="final-return-bar-fill" />
        </div>
        <div ref={returnPillRef} className="final-return-pill">
          <span className="final-return-pill-dot" />
          <span className="final-return-pill-text">
            HARD SCROLL UP · RETURN TO FAQ ↑
          </span>
        </div>
      </div>

      {/* Transition 5 — Main Event Arena Blackout & Dual Spotlight Curtain Portal */}
      {arenaCurtainPortal}

      {/* SECTION 6 PART A — "YOUR FIGHT CARD" Main-Event Finale (Obsidian) */}
      <div ref={fightCardStageRef} className="final-fight-card-stage">
        <YourFightCardStage />
      </div>

      {/* SECTION 6 PART B — Minimalist Footer + Bottom Dimensional Portal Threshold */}
      <SiteFooter
        portalProgressRef={portalProgressRef}
        onTriggerRift={triggerDimensionalRift}
      />
    </section>
  );
}
