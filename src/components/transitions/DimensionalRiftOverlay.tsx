"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

type OverlayMode = "idle" | "charging" | "breaching";
type BreachStage = "seal" | "settle" | "split";

interface RiftChargeDetail {
  charge?: number;
}

const SEAL_DURATION_SEC = 0.38;
const SETTLE_MIN_FRAMES = 5;
const SETTLE_MIN_SEC = 0.22;
const SPLIT_DURATION_SEC = 0.68;

const subscribeEmpty = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function DimensionalRiftOverlay() {
  const isMounted = useSyncExternalStore(
    subscribeEmpty,
    getClientSnapshot,
    getServerSnapshot
  );

  // Zero React setState during scroll or breach — everything mutates DOM refs directly!
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const topShutterRef = useRef<HTMLDivElement | null>(null);
  const bottomShutterRef = useRef<HTMLDivElement | null>(null);
  const beamAuraRef = useRef<HTMLDivElement | null>(null);
  const beamCoreRef = useRef<HTMLDivElement | null>(null);
  const starRef = useRef<HTMLDivElement | null>(null);
  const reducedVeilRef = useRef<HTMLDivElement | null>(null);
  const hudRef = useRef<HTMLDivElement | null>(null);
  const hudKickerRef = useRef<HTMLSpanElement | null>(null);
  const hudPctRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!isMounted) return;

    let isUnmounted = false;
    let mode: OverlayMode = "idle";
    let breachStage: BreachStage = "seal";
    let stageElapsed = 0;
    let settleFrames = 0;
    let singularityFired = false;

    let targetCharge = 0;
    let displayCharge = 0;
    let startChargeAtBreach = 0;

    let rafId = 0;
    let lastNow = 0;
    let reducedTl: gsap.core.Timeline | null = null;

    let lastHudPct = -1;
    let lastHudKicker = "";

    const setPhaseAttr = (nextMode: OverlayMode) => {
      mode = nextMode;
      if (overlayRef.current) {
        overlayRef.current.dataset.riftPhase = nextMode;
      }
    };

    const setHudVisual = (opacity: number, offsetPct: number) => {
      const hudEl = hudRef.current;
      if (!hudEl) return;
      const clampedOp = clamp01(opacity);
      hudEl.style.opacity = clampedOp.toFixed(3);
      hudEl.style.visibility = clampedOp > 0.005 ? "visible" : "hidden";
      hudEl.style.transform = `translate3d(-50%, ${offsetPct.toFixed(1)}%, 0)`;
    };

    const setHudText = (kicker: string, pctLabel: string, pctValue: number) => {
      if (hudKickerRef.current && lastHudKicker !== kicker) {
        lastHudKicker = kicker;
        hudKickerRef.current.textContent = kicker;
      }
      if (hudPctRef.current && lastHudPct !== pctValue) {
        lastHudPct = pctValue;
        hudPctRef.current.textContent = pctLabel;
      }
    };

    const applyHorizonVisuals = (
      topY: number,
      bottomY: number,
      beamScaleX: number,
      beamOp: number,
      starScale: number,
      starOp: number
    ) => {
      if (topShutterRef.current) {
        topShutterRef.current.style.transform = `translate3d(0, ${topY.toFixed(3)}%, 0)`;
      }
      if (bottomShutterRef.current) {
        bottomShutterRef.current.style.transform = `translate3d(0, ${bottomY.toFixed(3)}%, 0)`;
      }
      if (beamAuraRef.current) {
        beamAuraRef.current.style.opacity = clamp01(beamOp * 0.72).toFixed(4);
        beamAuraRef.current.style.transform = `translate3d(-50%, -50%, 0) scaleX(${Math.max(0.001, beamScaleX).toFixed(4)})`;
      }
      if (beamCoreRef.current) {
        beamCoreRef.current.style.opacity = clamp01(beamOp).toFixed(4);
        beamCoreRef.current.style.transform = `translate3d(-50%, -50%, 0) scaleX(${Math.max(0.001, beamScaleX).toFixed(4)})`;
      }
      if (starRef.current) {
        starRef.current.style.opacity = clamp01(starOp).toFixed(4);
        starRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${Math.max(0.01, starScale).toFixed(4)})`;
      }
    };

    const swallowInput = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const attachInputLock = () => {
      window.addEventListener("wheel", swallowInput, {
        passive: false,
        capture: true,
      });
      window.addEventListener("touchmove", swallowInput, {
        passive: false,
        capture: true,
      });
    };

    const detachInputLock = () => {
      window.removeEventListener("wheel", swallowInput, true);
      window.removeEventListener("touchmove", swallowInput, true);
    };

    const stopRaf = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastNow = 0;
    };

    const fireSingularityReset = () => {
      if (singularityFired) return;
      singularityFired = true;

      // 1. Silently reset Sections 1-6 while pitch-black shutters are 100% sealed
      //    (Hero stays paused via "diving" state until split completes!)
      window.dispatchEvent(new CustomEvent("guts:dimensional-loop-reset"));

      // 2. Snap instantaneously to y = 0 behind sealed horizon shutters
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "instant" as ScrollBehavior,
      });
      window.dispatchEvent(
        new CustomEvent("guts:lenis-scroll-to", {
          detail: { target: 0, immediate: true },
        })
      );

      // 3. Flip Whisper HUD via DOM refs (zero React re-renders)
      setHudText("DIMENSION 01 LOCKED // CHAMPA GALI ARENA", "01", 1);
    };

    const finishBreach = () => {
      stopRaf();
      fireSingularityReset();
      detachInputLock();

      applyHorizonVisuals(-104, 104, 0.001, 0, 0.1, 0);
      setHudVisual(0, 16);
      setPhaseAttr("idle");

      targetCharge = 0;
      displayCharge = 0;
      delete document.documentElement.dataset.dimensionalRiftActive;

      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "instant" as ScrollBehavior,
      });

      // Wake Hero WebGL & ArenaFlashes AFTER the horizon shutters have parted cleanly!
      window.dispatchEvent(new CustomEvent("guts:dimensional-emergence-complete"));
      window.dispatchEvent(
        new CustomEvent("guts:lenis-start", { detail: { resetTop: true } })
      );

      // Defer ScrollTrigger.refresh() inside double RAF so zero visual frames drop
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (!isUnmounted) {
            ScrollTrigger.refresh();
          }
        });
      });
    };

    const tick = (now: number) => {
      if (isUnmounted) return;
      if (lastNow === 0) {
        lastNow = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Strictly clamp dt <= 24ms per painted frame so animation NEVER skips or teleports
      const dt = Math.min(0.024, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      if (mode === "charging") {
        const lerpFactor = 1 - Math.pow(1 - 0.16, dt * 60);
        displayCharge += (targetCharge - displayCharge) * lerpFactor;

        if (targetCharge <= 0.005 && displayCharge < 0.004) {
          displayCharge = 0;
          applyHorizonVisuals(-104, 104, 0.001, 0, 0.1, 0);
          setHudVisual(0, 16);
          setPhaseAttr("idle");
          stopRaf();
          return;
        }

        const smoothCharge = smoothstep(0.0, 1.0, displayCharge);
        const topY = -104 + smoothCharge * 96; // Glides inward from -104% -> -8%
        const botY = 104 - smoothCharge * 96;  // Glides inward from +104% -> +8%
        const beamOp = smoothstep(0.04, 0.72, displayCharge);
        const beamScaleX = 0.12 + smoothCharge * 0.88;
        const starScale = 0.25 + displayCharge * 0.72;

        applyHorizonVisuals(topY, botY, beamScaleX, beamOp, starScale, beamOp);

        const hudAlpha = smoothstep(0.08, 0.24, displayCharge);
        const pctInt = Math.min(100, Math.round(displayCharge * 100));
        setHudText(
          "DIMENSIONAL PULL // KEEP SCROLLING TO OPEN PORTAL",
          `${String(pctInt).padStart(2, "0")}%`,
          pctInt
        );
        setHudVisual(hudAlpha, (1 - hudAlpha) * 16);
      } else if (mode === "breaching") {
        stageElapsed += dt;

        if (breachStage === "seal") {
          // STAGE 1 (0.38s): Shutters seal flush (0%/0%), horizontal beam pinches cleanly into center star
          const t = clamp01(stageElapsed / SEAL_DURATION_SEC);
          const easeOutCubic = 1 - Math.pow(1 - t, 3);
          const startShutterOffset = (1 - smoothstep(0, 1, startChargeAtBreach)) * 96 + 8;

          const topY = -startShutterOffset * (1 - easeOutCubic);
          const botY = startShutterOffset * (1 - easeOutCubic);

          const expandT = startChargeAtBreach < 0.4 ? smoothstep(0, 0.34, t) : 1;
          const collapseRaw = clamp01((t - 0.32) / 0.68);
          const collapseEase = collapseRaw * collapseRaw;
          const beamScaleX = Math.max(
            0.025,
            (0.14 + expandT * 0.86) * (1 - collapseEase * 0.975)
          );
          const beamOp = Math.min(
            1,
            Math.max(startChargeAtBreach, smoothstep(0, 0.22, t))
          );
          const starScale = 0.55 + expandT * 0.35 + collapseEase * 0.48;

          applyHorizonVisuals(topY, botY, beamScaleX, beamOp, starScale, beamOp);
          setHudVisual(smoothstep(0, 0.2, t), (1 - smoothstep(0, 0.2, t)) * 10);

          if (t >= 1) {
            applyHorizonVisuals(0, 0, 0.025, 1, 1.38, 1);
            fireSingularityReset();
            breachStage = "settle";
            stageElapsed = 0;
            settleFrames = 0;
            // Reset frame clock so synchronous reset cost never bleeds into dt!
            lastNow = 0;
          }
        } else if (breachStage === "settle") {
          // STAGE 2 (0.22s, min 5 frames): Sealed blackness while Hero settles; center star unfurls horizon line
          settleFrames += 1;
          const t = clamp01(stageElapsed / SETTLE_MIN_SEC);
          const unfurlEase = 1 - Math.pow(1 - t, 3);
          const beamScaleX = 0.025 + unfurlEase * 0.975;
          const starScale = 1.38 - t * 0.24;

          applyHorizonVisuals(0, 0, beamScaleX, 1, starScale, 1);
          setHudVisual(1, 0);

          if (settleFrames >= SETTLE_MIN_FRAMES && stageElapsed >= SETTLE_MIN_SEC) {
            breachStage = "split";
            stageElapsed = 0;
          }
        } else {
          // STAGE 3 (0.68s): Seamless 120fps easeInOutCubic shutter split unveiling Section 1 Hero!
          const t = clamp01(stageElapsed / SPLIT_DURATION_SEC);
          const easeInOutCubic =
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

          const topY = -104 * easeInOutCubic;
          const botY = 104 * easeInOutCubic;
          const seamFade = 1 - smoothstep(0.0, 0.55, t);

          applyHorizonVisuals(topY, botY, 1, seamFade, 1.14 + easeInOutCubic * 0.3, seamFade);

          const hudOut = 1 - smoothstep(0.0, 0.35, t);
          setHudVisual(hudOut, (1 - hudOut) * -10);

          if (t >= 1) {
            finishBreach();
            return;
          }
        }
      } else {
        stopRaf();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const ensureRafRunning = () => {
      if (!rafId) {
        lastNow = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleRiftCharge = (event: Event) => {
      if (mode === "breaching") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const detail = (event as CustomEvent<RiftChargeDetail | undefined>).detail;
      const incoming =
        detail && typeof detail.charge === "number" && Number.isFinite(detail.charge)
          ? clamp01(detail.charge)
          : 0;

      targetCharge = incoming;

      if (incoming > 0.005) {
        if (mode === "idle") {
          setPhaseAttr("charging");
        }
        ensureRafRunning();
      }
    };

    const handleTriggerRift = () => {
      if (mode === "breaching") return;

      reducedTl?.kill();
      reducedTl = null;
      stopRaf();

      document.documentElement.dataset.dimensionalRiftActive = "true";
      window.dispatchEvent(new CustomEvent("guts:lenis-stop"));
      attachInputLock();

      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (prefersReduced) {
        setPhaseAttr("breaching");
        setHudVisual(0, 0);
        const veilEl = reducedVeilRef.current;
        singularityFired = false;

        if (veilEl) {
          reducedTl = gsap
            .timeline({
              defaults: { force3D: true },
              onComplete: () => {
                gsap.set(veilEl, { autoAlpha: 0 });
                finishBreach();
              },
            })
            .fromTo(
              veilEl,
              { autoAlpha: 0 },
              {
                autoAlpha: 1,
                duration: 0.16,
                ease: "power2.out",
                onComplete: fireSingularityReset,
              },
              0
            )
            .to(
              veilEl,
              { autoAlpha: 0, duration: 0.2, ease: "power2.out" },
              0.16
            );
        } else {
          fireSingularityReset();
          finishBreach();
        }
        return;
      }

      startChargeAtBreach = displayCharge;
      singularityFired = false;
      breachStage = "seal";
      stageElapsed = 0;
      settleFrames = 0;

      setHudText("DIMENSIONAL RIFT // ENTERING DIMENSION 01", "100%", 100);
      setPhaseAttr("breaching");
      ensureRafRunning();
    };

    window.addEventListener("guts:rift-charge", handleRiftCharge);
    window.addEventListener("guts:trigger-dimensional-rift", handleTriggerRift);

    return () => {
      isUnmounted = true;
      stopRaf();
      reducedTl?.kill();
      detachInputLock();
      window.removeEventListener("guts:rift-charge", handleRiftCharge);
      window.removeEventListener(
        "guts:trigger-dimensional-rift",
        handleTriggerRift
      );
      if (document.documentElement.dataset.dimensionalRiftActive === "true") {
        delete document.documentElement.dataset.dimensionalRiftActive;
        window.dispatchEvent(
          new CustomEvent("guts:lenis-start", { detail: { resetTop: true } })
        );
      }
    };
  }, [isMounted]);

  if (!isMounted || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={overlayRef}
      className="rift-overlay"
      data-rift-phase="idle"
      role="status"
      aria-live="polite"
      aria-label="Dimensional horizon transition returning to Round 01"
    >
      {/* Zero-Blend Opaque Hardware-Composited Horizon Shutters & Equator Light Beam */}
      <div ref={topShutterRef} className="rift-shutter-top" aria-hidden="true" />
      <div
        ref={bottomShutterRef}
        className="rift-shutter-bottom"
        aria-hidden="true"
      />
      <div ref={beamAuraRef} className="rift-beam-aura" aria-hidden="true" />
      <div ref={beamCoreRef} className="rift-beam-core" aria-hidden="true" />
      <div ref={starRef} className="rift-star-core" aria-hidden="true" />

      {/* Reduced-Motion Clean Obsidian Crossfade Veil */}
      <div
        ref={reducedVeilRef}
        className="rift-reduced-veil"
        aria-hidden="true"
      />

      {/* Minimal Center-Bottom Whisper HUD */}
      <div ref={hudRef} className="rift-hud" aria-hidden="true">
        <span className="rift-hud-dot" />
        <span ref={hudKickerRef} className="rift-hud-kicker hud-tabular">
          DIMENSIONAL PULL // KEEP SCROLLING TO OPEN PORTAL
        </span>
        <span ref={hudPctRef} className="rift-hud-pct hud-tabular">
          00%
        </span>
      </div>
    </div>,
    document.body
  );
}
