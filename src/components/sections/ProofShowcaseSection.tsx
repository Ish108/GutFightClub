"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CylinderMediaGallery } from "@/components/proof/CylinderMediaGallery";
import { CoachesStrip } from "@/components/sections/CoachesStrip";
import { ReviewsStackSection } from "@/components/proof/ReviewsStackSection";
import { ExcuseEliminatorFaq } from "@/components/trial/ExcuseEliminatorFaq";
import { playSound } from "@/lib/soundManager";

const ChampaGaliMapSection = dynamic(
  () =>
    import("@/components/proof/ChampaGaliMapSection").then(
      (mod) => mod.ChampaGaliMapSection
    ),
  { ssr: false }
);

gsap.registerPlugin(ScrollTrigger);

const subscribeEmpty = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type ProofStageState = "outside" | "filming" | "inside";

interface LenisScrollToDetail {
  target: number | string | HTMLElement;
  offset?: number;
  duration?: number;
  immediate?: boolean;
  lock?: boolean;
  onComplete?: () => void;
}

const DEFAULT_RETURN_THRESHOLD = 420;
const MAX_SINGLE_TICK = 120;
const RETURN_DECAY_DELAY = 280;
const ARRIVAL_CUSHION = 280;

function readTokenNumber(tokenName: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function formatSmpte(elapsedMs: number): string {
  const totalFrames = Math.max(0, Math.floor((elapsedMs / 1000) * 24));
  const frames = totalFrames % 24;
  const totalSeconds = Math.floor(totalFrames / 24);
  const secs = totalSeconds % 60;
  const mins = Math.floor(totalSeconds / 60) % 60;
  const hrs = Math.floor(totalSeconds / 3600);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(
    secs
  ).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

export function ProofShowcaseSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const partAStageRef = useRef<HTMLDivElement | null>(null);

  // Transition 4 — Idea 3: Broadcast Monitor Pull-Out Into the Voku Deck Refs
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const stageBgRef = useRef<HTMLDivElement | null>(null);
  const monitorFrameRef = useRef<HTMLDivElement | null>(null);
  const monitorKickerRef = useRef<HTMLSpanElement | null>(null);
  const monitorTitleRef = useRef<HTMLParagraphElement | null>(null);
  const timecodeRef = useRef<HTMLSpanElement | null>(null);

  // Top Hard-Scroll Return Guard Refs
  const returnBarRef = useRef<HTMLDivElement | null>(null);
  const returnPillRef = useRef<HTMLDivElement | null>(null);

  // State machine ref (ZERO setState on scroll/wheel/RAF!)
  const proofStateRef = useRef<ProofStageState>("outside");

  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const isMounted = useSyncExternalStore(
    subscribeEmpty,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!isMounted) return;
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const mm = gsap.matchMedia();

    // -------------------------------------------------------------------------
    // DESKTOP (>= 48rem) + NO REDUCED MOTION:
    // State-Driven Optical UFC Replay Camera Dive + Hard-Scroll Return Guard
    // -------------------------------------------------------------------------
    mm.add(
      "(min-width: 48rem) and (prefers-reduced-motion: no-preference)",
      () => {
        const partAEl = partAStageRef.current;
        const overlayEl = overlayRef.current;
        const stageBgEl = stageBgRef.current;
        const monitorEl = monitorFrameRef.current;
        const monitorKickerEl = monitorKickerRef.current;
        const monitorTitleEl = monitorTitleRef.current;
        const timecodeEl = timecodeRef.current;
        const returnBarEl = returnBarRef.current;
        const returnPillEl = returnPillRef.current;

        const returnThreshold = readTokenNumber(
          "--proof-return-threshold",
          DEFAULT_RETURN_THRESHOLD
        );

        const dispatchVokuSpread = (spread: number, resetToCenter = false) => {
          window.dispatchEvent(
            new CustomEvent("guts:voku-spread", {
              detail: { spread, resetToCenter },
            })
          );
        };

        const measureCenterCardTarget = () => {
          const cardEl =
            sectionEl.querySelector<HTMLElement>('.voku-card[data-center="true"]') ??
            sectionEl.querySelector<HTMLElement>(".voku-card");
          const vw = Math.max(1, window.innerWidth);
          const vh = Math.max(1, window.innerHeight);
          if (!cardEl) {
            return { x: 0, y: 0, scaleX: 0.24, scaleY: 0.44 };
          }
          const r = cardEl.getBoundingClientRect();
          return {
            x: r.left + r.width * 0.5 - vw * 0.5,
            y: r.top + r.height * 0.5 - vh * 0.5,
            scaleX: Math.max(0.14, Math.min(0.55, r.width / vw)),
            scaleY: Math.max(0.24, Math.min(0.68, r.height / vh)),
          };
        };

        let entryTl: gsap.core.Timeline | null = null;
        let reverseTl: gsap.core.Timeline | null = null;
        let decayTween: gsap.core.Tween | null = null;
        let decayTimer = 0;
        let anchorBypassTimer = 0;
        let returnFallbackTimer = 0;
        let timecodeRaf = 0;

        let anchorBypass = false;
        let isInternalScrollDispatch = false;
        let returnAccum = 0;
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
          Math.min(window.innerHeight * 0.78, topbarH + 620);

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

        const stopTimecodeTicker = () => {
          if (timecodeRaf) {
            window.cancelAnimationFrame(timecodeRaf);
            timecodeRaf = 0;
          }
        };

        const startTimecodeTicker = (baseOffsetMs: number) => {
          stopTimecodeTicker();
          const startAt = performance.now();
          const tick = (now: number) => {
            if (timecodeEl) {
              timecodeEl.textContent = formatSmpte(
                baseOffsetMs + (now - startAt)
              );
            }
            timecodeRaf = window.requestAnimationFrame(tick);
          };
          timecodeRaf = window.requestAnimationFrame(tick);
        };

        const hideOverlayImmediately = () => {
          if (overlayEl) gsap.set(overlayEl, { autoAlpha: 0, force3D: true });
          if (stageBgEl) gsap.set(stageBgEl, { autoAlpha: 0, force3D: true });
          if (monitorEl) {
            gsap.set(monitorEl, {
              xPercent: -50,
              yPercent: -50,
              x: 0,
              y: 0,
              scaleX: 1,
              scaleY: 1,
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

        const settleInsideImmediately = (markBelowTop = false) => {
          entryTl?.kill();
          reverseTl?.kill();
          stopTimecodeTicker();
          proofStateRef.current = "inside";
          wasBelowTopBoundary = markBelowTop;
          arrivedTopAt = performance.now();
          setIsTransitioning(false);

          hideOverlayImmediately();

          dispatchVokuSpread(1, false);
          if (partAEl) {
            gsap.set(partAEl, {
              scale: 1,
              y: 0,
              autoAlpha: 1,
              clearProps: "transform",
            });
          }
        };

        const resetOutsideImmediately = () => {
          entryTl?.kill();
          reverseTl?.kill();
          stopTimecodeTicker();
          resetReturnGuard(true);

          proofStateRef.current = "outside";
          wasBelowTopBoundary = false;
          setIsTransitioning(false);
          hideOverlayImmediately();
          dispatchVokuSpread(1, false);

          if (partAEl) {
            gsap.set(partAEl, {
              scale: 1,
              y: 0,
              autoAlpha: 1,
              clearProps: "transform",
            });
          }
        };

        // =====================================================================
        // FORWARD IDEA 3: BROADCAST MONITOR PULL-OUT INTO THE VOKU DECK (1.16s)
        // =====================================================================
        const enterProofReplay = () => {
          if (
            proofStateRef.current !== "outside" ||
            anchorBypass ||
            isBlocked()
          ) {
            return;
          }

          proofStateRef.current = "filming";
          playSound("t4-deck-fan");
          resetReturnGuard(true);
          entryTl?.kill();
          reverseTl?.kill();

          // Pause Voku conveyor during pull-out + lock Lenis
          setIsTransitioning(true);
          window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

          if (monitorKickerEl) {
            monitorKickerEl.textContent = "ROUND 04 // 60:00 · FINAL BELL";
          }
          if (monitorTitleEl) {
            monitorTitleEl.textContent = "CONDITIONING & COOLDOWN";
          }
          startTimecodeTicker(60 * 60 * 1000);

          // Tuck flanking Voku cards tightly behind REEL 01 dead-center
          dispatchVokuSpread(0, true);

          // Snap #proof cleanly flush beneath Topbar behind the opaque Obsidian stage backdrop
          const alignedTop = getAlignedSectionTop();
          window.scrollTo({
            top: alignedTop,
            left: 0,
            behavior: "instant" as ScrollBehavior,
          });
          dispatchInternalLenisScrollTo({
            target: alignedTop,
            immediate: true,
          });

          // Measure exact pixel geometry of the live center Voku card for pixel-accurate landing!
          const targetCard = measureCenterCardTarget();
          const spreadProxy = { val: 0 };

          const tl = gsap.timeline({
            defaults: { force3D: true },
            onComplete: () => {
              stopTimecodeTicker();
              hideOverlayImmediately();
              dispatchVokuSpread(1, false);
              const finalTop = getAlignedSectionTop();
              proofStateRef.current = "inside";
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

              setIsTransitioning(false);
              window.dispatchEvent(new CustomEvent("guts:lenis-start"));
            },
          });

          if (overlayEl) {
            tl.set(overlayEl, { autoAlpha: 1 }, 0);
          }

          // 1. Solid Obsidian stage backdrop locks behind the shrinking monitor, then dissolves cleanly
          if (stageBgEl) {
            tl.fromTo(
              stageBgEl,
              { autoAlpha: 1 },
              { autoAlpha: 0, duration: 0.42, ease: "power2.out" },
              0.38
            );
          }

          // 2. Broadcast Monitor pulls smoothly backward (1.0 -> exact center Voku card box!)
          if (monitorEl) {
            tl.fromTo(
              monitorEl,
              {
                xPercent: -50,
                yPercent: -50,
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                autoAlpha: 0.96,
                transformOrigin: "50% 50%",
              },
              {
                xPercent: -50,
                yPercent: -50,
                x: targetCard.x,
                y: targetCard.y,
                scaleX: targetCard.scaleX,
                scaleY: targetCard.scaleY,
                autoAlpha: 1,
                duration: 0.62,
                ease: "power3.inOut",
              },
              0.04
            ).to(
              monitorEl,
              {
                autoAlpha: 0,
                duration: 0.24,
                ease: "power2.out",
              },
              0.68
            );
          }

          // 3. Flanking Voku Stepped Z-Depth Proof cards fan smoothly outward from behind the landed card!
          tl.to(
            spreadProxy,
            {
              val: 1,
              duration: 0.64,
              ease: "power3.out",
              onUpdate: () => {
                dispatchVokuSpread(spreadProxy.val, false);
              },
            },
            0.5
          );

          if (overlayEl) {
            tl.set(overlayEl, { autoAlpha: 0 }, 1.16);
          }

          entryTl = tl;
        };

        // =====================================================================
        // REVERSE IDEA 3: DECK TUCK & ZOOM BACK INTO SECTION 4 ROUND 4 (60:00)
        // =====================================================================
        const triggerReturnToCage = () => {
          if (proofStateRef.current === "filming") return;
          proofStateRef.current = "filming";
          playSound("t4-deck-fan", { volumeScale: 0.7 });
          resetReturnGuard(false);
          entryTl?.kill();
          reverseTl?.kill();
          setIsTransitioning(true);

          window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

          if (monitorKickerEl) {
            monitorKickerEl.textContent = "RETURNING TO CAGE // ROUND 04";
          }
          if (monitorTitleEl) {
            monitorTitleEl.textContent = "60:00 · FINAL BELL";
          }
          startTimecodeTicker(60 * 60 * 1000);

          const finishReturn = (() => {
            let done = false;
            return () => {
              if (done) return;
              done = true;
              window.clearTimeout(returnFallbackTimer);
              stopTimecodeTicker();
              hideOverlayImmediately();
              dispatchVokuSpread(1, false);

              proofStateRef.current = "outside";
              wasBelowTopBoundary = false;
              lastScrollY = window.scrollY;
              setIsTransitioning(false);
              window.dispatchEvent(new CustomEvent("guts:lenis-start"));
            };
          })();

          const targetCard = measureCenterCardTarget();
          const spreadProxy = { val: 1 };

          const tl = gsap.timeline({
            defaults: { force3D: true },
            onComplete: () => {
              // Notify Section 4 so it lands cleanly on Round 4 (60:00) with gate open
              window.dispatchEvent(new CustomEvent("guts:replay-return-to-cage"));

              const topbarH = getTopbarOffset();
              const cageEl = document.querySelector<HTMLElement>("#first-class");
              const targetY = cageEl
                ? Math.max(
                    0,
                    Math.round(
                      cageEl.getBoundingClientRect().top +
                        window.scrollY -
                        topbarH
                    )
                  )
                : Math.max(0, window.scrollY - window.innerHeight);

              window.scrollTo({
                top: targetY,
                left: 0,
                behavior: "instant" as ScrollBehavior,
              });
              dispatchInternalLenisScrollTo({
                target: targetY,
                immediate: true,
              });

              window.clearTimeout(returnFallbackTimer);
              returnFallbackTimer = window.setTimeout(finishReturn, 600);

              // Dissolve cleanly into live Section 4 Round 4
              const fadeTl = gsap.timeline({
                defaults: { force3D: true },
                onComplete: finishReturn,
              });
              if (monitorEl) {
                fadeTl.to(
                  monitorEl,
                  { autoAlpha: 0, duration: 0.24, ease: "power2.out" },
                  0
                );
              }
              if (stageBgEl) {
                fadeTl.to(
                  stageBgEl,
                  { autoAlpha: 0, duration: 0.24, ease: "power2.out" },
                  0
                );
              }
              reverseTl = fadeTl;
            },
          });

          if (overlayEl) tl.set(overlayEl, { autoAlpha: 1 }, 0);

          // 1. Flanking Voku cards smoothly tuck inward behind center card
          tl.to(
            spreadProxy,
            {
              val: 0,
              duration: 0.34,
              ease: "power2.inOut",
              onUpdate: () => {
                dispatchVokuSpread(spreadProxy.val, false);
              },
            },
            0
          );

          if (stageBgEl) {
            tl.fromTo(
              stageBgEl,
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: 0.32, ease: "power2.in" },
              0.16
            );
          }

          // 2. Center card locks & zooms smoothly back to full-screen Round 4 monitor!
          if (monitorEl) {
            tl.fromTo(
              monitorEl,
              {
                xPercent: -50,
                yPercent: -50,
                x: targetCard.x,
                y: targetCard.y,
                scaleX: targetCard.scaleX,
                scaleY: targetCard.scaleY,
                autoAlpha: 0,
                transformOrigin: "50% 50%",
              },
              {
                xPercent: -50,
                yPercent: -50,
                x: targetCard.x,
                y: targetCard.y,
                scaleX: targetCard.scaleX,
                scaleY: targetCard.scaleY,
                autoAlpha: 1,
                duration: 0.18,
                ease: "power2.out",
              },
              0.08
            ).to(
              monitorEl,
              {
                xPercent: -50,
                yPercent: -50,
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                duration: 0.5,
                ease: "power3.inOut",
              },
              0.24
            );
          }

          reverseTl = tl;
        };

        const ctx = gsap.context(() => {
          hideOverlayImmediately();
          resetReturnGuard(true);

          const initialRect = sectionEl.getBoundingClientRect();
          const initialTopbarH = getTopbarOffset();

          if (initialRect.top <= initialTopbarH + 40) {
            settleInsideImmediately(initialRect.top < initialTopbarH - 8);
          } else {
            proofStateRef.current = "outside";
            wasBelowTopBoundary = false;
            dispatchVokuSpread(1, false);
            if (partAEl) {
              gsap.set(partAEl, {
                scale: 1,
                y: 0,
                autoAlpha: 1,
                clearProps: "transform",
              });
            }
          }

          const normalizeWheelDeltaY = (e: WheelEvent) => {
            if (e.deltaMode === 1) return e.deltaY * 34;
            if (e.deltaMode === 2) return e.deltaY * 300;
            return e.deltaY;
          };

          const onWheel = (e: WheelEvent) => {
            if (isBlocked()) return;

            if (proofStateRef.current === "filming") {
              e.preventDefault();
              e.stopPropagation();
              return;
            }

            if (anchorBypass) return;

            const deltaY = normalizeWheelDeltaY(e);
            if (Math.abs(deltaY) < 0.5) return;

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            // 1. Approaching #proof from Section 4 Round 4 (60:00) -> active optical replay dive!
            if (proofStateRef.current === "outside") {
              if (
                deltaY > 8 &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 120
              ) {
                e.preventDefault();
                e.stopPropagation();
                enterProofReplay();
              }
              return;
            }

            // 2. Inside #proof: check if aligned at top boundary for Hard-Scroll Return Guard
            const isAlignedAtTop = Math.abs(rect.top - topbarH) <= 28;
            if (!isAlignedAtTop) {
              if (deltaY > 0 && returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            // Downward scroll from top of #proof -> free natural scroll through Parts A, B, C
            if (deltaY > 0) {
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            // Upward scroll at top of #proof (deltaY < 0) -> Hard-Scroll Return Guard (>= 420px)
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
              triggerReturnToCage();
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
              proofStateRef.current === "filming" ||
              anchorBypass
            ) {
              return;
            }

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            if (proofStateRef.current === "outside") {
              if (
                scrollingDown &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 120
              ) {
                enterProofReplay();
              } else if (rect.bottom <= topbarH + 120) {
                settleInsideImmediately(true);
              }
              return;
            }

            // proofStateRef.current === "inside"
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
            const isSettleLink =
              rawHref === "#proof" ||
              rawHref === "/#proof" ||
              rawHref === "#reviews" ||
              rawHref === "/#reviews" ||
              rawHref === "#location" ||
              rawHref === "/#location" ||
              rawHref === "#location-map" ||
              rawHref === "/#location-map" ||
              rawHref === "#trial" ||
              rawHref === "/#trial" ||
              rawHref === "#faq" ||
              rawHref === "/#faq" ||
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
              rawHref === "/#first-class";

            if (isSettleLink) {
              armAnchorBypass(2200);
              resetReturnGuard(true);
              const isBelowProof =
                rawHref !== "#proof" && rawHref !== "/#proof";
              settleInsideImmediately(isBelowProof);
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

            if (
              targetId === "#hero" ||
              targetId === "#tale-of-the-tape" ||
              targetId === "#programs" ||
              targetId === "#first-class"
            ) {
              armAnchorBypass(2200);
              resetOutsideImmediately();
            } else if (
              targetId === "#proof" ||
              targetId === "#reviews" ||
              targetId === "#location" ||
              targetId === "#location-map" ||
              targetId === "#trial" ||
              targetId === "#faq" ||
              targetId === "#fight-card"
            ) {
              armAnchorBypass(2200);
              resetReturnGuard(true);
              settleInsideImmediately(targetId !== "#proof");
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
          window.clearTimeout(anchorBypassTimer);
          window.clearTimeout(returnFallbackTimer);
          stopTimecodeTicker();
          entryTl?.kill();
          reverseTl?.kill();
          decayTween?.kill();
          if (proofStateRef.current === "filming") {
            window.dispatchEvent(new CustomEvent("guts:lenis-start"));
          }
          proofStateRef.current = "outside";
          setIsTransitioning(false);
          ctx.revert();
        };
      }
    );

    // -------------------------------------------------------------------------
    // MOBILE (< 48rem) & REDUCED MOTION: Settled Immediately, Zero Trapping
    // -------------------------------------------------------------------------
    mm.add(
      "(max-width: 47.9375rem), (prefers-reduced-motion: reduce)",
      () => {
        proofStateRef.current = "inside";
        if (partAStageRef.current) {
          gsap.set(partAStageRef.current, {
            scale: 1,
            y: 0,
            autoAlpha: 1,
            clearProps: "transform",
          });
        }
        if (overlayRef.current) {
          gsap.set(overlayRef.current, { autoAlpha: 0 });
        }
        setIsTransitioning(false);
        return undefined;
      }
    );

    return () => mm.revert();
  }, [isMounted]);

  const replayCinemaPortal = isMounted
    ? createPortal(
        <div
          ref={overlayRef}
          className="replay-cinema-overlay"
          aria-hidden="true"
        >
          {/* Solid Obsidian Stage Backing (dissolves cleanly as monitor shrinks into center Voku card) */}
          <div ref={stageBgRef} className="pullout-stage-bg" />

          {/* Broadcast Monitor Frame pulling smoothly backward into the center Voku card slot */}
          <div ref={monitorFrameRef} className="pullout-monitor-frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/videos/training-poster.jpg"
              alt=""
              className="pullout-monitor-img"
            />
            <div className="pullout-monitor-scrim" />
            <div className="pullout-monitor-hud">
              <div className="pullout-monitor-top">
                <div className="replay-vf-rec-strip">
                  <span className="replay-rec-dot" />
                  <span className="replay-vf-label">
                    LIVE FEED // CHAMPA GALI MATS
                  </span>
                </div>
                <span ref={timecodeRef} className="replay-vf-timecode hud-tabular">
                  01:00:00:00
                </span>
              </div>

              <div className="pullout-monitor-bottom">
                <span ref={monitorKickerRef} className="pullout-monitor-kicker">
                  ROUND 04 // 60:00 · FINAL BELL
                </span>
                <p ref={monitorTitleRef} className="pullout-monitor-title">
                  CONDITIONING &amp; COOLDOWN
                </p>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <section
      ref={sectionRef}
      id="proof"
      aria-label="Proof, verified member reviews, Champa Gali location, and frequently asked questions"
      className="proof-showcase-section"
    >
      {/* Top Hard-Scroll Return Guard HUD (Desktop Only, rewind to Cage Round 4) */}
      <div className="proof-return-guard" aria-hidden="true">
        <div className="proof-return-bar-track">
          <div ref={returnBarRef} className="proof-return-bar-fill" />
        </div>
        <div ref={returnPillRef} className="proof-return-pill">
          <span className="proof-return-pill-dot" />
          <span className="proof-return-pill-text">
            HARD SCROLL UP TO REWIND TO ROUND 04 (60:00) ↑
          </span>
        </div>
      </div>

      {/* Transition 4 Fixed 2.39:1 Anamorphic Letterbox, Optical Reticle & Documentary Viewfinder (Portaled to document.body) */}
      {replayCinemaPortal}

      {/* PART A — Stepped Z-Depth Media Reel (Obsidian) */}
      <div ref={partAStageRef} className="proof-part-a-stage">
        <CylinderMediaGallery isExternalPause={isTransitioning} />
      </div>

      {/* COACHES CORNER — Real Co-Founders & Coaching Promise (Obsidian) */}
      <CoachesStrip />

      {/* PART B — Stepped Z-Depth 5.0★ Member Reviews Stack (Warm Canvas) */}
      <ReviewsStackSection />

      {/* PART C — New Delhi -> Champa Gali Interactive 3D Map (Obsidian) */}
      <div id="location" className="proof-location-anchor">
        <ChampaGaliMapSection />
      </div>

      {/* PART D — "Every Excuse, Answered" FAQ Excuse Eliminator (Warm Canvas — unified in Section 5) */}
      <ExcuseEliminatorFaq />
    </section>
  );
}
