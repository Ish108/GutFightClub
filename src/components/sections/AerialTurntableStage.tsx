"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronLeft, ChevronRight, Crosshair } from "lucide-react";
import {
  AERIAL_STAGE_COPY,
  FIGHT_PROGRAMS,
  type FightProgram,
} from "@/data/programs";
import {
  VerticalBurnTear,
  type VerticalBurnMode,
} from "@/components/turntable/VerticalBurnTear";
import { SportDimensionView } from "@/components/turntable/SportDimensionView";

gsap.registerPlugin(ScrollTrigger);

type OrbitSlot = "front" | "right" | "back" | "left";
type AerialStageState = "standby" | "transitioning" | "section3";

const DESKTOP_DRAG_SENSITIVITY = 0.28; // deg per horizontal drag unit
const MOBILE_DRAG_SENSITIVITY = 0.42;
const DRAG_AXIS_LOCK_DELTA = 6;
const DRAG_CLICK_CANCEL_DELTA = 8;

// Gentle continuous live orbital rotation (~0.16 rad/s ≈ 9.17 deg/s)
const AUTO_ORBIT_RAD_PER_SEC = 0.16;
const AUTO_ORBIT_DEG_PER_SEC = (AUTO_ORBIT_RAD_PER_SEC * 180) / Math.PI;
const AUTO_ORBIT_SETTLE_MS = 2200;

function getOrbitSlot(cardIndex: number, activeIndex: number, total: number): OrbitSlot {
  const rel = (cardIndex - activeIndex + total) % total;
  if (rel === 0) return "front";
  if (rel === 1) return "right";
  if (rel === 2) return "back";
  return "left";
}

function formatAltitude(meters: number): string {
  return `ALT ${String(Math.max(0, Math.round(meters))).padStart(3, "0")}M`;
}

export function AerialTurntableStage() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [inspectedProgram, setInspectedProgram] = useState<FightProgram | null>(
    null
  );
  const [tearMode, setTearMode] = useState<VerticalBurnMode>(null);

  // Stage & Motion DOM Refs (Zero setState on wheel/scroll/pointermove/RAF!)
  const sectionRef = useRef<HTMLElement | null>(null);
  const crosshairAxesRef = useRef<HTMLDivElement | null>(null);
  const aerialHudRef = useRef<HTMLDivElement | null>(null);
  const altitudeRef = useRef<HTMLSpanElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const metricProbeRef = useRef<HTMLSpanElement | null>(null);
  const discRef = useRef<HTMLDivElement | null>(null);
  const rotorRef = useRef<SVGGElement | null>(null);
  const cardOrbitRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const navPrevRef = useRef<HTMLButtonElement | null>(null);
  const navNextRef = useRef<HTMLButtonElement | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const telemetryRef = useRef<HTMLDivElement | null>(null);
  const returnBarRef = useRef<HTMLDivElement | null>(null);
  const returnPillRef = useRef<HTMLDivElement | null>(null);

  // Accessible Focus & Sport Dimension State Refs
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const inspectedProgramRef = useRef<FightProgram | null>(null);
  const tearModeRef = useRef<VerticalBurnMode>(null);
  const isDimensionActiveRef = useRef<boolean>(false);
  const pendingTrialScrollRef = useRef<boolean>(false);

  // Transition 2 State Machine Ref
  const stageStateRef = useRef<AerialStageState>("standby");

  // Continuous 3D Orbital Turntable Physics Refs
  const activeIndexRef = useRef<number>(0);
  const orbitAngleRef = useRef<number>(0);
  const targetSlotRef = useRef<number>(0);
  const dragAngleOffsetRef = useRef<number>(0);
  const aerialRotorOffsetRef = useRef<number>(0);
  const orbitTweenRef = useRef<gsap.core.Tween | null>(null);
  const orbitMetricsRef = useRef({
    radiusX: 220,
    liftY: 48,
    isDesktop: true,
    isReducedMotion: false,
  });

  // Live Auto-Orbit RAF Control Refs
  const isInViewRef = useRef<boolean>(false);
  const hoveredItemIdRef = useRef<string | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const autoPauseUntilRef = useRef<number>(0);
  const autoOrbitRafRef = useRef<number>(0);
  const autoOrbitLastTimeRef = useRef<number>(0);

  // Pointer Drag Physics Refs (Zero React setState during drag!)
  const dragPointerIdRef = useRef<number | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragLastXRef = useRef<number>(0);
  const dragLastTimeRef = useRef<number>(0);
  const dragVelocityRef = useRef<number>(0);
  const dragAxisRef = useRef<"x" | "y" | null>(null);
  const dragConsumedRef = useRef<boolean>(false);
  const hasPointerCaptureRef = useRef<boolean>(false);

  const totalPrograms = FIGHT_PROGRAMS.length;
  const activeProgram = FIGHT_PROGRAMS[activeIndex] ?? FIGHT_PROGRAMS[0];

  // =========================================================================
  // CONTINUOUS 3D ORBITAL FRAME RENDERER (60-120FPS DIRECT GPU TRANSFORMS)
  // =========================================================================
  const syncRotorRotation = useCallback(() => {
    const rotorEl = rotorRef.current;
    if (!rotorEl) return;
    const totalAngle = orbitAngleRef.current + dragAngleOffsetRef.current;
    const rotorDeg = -totalAngle + aerialRotorOffsetRef.current;
    rotorEl.style.transform = `rotate(${rotorDeg.toFixed(2)}deg)`;
  }, []);

  const syncFrontActiveFromAngle = useCallback(
    (angleDeg: number) => {
      const rawSlot = Math.round(angleDeg / 90);
      const frontIdx =
        ((rawSlot % totalPrograms) + totalPrograms) % totalPrograms;
      if (frontIdx !== activeIndexRef.current) {
        activeIndexRef.current = frontIdx;
        targetSlotRef.current = rawSlot;
        setActiveIndex(frontIdx);
      }
    },
    [totalPrograms]
  );

  const applyOrbitFrame = useCallback(() => {
    const totalAngle = orbitAngleRef.current + dragAngleOffsetRef.current;
    const { radiusX, liftY } = orbitMetricsRef.current;

    syncRotorRotation();

    for (let i = 0; i < totalPrograms; i++) {
      const orbitEl = cardOrbitRefs.current[i];
      const cardEl = cardRefs.current[i];
      if (!orbitEl || !cardEl) continue;

      const relDeg = i * 90 - totalAngle;
      const rad = (relDeg * Math.PI) / 180;
      const depth = (Math.cos(rad) + 1) * 0.5; // 1 = front spotlight, 0.5 = side, 0 = back

      const x = Math.sin(rad) * radiusX;
      const y = -(1 - depth) * liftY;
      const z = -(1 - depth) * radiusX * 1.1;

      // Exact token-calibrated depth curves:
      // Scale: back 0.72 -> side 0.82 -> front 1.00
      const scale = 0.72 + 0.12 * depth + 0.16 * depth * depth;
      // Opacity: back 0.34 -> side 0.52 -> front 1.00
      const opacity = 0.34 + 0.06 * depth + 0.6 * depth * depth;
      // Layering: back 10 -> side 20 -> front 30
      const zIndex = Math.round(10 + depth * 20);

      orbitEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) scale(${scale.toFixed(4)})`;
      orbitEl.style.opacity = opacity.toFixed(3);
      orbitEl.style.zIndex = String(zIndex);

      // Monochrome-to-full-color spotlight bloom entering front quadrant
      const colorMix = Math.max(0, Math.min(1, (depth - 0.55) / 0.45));
      const grayPct = Math.round((1 - colorMix) * 100);
      const contrast = (1.12 - colorMix * 0.1).toFixed(3);
      cardEl.style.filter = `grayscale(${grayPct}%) contrast(${contrast})`;
    }
  }, [syncRotorRotation, totalPrograms]);

  // =========================================================================
  // LIVE CONTINUOUS AUTO-ORBIT RAF LOOP (ZERO REACT SETSTATE PER FRAME)
  // =========================================================================
  const stopAutoOrbitRaf = useCallback(() => {
    if (autoOrbitRafRef.current) {
      window.cancelAnimationFrame(autoOrbitRafRef.current);
      autoOrbitRafRef.current = 0;
    }
    autoOrbitLastTimeRef.current = 0;
  }, []);

  const syncAutoOrbitRaf = useCallback(() => {
    const shouldRun =
      isInViewRef.current &&
      !isDimensionActiveRef.current &&
      !orbitMetricsRef.current.isReducedMotion;

    if (!shouldRun) {
      stopAutoOrbitRaf();
      return;
    }

    if (autoOrbitRafRef.current) return;

    autoOrbitLastTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (
        !isInViewRef.current ||
        isDimensionActiveRef.current ||
        orbitMetricsRef.current.isReducedMotion
      ) {
        autoOrbitRafRef.current = 0;
        autoOrbitLastTimeRef.current = 0;
        return;
      }

      const dtSec = Math.min(0.05, Math.max(0, (now - autoOrbitLastTimeRef.current) * 0.001));
      autoOrbitLastTimeRef.current = now;

      const canAdvance =
        stageStateRef.current === "section3" &&
        !isDraggingRef.current &&
        hoveredItemIdRef.current === null &&
        !orbitTweenRef.current &&
        now >= autoPauseUntilRef.current;

      if (canAdvance && dtSec > 0) {
        orbitAngleRef.current += AUTO_ORBIT_DEG_PER_SEC * dtSec;
        applyOrbitFrame();
        syncFrontActiveFromAngle(orbitAngleRef.current);
      }

      autoOrbitRafRef.current = window.requestAnimationFrame(tick);
    };

    autoOrbitRafRef.current = window.requestAnimationFrame(tick);
  }, [applyOrbitFrame, stopAutoOrbitRaf, syncFrontActiveFromAngle]);

  const measureOrbitMetrics = useCallback(() => {
    const probe = metricProbeRef.current;
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isDesktop = window.matchMedia("(min-width: 48rem)").matches;

    if (probe) {
      const measuredRadius = probe.offsetWidth;
      const measuredLift = probe.offsetHeight;
      if (measuredRadius > 0) {
        orbitMetricsRef.current.radiusX = measuredRadius;
      }
      if (measuredLift > 0) {
        orbitMetricsRef.current.liftY = isDesktop
          ? measuredLift
          : measuredLift * 0.75;
      }
    }

    orbitMetricsRef.current.isDesktop = isDesktop;
    orbitMetricsRef.current.isReducedMotion = isReduced;

    const viewportEl = viewportRef.current;
    if (viewportEl) {
      if (isReduced) {
        delete viewportEl.dataset.orbitEngine;
      } else {
        viewportEl.dataset.orbitEngine = "gsap";
      }
    }

    if (!isReduced) {
      applyOrbitFrame();
      syncAutoOrbitRaf();
    } else {
      stopAutoOrbitRaf();
      // Clear inline GPU overrides under reduced motion so static CSS slots rule
      for (let i = 0; i < totalPrograms; i++) {
        const orbitEl = cardOrbitRefs.current[i];
        const cardEl = cardRefs.current[i];
        if (orbitEl) {
          orbitEl.style.transform = "";
          orbitEl.style.opacity = "";
          orbitEl.style.zIndex = "";
        }
        if (cardEl) {
          cardEl.style.filter = "";
        }
      }
      if (rotorRef.current) {
        const normalizedIdx =
          ((targetSlotRef.current % totalPrograms) + totalPrograms) %
          totalPrograms;
        rotorRef.current.style.transform = `rotate(${normalizedIdx * -90}deg)`;
      }
    }
  }, [applyOrbitFrame, stopAutoOrbitRaf, syncAutoOrbitRaf, totalPrograms]);

  const orbitToSlot = useCallback(
    (nextSlot: number, immediate = false) => {
      targetSlotRef.current = nextSlot;
      const normalizedIdx =
        ((nextSlot % totalPrograms) + totalPrograms) % totalPrograms;
      activeIndexRef.current = normalizedIdx;
      setActiveIndex(normalizedIdx);

      // Pause gentle live auto-orbit for 2.2s after intentional user control
      autoPauseUntilRef.current = performance.now() + AUTO_ORBIT_SETTLE_MS;

      const targetAngle = nextSlot * 90;
      orbitTweenRef.current?.kill();
      orbitTweenRef.current = null;

      if (orbitMetricsRef.current.isReducedMotion) {
        orbitAngleRef.current = targetAngle;
        dragAngleOffsetRef.current = 0;
        if (rotorRef.current) {
          rotorRef.current.style.transform = `rotate(${normalizedIdx * -90}deg)`;
        }
        return;
      }

      if (immediate) {
        orbitAngleRef.current = targetAngle;
        dragAngleOffsetRef.current = 0;
        applyOrbitFrame();
        return;
      }

      const proxy = { angle: orbitAngleRef.current };
      orbitTweenRef.current = gsap.to(proxy, {
        angle: targetAngle,
        duration: 0.68,
        ease: "power3.out",
        overwrite: true,
        onUpdate: () => {
          orbitAngleRef.current = proxy.angle;
          applyOrbitFrame();
        },
        onComplete: () => {
          orbitAngleRef.current = targetAngle;
          orbitTweenRef.current = null;
          autoPauseUntilRef.current = performance.now() + AUTO_ORBIT_SETTLE_MS;
          applyOrbitFrame();
        },
      });
    },
    [applyOrbitFrame, totalPrograms]
  );

  const stepProgram = useCallback(
    (delta: number) => {
      const baseSlot = orbitTweenRef.current
        ? targetSlotRef.current
        : Math.round(orbitAngleRef.current / 90);
      orbitToSlot(baseSlot + delta);
    },
    [orbitToSlot]
  );

  const selectProgram = useCallback(
    (index: number) => {
      const baseSlot = orbitTweenRef.current
        ? targetSlotRef.current
        : Math.round(orbitAngleRef.current / 90);
      const currentIdx =
        ((baseSlot % totalPrograms) + totalPrograms) % totalPrograms;
      let diff = (index - currentIdx + totalPrograms) % totalPrograms;
      if (diff > totalPrograms / 2) {
        diff -= totalPrograms;
      }
      if (diff !== 0) {
        orbitToSlot(baseSlot + diff);
      } else {
        // Snap cleanly to front spotlight if slightly drifted during live auto-spin
        orbitToSlot(baseSlot);
      }
    },
    [orbitToSlot, totalPrograms]
  );

  // =========================================================================
  // FULL-SCREEN SPORT DIMENSION + WEBGL VERTICAL BURN TEAR CHOREOGRAPHY
  // =========================================================================
  const openSportDimension = useCallback(
    (program: FightProgram, triggerEl: HTMLButtonElement | null) => {
      if (isDimensionActiveRef.current) return;

      lastTriggerRef.current = triggerEl;
      inspectedProgramRef.current = program;
      isDimensionActiveRef.current = true;
      pendingTrialScrollRef.current = false;
      hoveredItemIdRef.current = null;

      // Freeze & dispose live auto-orbit RAF while Sport Dimension is active
      orbitTweenRef.current?.kill();
      orbitTweenRef.current = null;
      stopAutoOrbitRaf();

      window.dispatchEvent(new CustomEvent("guts:lenis-stop"));
      setInspectedProgram(program);

      if (orbitMetricsRef.current.isReducedMotion) {
        tearModeRef.current = null;
        setTearMode(null);
      } else {
        tearModeRef.current = "opening";
        setTearMode("opening");
      }
    },
    [stopAutoOrbitRaf]
  );

  const requestCloseSportDimension = useCallback(
    (scrollToTrial = false) => {
      if (!inspectedProgramRef.current || tearModeRef.current === "closing") {
        return;
      }

      pendingTrialScrollRef.current = scrollToTrial;

      if (orbitMetricsRef.current.isReducedMotion) {
        inspectedProgramRef.current = null;
        isDimensionActiveRef.current = false;
        tearModeRef.current = null;
        setInspectedProgram(null);
        setTearMode(null);

        if (stageStateRef.current !== "transitioning") {
          window.dispatchEvent(new CustomEvent("guts:lenis-start"));
        }

        if (scrollToTrial) {
          const trialEl = document.querySelector("#trial");
          if (trialEl) {
            trialEl.scrollIntoView({ behavior: "auto", block: "start" });
          }
        } else {
          requestAnimationFrame(() => {
            lastTriggerRef.current?.focus({ preventScroll: true });
          });
        }
        return;
      }

      tearModeRef.current = "closing";
      setTearMode("closing");
    },
    []
  );

  const handleBurnSeamClosed = useCallback(() => {
    // Unmount SportDimensionView right behind the sealed obsidian curtain before it fades out
    inspectedProgramRef.current = null;
    setInspectedProgram(null);
  }, []);

  const handleBurnComplete = useCallback(() => {
    const completedMode = tearModeRef.current;
    tearModeRef.current = null;
    setTearMode(null);

    if (completedMode === "closing") {
      inspectedProgramRef.current = null;
      isDimensionActiveRef.current = false;
      setInspectedProgram(null);

      if (stageStateRef.current !== "transitioning") {
        window.dispatchEvent(new CustomEvent("guts:lenis-start"));
      }

      autoPauseUntilRef.current = performance.now() + 900;
      syncAutoOrbitRaf();

      if (pendingTrialScrollRef.current) {
        pendingTrialScrollRef.current = false;
        const trialEl = document.querySelector("#trial");
        if (trialEl) {
          const header = document.querySelector("header");
          const topbarH = header
            ? Math.round(header.getBoundingClientRect().height)
            : 0;
          window.dispatchEvent(
            new CustomEvent("guts:lenis-scroll-to", {
              detail: {
                target: trialEl,
                offset: -topbarH,
                duration: 1.05,
              },
            })
          );
        }
      } else {
        requestAnimationFrame(() => {
          lastTriggerRef.current?.focus({ preventScroll: true });
        });
      }
    }
  }, [syncAutoOrbitRaf]);

  // =========================================================================
  // ORBIT METRICS SYNC + INTERSECTION OBSERVER (OFF-SCREEN RAF PAUSE)
  // =========================================================================
  useEffect(() => {
    measureOrbitMetrics();

    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMetricsChange = () => measureOrbitMetrics();

    window.addEventListener("resize", onMetricsChange, { passive: true });
    reducedMq.addEventListener("change", onMetricsChange);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && viewportRef.current) {
      ro = new ResizeObserver(onMetricsChange);
      ro.observe(viewportRef.current);
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && sectionRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isInViewRef.current = Boolean(entry?.isIntersecting);
          syncAutoOrbitRaf();
        },
        { threshold: 0.08 }
      );
      io.observe(sectionRef.current);
    } else {
      isInViewRef.current = true;
      syncAutoOrbitRaf();
    }

    return () => {
      window.removeEventListener("resize", onMetricsChange);
      reducedMq.removeEventListener("change", onMetricsChange);
      ro?.disconnect();
      io?.disconnect();
      stopAutoOrbitRaf();
      orbitTweenRef.current?.kill();
      orbitTweenRef.current = null;
    };
  }, [measureOrbitMetrics, stopAutoOrbitRaf, syncAutoOrbitRaf]);

  // =========================================================================
  // TRANSITION 2: CONTINUOUS DIMENSIONAL ORBITAL EXPANSION + RETURN GUARD
  // =========================================================================
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const getTopbarOffset = () => {
      const header = document.querySelector("header");
      return header ? Math.round(header.getBoundingClientRect().height) : 0;
    };

    const getReturnThreshold = () => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(
        "--turntable-return-threshold"
      );
      const parsed = Number.parseFloat(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 420;
    };

    const mm = gsap.matchMedia();

    // -----------------------------------------------------------------------
    // DESKTOP: Single Silky Continuous Orbital Expansion (1.35s, power3.inOut)
    //          + Preserved Hard-Scroll Return Guard (>= 420px) to Section 2
    // -----------------------------------------------------------------------
    mm.add(
      "(min-width: 48rem) and (prefers-reduced-motion: no-preference)",
      () => {
        let aerialTween: gsap.core.Tween | null = null;
        let scrollAlignTween: gsap.core.Tween | null = null;
        let decayTween: gsap.core.Tween | null = null;
        let decayTimer = 0;
        let anchorBypassTimer = 0;
        let anchorBypass = false;
        let isInternalScrollDispatch = false;
        let returnAccum = 0;
        let lastScrollY = window.scrollY;
        let wasBelowTopBoundary = false;
        let arrivedTopAt = 0;
        let lastAltText = "";

        const RETURN_THRESHOLD = getReturnThreshold();
        const RETURN_DECAY_DELAY = 450;
        const MAX_SINGLE_TICK = 160;
        const ARRIVAL_CUSHION = 180;

        const ctx = gsap.context(() => {
          const crosshairEl = crosshairAxesRef.current;
          const hudEl = aerialHudRef.current;
          const altEl = altitudeRef.current;
          const discEl = discRef.current;
          const telemetryEl = telemetryRef.current;
          const controlsEl = controlsRef.current;
          const returnBarEl = returnBarRef.current;
          const returnPillEl = returnPillRef.current;
          const cardEls = cardRefs.current.filter(
            (el): el is HTMLButtonElement => el !== null
          );
          const navEls = [navPrevRef.current, navNextRef.current].filter(
            (el): el is HTMLButtonElement => el !== null
          );

          const altitudeProxy = { val: 240 };
          const rotorProxy = { offset: 75 };

          const syncAltitude = () => {
            if (!altEl) return;
            const nextText = formatAltitude(altitudeProxy.val);
            if (nextText !== lastAltText) {
              lastAltText = nextText;
              altEl.textContent = nextText;
            }
          };

          const syncAerialRotor = () => {
            aerialRotorOffsetRef.current = rotorProxy.offset;
            syncRotorRotation();
          };

          const initialRect = sectionEl.getBoundingClientRect();
          const initialTopbarH = getTopbarOffset();
          const startSettled = initialRect.top <= initialTopbarH + 24;
          stageStateRef.current = startSettled ? "section3" : "standby";
          wasBelowTopBoundary = initialRect.top < initialTopbarH - 8;

          // Compact glowing center portal standby states (pure GPU transform/opacity)
          if (crosshairEl) {
            gsap.set(crosshairEl, {
              scale: 1.08,
              autoAlpha: 0.2,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }

          if (hudEl) {
            gsap.set(hudEl, {
              scale: 1.03,
              y: -14,
              autoAlpha: 0.56,
              transformOrigin: "50% 0%",
              force3D: true,
            });
          }

          if (discEl) {
            gsap.set(discEl, {
              xPercent: -50,
              yPercent: -50,
              y: -48,
              rotateX: 78,
              scale: 0.28,
              autoAlpha: 0.62,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }

          if (cardEls.length > 0) {
            gsap.set(cardEls, {
              y: -30,
              scale: 0.88,
              autoAlpha: 0,
              force3D: true,
            });
          }

          if (controlsEl) {
            gsap.set(controlsEl, {
              y: 16,
              autoAlpha: 0,
              force3D: true,
            });
          }

          if (navEls.length > 0) {
            gsap.set(navEls, {
              yPercent: -50,
              y: 16,
              autoAlpha: 0,
              force3D: true,
            });
          }

          if (telemetryEl) {
            gsap.set(telemetryEl, {
              y: 20,
              autoAlpha: 0,
              force3D: true,
            });
          }

          if (returnBarEl) {
            gsap.set(returnBarEl, { scaleX: 0, force3D: true });
          }

          if (returnPillEl) {
            gsap.set(returnPillEl, {
              xPercent: -50,
              y: -8,
              autoAlpha: 0,
              force3D: true,
            });
          }

          syncAltitude();
          syncAerialRotor();

          // =================================================================
          // SINGLE CONTINUOUS DIMENSIONAL ORBITAL EXPANSION TIMELINE (0 -> 1)
          // Pure GPU transforms + opacity only — ZERO 3-beat stutter!
          // =================================================================
          const aerialTl = gsap.timeline({
            paused: true,
            defaults: { force3D: true, ease: "none" },
          });

          aerialTl
            .to(
              discEl,
              {
                scale: 1,
                rotateX: 65,
                y: 0,
                autoAlpha: 1,
                duration: 1.0,
              },
              0.0
            )
            .to(
              rotorProxy,
              {
                offset: 0,
                duration: 0.92,
                onUpdate: syncAerialRotor,
              },
              0.0
            )
            .to(
              altitudeProxy,
              {
                val: 12,
                duration: 0.9,
                onUpdate: syncAltitude,
              },
              0.0
            )
            .to(
              crosshairEl,
              {
                scale: 1,
                autoAlpha: 0.52,
                duration: 0.82,
              },
              0.0
            )
            .to(
              hudEl,
              {
                scale: 1,
                y: 0,
                autoAlpha: 1,
                duration: 0.72,
              },
              0.06
            )
            .to(
              cardEls,
              {
                y: 0,
                scale: 1,
                autoAlpha: 1,
                duration: 0.56,
                stagger: 0.045,
                ease: "power2.out",
              },
              0.32
            )
            .to(
              controlsEl,
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.36,
                ease: "power2.out",
              },
              0.6
            )
            .to(
              navEls,
              {
                yPercent: -50,
                y: 0,
                autoAlpha: 1,
                duration: 0.36,
                ease: "power2.out",
              },
              0.6
            )
            .to(
              telemetryEl,
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.36,
                ease: "power2.out",
              },
              0.64
            );

          if (startSettled) {
            aerialTl.progress(1);
            syncAltitude();
            syncAerialRotor();
          }

          const isIntroLocked = () =>
            document.body.style.overflow === "hidden" ||
            document.documentElement.style.overflow === "hidden" ||
            document.documentElement.dataset.dimensionalRiftActive === "true";

          const getAlignedSectionTop = () => {
            const topbarH = getTopbarOffset();
            return Math.max(
              0,
              Math.round(
                sectionEl.getBoundingClientRect().top +
                  window.scrollY -
                  topbarH
              )
            );
          };

          const dispatchInternalLenisScrollTo = (detail: {
            target: number | string | HTMLElement;
            offset?: number;
            duration?: number;
            immediate?: boolean;
            lock?: boolean;
            onComplete?: () => void;
          }) => {
            isInternalScrollDispatch = true;
            window.dispatchEvent(
              new CustomEvent("guts:lenis-scroll-to", { detail })
            );
            isInternalScrollDispatch = false;
          };

          const settleForSection3Return = (bypassMs: number) => {
            armAnchorBypass(bypassMs);
            aerialTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            if (isDimensionActiveRef.current) {
              inspectedProgramRef.current = null;
              isDimensionActiveRef.current = false;
              tearModeRef.current = null;
              setInspectedProgram(null);
              setTearMode(null);
            }

            aerialTl.progress(1);
            syncAltitude();
            syncAerialRotor();
            stageStateRef.current = "section3";
            wasBelowTopBoundary = false;
            arrivedTopAt = performance.now() + Math.max(400, bypassMs - 200);
          };

          const settleForLowerJump = () => {
            armAnchorBypass(2400);
            aerialTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            if (isDimensionActiveRef.current) {
              inspectedProgramRef.current = null;
              isDimensionActiveRef.current = false;
              tearModeRef.current = null;
              setInspectedProgram(null);
              setTearMode(null);
            }

            aerialTl.progress(1);
            syncAltitude();
            syncAerialRotor();
            stageStateRef.current = "section3";
            wasBelowTopBoundary = true;
          };

          const resetForUpperJump = () => {
            armAnchorBypass(2400);
            aerialTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            if (isDimensionActiveRef.current) {
              inspectedProgramRef.current = null;
              isDimensionActiveRef.current = false;
              tearModeRef.current = null;
              setInspectedProgram(null);
              setTearMode(null);
            }

            stageStateRef.current = "standby";
            wasBelowTopBoundary = false;
            aerialTween = gsap.to(aerialTl, {
              progress: 0,
              duration: 0.4,
              ease: "power2.out",
              overwrite: true,
              onComplete: () => {
                syncAltitude();
                syncAerialRotor();
              },
            });
          };

          const armAnchorBypass = (durationMs: number) => {
            anchorBypass = true;
            window.clearTimeout(anchorBypassTimer);
            anchorBypassTimer = window.setTimeout(() => {
              anchorBypass = false;
            }, durationMs);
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
                  duration: 0.26,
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
                  duration: 0.22,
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
                duration: 0.36,
                ease: "power2.out",
                onUpdate: () => {
                  returnAccum = proxy.val;
                  if (returnBarEl) {
                    gsap.set(returnBarEl, {
                      scaleX: Math.max(0, returnAccum / RETURN_THRESHOLD),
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
                      duration: 0.22,
                      ease: "power2.out",
                      overwrite: true,
                      force3D: true,
                    });
                  }
                },
              });
            }, RETURN_DECAY_DELAY);
          };

          // Forward Transition 2: Compact Center Portal -> Continuous 1.35s Orbital Expansion -> Section 3
          const expandIntoSection3 = () => {
            if (stageStateRef.current !== "standby") return;

            stageStateRef.current = "transitioning";
            resetReturnGuard(true);

            window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

            const alignedTop = getAlignedSectionTop();
            const scrollProxy = { y: window.scrollY };
            scrollAlignTween?.kill();
            scrollAlignTween = gsap.to(scrollProxy, {
              y: alignedTop,
              duration: 0.48,
              ease: "power3.out",
              onUpdate: () => {
                window.scrollTo({
                  top: scrollProxy.y,
                  left: 0,
                  behavior: "instant" as ScrollBehavior,
                });
              },
            });

            aerialTween?.kill();
            aerialTween = gsap.to(aerialTl, {
              progress: 1,
              duration: 1.35,
              ease: "power3.inOut",
              overwrite: true,
              onComplete: () => {
                const finalTop = getAlignedSectionTop();
                stageStateRef.current = "section3";
                wasBelowTopBoundary = false;
                arrivedTopAt = performance.now();
                lastScrollY = finalTop;
                autoPauseUntilRef.current = performance.now() + 700;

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
          };

          // Reverse Transition 2: Section 3 -> Continuous Orbital Collapse -> Section 2 (DECISION: UNANIMOUS)
          const pullOutToSection2 = () => {
            if (stageStateRef.current !== "section3") return;

            stageStateRef.current = "transitioning";
            resetReturnGuard(false);

            window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

            aerialTween?.kill();
            scrollAlignTween?.kill();

            aerialTween = gsap.to(aerialTl, {
              progress: 0,
              duration: 1.05,
              ease: "power3.inOut",
              overwrite: true,
              onComplete: () => {
                const topbarH = getTopbarOffset();
                const stageTop =
                  sectionEl.getBoundingClientRect().top + window.scrollY;
                const returnTarget = Math.max(
                  0,
                  Math.round(stageTop - topbarH - window.innerHeight * 0.65)
                );

                dispatchInternalLenisScrollTo({
                  target: returnTarget,
                  duration: 0.72,
                  lock: true,
                  onComplete: () => {
                    stageStateRef.current = "standby";
                    wasBelowTopBoundary = false;
                    lastScrollY = window.scrollY;
                    window.dispatchEvent(
                      new CustomEvent("guts:lenis-start")
                    );
                  },
                });
              },
            });
          };

          const normalizeWheelDeltaY = (e: WheelEvent) => {
            if (e.deltaMode === 1) return e.deltaY * 34;
            if (e.deltaMode === 2) return e.deltaY * 300;
            return e.deltaY;
          };

          const getForwardTriggerY = (topbarH: number) =>
            Math.min(window.innerHeight * 0.52, topbarH + 380);

          const onWheel = (e: WheelEvent) => {
            if (isIntroLocked() || isDimensionActiveRef.current) return;

            if (stageStateRef.current === "transitioning") {
              e.preventDefault();
              e.stopPropagation();
              return;
            }

            if (anchorBypass) return;

            const deltaY = normalizeWheelDeltaY(e);
            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            // Approaching Section 3 from Section 2 -> launch continuous orbital expansion
            if (stageStateRef.current === "standby") {
              if (
                deltaY > 8 &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 100
              ) {
                e.preventDefault();
                e.stopPropagation();
                expandIntoSection3();
              }
              return;
            }

            // stageStateRef.current === "section3"
            if (deltaY > 0) {
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            // Hard-Scroll Return Guard at top boundary of #programs (>= 420px)
            const atTopBoundary =
              rect.top >= topbarH - 8 && rect.top <= topbarH + 24;

            if (deltaY < 0 && atTopBoundary) {
              e.preventDefault();
              e.stopPropagation();

              if (rect.top < topbarH) {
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
              }

              if (performance.now() - arrivedTopAt < ARRIVAL_CUSHION) {
                return;
              }

              decayTween?.kill();
              decayTween = null;

              returnAccum += Math.min(Math.abs(deltaY), MAX_SINGLE_TICK);
              const energy = Math.min(returnAccum / RETURN_THRESHOLD, 1);
              updateReturnVisuals(energy);

              if (energy >= 1) {
                pullOutToSection2();
              } else {
                scheduleReturnDecay();
              }
            }
          };

          const onWindowScroll = () => {
            const currentY = window.scrollY;
            const scrollingDown = currentY > lastScrollY;
            lastScrollY = currentY;

            if (
              isIntroLocked() ||
              isDimensionActiveRef.current ||
              stageStateRef.current === "transitioning" ||
              anchorBypass
            ) {
              return;
            }

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            if (stageStateRef.current === "standby") {
              if (
                scrollingDown &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 100
              ) {
                expandIntoSection3();
              } else if (rect.bottom <= topbarH + 100) {
                aerialTl.progress(1);
                syncAltitude();
                syncAerialRotor();
                stageStateRef.current = "section3";
                wasBelowTopBoundary = true;
              }
              return;
            }

            if (rect.top < topbarH - 8) {
              wasBelowTopBoundary = true;
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
            } else if (rect.top >= topbarH - 8 && rect.top <= topbarH + 2) {
              if (wasBelowTopBoundary) {
                wasBelowTopBoundary = false;
                arrivedTopAt = performance.now();
              }
            } else if (rect.top > topbarH + 2) {
              if (rect.top <= window.innerHeight * 0.65) {
                if (wasBelowTopBoundary) {
                  wasBelowTopBoundary = false;
                  arrivedTopAt = performance.now();
                }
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
              } else {
                resetReturnGuard(true);
                aerialTl.progress(0);
                syncAltitude();
                syncAerialRotor();
                stageStateRef.current = "standby";
                wasBelowTopBoundary = false;
              }
            }
          };

          const onAnchorClick = (e: MouseEvent) => {
            if (isIntroLocked()) return;
            const target = e.target as HTMLElement | null;
            const anchor = target?.closest(
              "a[href]"
            ) as HTMLAnchorElement | null;
            if (!anchor) return;

            const rawHref = anchor.getAttribute("href") ?? "";
            const isUpperLink =
              rawHref === "#hero" ||
              rawHref === "/#hero" ||
              rawHref === "#tale-of-the-tape" ||
              rawHref === "/#tale-of-the-tape";
            const isProgramsLink =
              rawHref === "#programs" || rawHref === "/#programs";
            const isLowerLink =
              rawHref === "#trial" ||
              rawHref === "/#trial" ||
              rawHref === "#faq" ||
              rawHref === "/#faq" ||
              rawHref === "#fight-card" ||
              rawHref === "/#fight-card" ||
              rawHref === "#proof" ||
              rawHref === "/#proof" ||
              rawHref === "#reviews" ||
              rawHref === "/#reviews" ||
              rawHref === "#location" ||
              rawHref === "/#location" ||
              rawHref === "#location-map" ||
              rawHref === "/#location-map" ||
              rawHref === "#first-class" ||
              rawHref === "/#first-class";

            if (isLowerLink) {
              settleForLowerJump();
              return;
            }

            if (isProgramsLink) {
              settleForSection3Return(1400);
              return;
            }

            if (isUpperLink) {
              resetForUpperJump();
            }
          };

          const onLenisScrollTo = (event: Event) => {
            if (isInternalScrollDispatch) return;
            const detail = (
              event as CustomEvent<{
                target?: number | string | HTMLElement;
              } | undefined>
            ).detail;
            if (!detail || detail.target === undefined) return;

            const rawTarget = detail.target;
            const targetId =
              typeof rawTarget === "string"
                ? rawTarget
                : rawTarget instanceof HTMLElement
                  ? `#${rawTarget.id}`
                  : "";

            if (targetId === "#programs") {
              settleForSection3Return(1150);
            } else if (
              targetId === "#first-class" ||
              targetId === "#proof" ||
              targetId === "#reviews" ||
              targetId === "#location" ||
              targetId === "#location-map" ||
              targetId === "#trial" ||
              targetId === "#faq" ||
              targetId === "#fight-card"
            ) {
              settleForLowerJump();
            } else if (
              targetId === "#hero" ||
              targetId === "#tale-of-the-tape"
            ) {
              resetForUpperJump();
            }
          };

          const onGlobalKeyDown = (e: KeyboardEvent) => {
            if (isIntroLocked() || isDimensionActiveRef.current) return;
            if (e.key !== "Home") return;
            const target = e.target as HTMLElement | null;
            if (viewportRef.current?.contains(target)) return;
            const isEditable =
              target &&
              (target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.tagName === "SELECT" ||
                target.isContentEditable);
            if (isEditable) return;

            armAnchorBypass(2400);
            aerialTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);
            stageStateRef.current = "standby";
            wasBelowTopBoundary = false;
            aerialTween = gsap.to(aerialTl, {
              progress: 0,
              duration: 0.4,
              ease: "power2.out",
              overwrite: true,
              onComplete: () => {
                syncAltitude();
                syncAerialRotor();
              },
            });
          };

          const onDimensionalLoopReset = () => {
            armAnchorBypass(1400);
            aerialTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            if (isDimensionActiveRef.current) {
              inspectedProgramRef.current = null;
              isDimensionActiveRef.current = false;
              tearModeRef.current = null;
              setInspectedProgram(null);
              setTearMode(null);
            }

            aerialTl.progress(0);
            syncAltitude();
            syncAerialRotor();
            stageStateRef.current = "standby";
            wasBelowTopBoundary = false;
            lastScrollY = 0;
          };

          window.addEventListener("wheel", onWheel, {
            passive: false,
            capture: true,
          });
          window.addEventListener("scroll", onWindowScroll, { passive: true });
          window.addEventListener("keydown", onGlobalKeyDown, true);
          window.addEventListener("guts:lenis-scroll-to", onLenisScrollTo);
          window.addEventListener(
            "guts:dimensional-loop-reset",
            onDimensionalLoopReset
          );
          document.addEventListener("click", onAnchorClick, true);

          return () => {
            window.removeEventListener("wheel", onWheel, true);
            window.removeEventListener("scroll", onWindowScroll);
            window.removeEventListener("keydown", onGlobalKeyDown, true);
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
          aerialTween?.kill();
          scrollAlignTween?.kill();
          decayTween?.kill();
          if (stageStateRef.current === "transitioning") {
            window.dispatchEvent(new CustomEvent("guts:lenis-start"));
          }
          stageStateRef.current = "standby";
          aerialRotorOffsetRef.current = 0;
          syncRotorRotation();
          ctx.revert();
        };
      }
    );

    // -----------------------------------------------------------------------
    // MOBILE (< 48rem): Zero Scroll Hijacking — One-Shot ScrollTrigger Entrance
    // -----------------------------------------------------------------------
    mm.add(
      "(max-width: 47.9375rem) and (prefers-reduced-motion: no-preference)",
      () => {
        stageStateRef.current = "section3";
        aerialRotorOffsetRef.current = 0;
        syncRotorRotation();

        const ctx = gsap.context(() => {
          const hudEl = aerialHudRef.current;
          const discEl = discRef.current;
          const telemetryEl = telemetryRef.current;
          const controlsEl = controlsRef.current;
          const altEl = altitudeRef.current;
          const cardEls = cardRefs.current.filter(
            (el): el is HTMLButtonElement => el !== null
          );

          if (altEl) {
            altEl.textContent = formatAltitude(12);
          }

          const mobileTl = gsap.timeline({
            defaults: { force3D: true, ease: "power3.out" },
            scrollTrigger: {
              trigger: sectionEl,
              start: "top 82%",
              once: true,
            },
          });

          if (hudEl) {
            mobileTl.fromTo(
              hudEl,
              { y: 18, autoAlpha: 0 },
              { y: 0, autoAlpha: 1, duration: 0.55 },
              0
            );
          }

          if (discEl) {
            mobileTl.fromTo(
              discEl,
              {
                xPercent: -50,
                yPercent: -50,
                scale: 0.34,
                rotateX: 78,
                autoAlpha: 0,
              },
              {
                xPercent: -50,
                yPercent: -50,
                scale: 1,
                rotateX: 65,
                autoAlpha: 1,
                duration: 0.85,
              },
              0.06
            );
          }

          if (cardEls.length > 0) {
            mobileTl.fromTo(
              cardEls,
              { y: -24, autoAlpha: 0 },
              { y: 0, autoAlpha: 1, duration: 0.52, stagger: 0.06 },
              0.2
            );
          }

          if (controlsEl) {
            mobileTl.fromTo(
              controlsEl,
              { y: 12, autoAlpha: 0 },
              { y: 0, autoAlpha: 1, duration: 0.45 },
              0.34
            );
          }

          if (telemetryEl) {
            mobileTl.fromTo(
              telemetryEl,
              { y: 18, autoAlpha: 0 },
              { y: 0, autoAlpha: 1, duration: 0.5 },
              0.38
            );
          }
        }, sectionEl);

        return () => ctx.revert();
      }
    );

    // -----------------------------------------------------------------------
    // REDUCED MOTION: Settled Immediately, Zero Transitions
    // -----------------------------------------------------------------------
    mm.add("(prefers-reduced-motion: reduce)", () => {
      stageStateRef.current = "section3";
      aerialRotorOffsetRef.current = 0;
      if (altitudeRef.current) {
        altitudeRef.current.textContent = formatAltitude(12);
      }
      return undefined;
    });

    return () => mm.revert();
  }, [syncRotorRotation]);

  // =========================================================================
  // KEYBOARD + CONTINUOUS POINTER / TOUCH-SWIPE ORBITAL DRAG HANDLERS
  // =========================================================================
  const handleViewportKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (isDimensionActiveRef.current) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepProgram(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepProgram(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        selectProgram(0);
      } else if (event.key === "End") {
        event.preventDefault();
        selectProgram(totalPrograms - 1);
      }
    },
    [selectProgram, stepProgram, totalPrograms]
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (isDimensionActiveRef.current) return;
      if (event.button !== 0 && event.pointerType === "mouse") return;
      const targetEl = event.target as HTMLElement | null;
      if (targetEl?.closest(".turntable-nav-btn")) return;

      dragPointerIdRef.current = event.pointerId;
      dragStartXRef.current = event.clientX;
      dragStartYRef.current = event.clientY;
      dragLastXRef.current = event.clientX;
      dragLastTimeRef.current = performance.now();
      dragVelocityRef.current = 0;
      dragAxisRef.current = null;
      dragConsumedRef.current = false;
      hasPointerCaptureRef.current = false;
      dragAngleOffsetRef.current = 0;
    },
    []
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        dragStartXRef.current === null ||
        dragStartYRef.current === null ||
        dragPointerIdRef.current !== event.pointerId
      ) {
        return;
      }

      const dx = event.clientX - dragStartXRef.current;
      const dy = event.clientY - dragStartYRef.current;

      // Determine horizontal orbital drag vs vertical page scroll
      if (dragAxisRef.current === null) {
        if (Math.hypot(dx, dy) < DRAG_AXIS_LOCK_DELTA) return;
        dragAxisRef.current = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        if (dragAxisRef.current === "x") {
          isDraggingRef.current = true;
          orbitTweenRef.current?.kill();
          orbitTweenRef.current = null;
        }
      }

      if (dragAxisRef.current !== "x") return;

      const viewportEl = viewportRef.current;
      if (!hasPointerCaptureRef.current && Math.abs(dx) >= DRAG_CLICK_CANCEL_DELTA) {
        dragConsumedRef.current = true;
        hasPointerCaptureRef.current = true;
        if (viewportEl) {
          viewportEl.dataset.dragging = "true";
          try {
            viewportEl.setPointerCapture(event.pointerId);
          } catch {
            // Safe fallback if pointer capture is unsupported
          }
        }
      }

      const now = performance.now();
      const dt = Math.max(1, now - dragLastTimeRef.current);
      const instantVel = (event.clientX - dragLastXRef.current) / dt;
      dragVelocityRef.current = dragVelocityRef.current * 0.6 + instantVel * 0.4;
      dragLastXRef.current = event.clientX;
      dragLastTimeRef.current = now;

      if (orbitMetricsRef.current.isReducedMotion) return;

      const sensitivity = orbitMetricsRef.current.isDesktop
        ? DESKTOP_DRAG_SENSITIVITY
        : MOBILE_DRAG_SENSITIVITY;

      dragAngleOffsetRef.current = -dx * sensitivity;
      applyOrbitFrame();
      syncFrontActiveFromAngle(orbitAngleRef.current + dragAngleOffsetRef.current);
    },
    [applyOrbitFrame, syncFrontActiveFromAngle]
  );

  const endPointerDrag = useCallback(
    (event?: ReactPointerEvent<HTMLDivElement>) => {
      if (dragStartXRef.current === null) return;
      if (
        event &&
        dragPointerIdRef.current !== null &&
        event.pointerId !== dragPointerIdRef.current
      ) {
        return;
      }

      const viewportEl = viewportRef.current;
      if (
        hasPointerCaptureRef.current &&
        viewportEl &&
        dragPointerIdRef.current !== null
      ) {
        try {
          if (viewportEl.hasPointerCapture(dragPointerIdRef.current)) {
            viewportEl.releasePointerCapture(dragPointerIdRef.current);
          }
        } catch {
          // Ignore if already released
        }
      }

      if (viewportEl) {
        viewportEl.dataset.dragging = "false";
      }

      const wasHorizontalDrag = dragAxisRef.current === "x";
      const startX = dragStartXRef.current;
      const lastX = dragLastXRef.current;
      const velocityPxMs = dragVelocityRef.current;

      isDraggingRef.current = false;
      dragPointerIdRef.current = null;
      dragStartXRef.current = null;
      dragStartYRef.current = null;
      dragAxisRef.current = null;
      hasPointerCaptureRef.current = false;

      if (dragConsumedRef.current) {
        requestAnimationFrame(() => {
          dragConsumedRef.current = false;
        });
      }

      if (!wasHorizontalDrag) {
        dragAngleOffsetRef.current = 0;
        return;
      }

      if (orbitMetricsRef.current.isReducedMotion) {
        const totalDx = lastX - startX;
        dragAngleOffsetRef.current = 0;
        if (Math.abs(totalDx) >= 36) {
          stepProgram(totalDx < 0 ? 1 : -1);
        }
        return;
      }

      const sensitivity = orbitMetricsRef.current.isDesktop
        ? DESKTOP_DRAG_SENSITIVITY
        : MOBILE_DRAG_SENSITIVITY;

      const combinedAngle = orbitAngleRef.current + dragAngleOffsetRef.current;
      const flickBoost = Math.max(
        -75,
        Math.min(75, -velocityPxMs * sensitivity * 115)
      );

      orbitAngleRef.current = combinedAngle;
      dragAngleOffsetRef.current = 0;

      const snappedSlot = Math.round((combinedAngle + flickBoost) / 90);
      orbitToSlot(snappedSlot);
    },
    [orbitToSlot, stepProgram]
  );

  const handleCardActivate = useCallback(
    (index: number, program: FightProgram, triggerEl: HTMLButtonElement) => {
      if (dragConsumedRef.current) {
        dragConsumedRef.current = false;
        return;
      }
      if (index === activeIndexRef.current) {
        openSportDimension(program, triggerEl);
      } else {
        selectProgram(index);
      }
    },
    [openSportDimension, selectProgram]
  );

  const activeCounter = `${String(activeIndex + 1).padStart(2, "0")} / ${String(
    totalPrograms
  ).padStart(2, "0")}`;

  return (
    <section
      ref={sectionRef}
      id="programs"
      data-aerial-stage="true"
      aria-labelledby="aerial-stage-heading"
      className="aerial-stage-shell relative flex w-full flex-col justify-between"
    >
      {/* Persistent Screen-Reader Landmark Heading */}
      <h2 id="aerial-stage-heading" className="sr-only">
        Round 03: Choose Your Fight Style — Boxing, MMA, Muay Thai, and Wrestling
      </h2>

      {/* Quiet Architectural Corner Brackets */}
      <span aria-hidden="true" className="aerial-corner aerial-corner-tl" />
      <span aria-hidden="true" className="aerial-corner aerial-corner-tr" />
      <span aria-hidden="true" className="aerial-corner aerial-corner-bl" />
      <span aria-hidden="true" className="aerial-corner aerial-corner-br" />

      {/* Center Subtle Tactical Crosshair Axes */}
      <div
        ref={crosshairAxesRef}
        aria-hidden="true"
        className="aerial-crosshair-axes"
      />

      {/* ===================================================================
          TOP HARD-SCROLL RETURN GUARD HUD (TRANSITION 2 REVERSE RESISTANCE)
         =================================================================== */}
      <div
        aria-hidden="true"
        data-aerial-return-guard="true"
        className="aerial-return-guard"
      >
        <div className="aerial-return-bar-track">
          <div
            ref={returnBarRef}
            data-aerial-return-bar="true"
            className="aerial-return-bar-fill"
          />
        </div>
        <div
          ref={returnPillRef}
          data-aerial-return-pill="true"
          className="aerial-return-pill hud-tabular"
        >
          <span className="live-dot inline-block h-[var(--space-1)] w-[var(--space-1)] shrink-0" />
          <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-canvas)] uppercase">
            {AERIAL_STAGE_COPY.returnGuardLabel}
          </span>
        </div>
      </div>

      {/* ===================================================================
          AERIAL CROSSHAIR & ALTITUDE TELEMETRY LAYER
         =================================================================== */}
      <div
        ref={aerialHudRef}
        data-aerial-hud="true"
        className="relative z-[var(--z-hud)] mx-auto flex w-full max-w-[var(--container-wide)] flex-col gap-[var(--space-3)] px-[var(--gutter-mobile)] pt-[var(--space-5)] md:px-[var(--gutter)] md:pt-[var(--space-6)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-[var(--space-4)] gap-y-[var(--space-2)] border-b border-[var(--color-border-dark)] pb-[var(--space-3)]">
          <div className="hud-tabular inline-flex items-center gap-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] uppercase sm:text-[length:var(--text-xs)]">
            <span
              aria-hidden="true"
              className="live-dot inline-block h-[var(--space-2)] w-[var(--space-2)] shrink-0"
            />
            <span className="text-[var(--color-white)]">
              {AERIAL_STAGE_COPY.roundLabel}
            </span>
            <span aria-hidden="true" className="text-[var(--color-red)]">
              //
            </span>
            <span className="text-[var(--color-canvas)]">
              {AERIAL_STAGE_COPY.sectionTag}
            </span>
          </div>

          <div className="hud-tabular inline-flex items-center gap-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-muted)] uppercase sm:text-[length:var(--text-xs)]">
            <Crosshair
              aria-hidden="true"
              className="h-[var(--space-3)] w-[var(--space-3)] text-[var(--color-red)]"
            />
            <span>{AERIAL_STAGE_COPY.coordinates}</span>
            <span aria-hidden="true" className="text-[var(--color-red)]">
              //
            </span>
            <span
              ref={altitudeRef}
              data-aerial-altitude="true"
              className="font-[var(--weight-bold)] text-[var(--color-canvas)]"
            >
              {AERIAL_STAGE_COPY.altitudeInitial}
            </span>
          </div>
        </div>

        {/* Settled-State Compact Editorial Header (Keeps Stage Clean & Legible) */}
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-3)]">
          <div className="flex flex-col gap-[var(--space-1)]">
            <p className="eyebrow m-[var(--space-0)]">
              {AERIAL_STAGE_COPY.roundLabel} · CHAMPA GALI MAT FLOOR
            </p>
            <p
              aria-hidden="true"
              className="m-[var(--space-0)] font-[family-name:var(--font-display)] text-[length:var(--text-display-md)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase"
            >
              CHOOSE YOUR{" "}
              <span className="text-[var(--color-red)]">FIGHT STYLE.</span>
            </p>
          </div>

          {/* Quick-Select Program Code Tabs (P1 - P4) */}
          <div
            role="tablist"
            aria-label="Select fight discipline"
            className="flex items-center gap-[var(--space-1)]"
          >
            {FIGHT_PROGRAMS.map((program, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={program.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectProgram(idx)}
                  className="aerial-code-tab hud-tabular"
                  data-active={isSelected ? "true" : "false"}
                >
                  <span>{program.code}</span>
                  <span className="hidden sm:inline">{program.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===================================================================
          3D ORBITAL TURNTABLE ARENA (LIVE ROTATING DISC + 4 PROGRAM CARDS)
         =================================================================== */}
      <div
        ref={viewportRef}
        data-turntable-viewport="true"
        data-active-index={activeIndex}
        data-dragging="false"
        role="region"
        aria-roledescription="carousel"
        aria-label="Guts Fight Club live rotating 3D orbital discipline turntable"
        tabIndex={0}
        onKeyDown={handleViewportKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointerDrag}
        onPointerCancel={endPointerDrag}
        onPointerLeave={(e) => {
          hoveredItemIdRef.current = null;
          if (!hasPointerCaptureRef.current) {
            endPointerDrag(e);
          }
        }}
        className="turntable-viewport relative z-[var(--z-stage)] mx-auto flex w-full max-w-[var(--container-wide)] flex-1 items-center justify-center px-[var(--gutter-mobile)] py-[var(--space-4)] md:px-[var(--gutter)]"
      >
        {/* Token-Synced Hidden Metric Probe for Responsive Orbit Radius & Lift */}
        <span
          ref={metricProbeRef}
          aria-hidden="true"
          className="turntable-metric-probe"
        />

        {/* 3D Orbital Perspective Stage */}
        <div
          data-turntable-orbit="true"
          className="turntable-stage-inner relative flex w-full items-center justify-center"
        >
          {/* Tilted Circular Orbital Turntable Disc (Continuous 0.28->1.0 & 78deg->65deg Portal Expansion) */}
          <div
            ref={discRef}
            data-turntable-disc="true"
            aria-hidden="true"
            className="turntable-disc"
          >
            <svg
              viewBox="0 0 600 600"
              className="turntable-disc-svg h-full w-full"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Static outer calibration bezel */}
              <circle
                cx="300"
                cy="300"
                r="294"
                stroke="var(--color-aerial-radar-rim)"
                strokeWidth="2"
              />
              <circle
                cx="300"
                cy="300"
                r="272"
                stroke="var(--color-turntable-inner-ring)"
                strokeWidth="1"
                strokeDasharray="6 10"
              />

              {/* Rotating 8-segment radial rotor synced 1:1 to live orbital physics */}
              <g
                ref={rotorRef}
                data-turntable-disc-rotor="true"
                className="turntable-disc-rotor"
              >
                <circle
                  cx="300"
                  cy="300"
                  r="224"
                  stroke="var(--color-turntable-inner-ring)"
                  strokeWidth="1"
                />
                <circle
                  cx="300"
                  cy="300"
                  r="156"
                  stroke="var(--color-turntable-inner-ring)"
                  strokeWidth="1"
                />
                <circle
                  cx="300"
                  cy="300"
                  r="88"
                  stroke="var(--color-turntable-spoke)"
                  strokeWidth="1"
                />
                <circle
                  cx="300"
                  cy="300"
                  r="34"
                  stroke="var(--color-aerial-radar-rim)"
                  strokeWidth="1.5"
                />

                {/* 4 Cardinal Spokes */}
                <line
                  x1="300"
                  y1="6"
                  x2="300"
                  y2="594"
                  stroke="var(--color-aerial-axis)"
                  strokeWidth="1"
                />
                <line
                  x1="6"
                  y1="300"
                  x2="594"
                  y2="300"
                  stroke="var(--color-aerial-axis)"
                  strokeWidth="1"
                />

                {/* 4 Diagonal Spokes */}
                <line
                  x1="92"
                  y1="92"
                  x2="508"
                  y2="508"
                  stroke="var(--color-turntable-spoke)"
                  strokeWidth="1"
                />
                <line
                  x1="508"
                  y1="92"
                  x2="92"
                  y2="508"
                  stroke="var(--color-turntable-spoke)"
                  strokeWidth="1"
                />

                {/* Front-Lock Fight Red Sector Accent Markers */}
                <line
                  x1="300"
                  y1="566"
                  x2="300"
                  y2="594"
                  stroke="var(--color-aerial-radar-rim)"
                  strokeWidth="3"
                />
                <circle
                  cx="300"
                  cy="300"
                  r="5"
                  fill="var(--color-aerial-radar-rim)"
                />
              </g>
            </svg>
          </div>

          {/* 4 Real-Photo Live Orbiting Program Cards */}
          <div className="turntable-card-ring">
            {FIGHT_PROGRAMS.map((program, idx) => {
              const isActive = idx === activeIndex;
              const orbitSlot = getOrbitSlot(idx, activeIndex, totalPrograms);

              return (
                <div
                  key={program.id}
                  ref={(el) => {
                    cardOrbitRefs.current[idx] = el;
                  }}
                  data-orbit-slot={orbitSlot}
                  className="turntable-card-orbit"
                >
                  <button
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    type="button"
                    data-turntable-card={idx}
                    data-program-id={program.id}
                    data-active={isActive ? "true" : "false"}
                    data-orbit-slot={orbitSlot}
                    aria-pressed={isActive}
                    aria-label={
                      isActive
                        ? `${program.roleTag}: ${program.title}. Press Enter to launch full-screen sport dimension.`
                        : `Rotate ${program.roleTag} ${program.title} to front`
                    }
                    onPointerEnter={(e) => {
                      if (e.pointerType !== "touch") {
                        hoveredItemIdRef.current = program.id;
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (
                        e.pointerType !== "touch" &&
                        hoveredItemIdRef.current === program.id
                      ) {
                        hoveredItemIdRef.current = null;
                      }
                    }}
                    onClick={(e) =>
                      handleCardActivate(idx, program, e.currentTarget)
                    }
                    className="turntable-card group text-left"
                  >
                    {/* Full-Bleed Real Club Training Photography */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={program.image}
                      alt={program.imageAlt}
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      className="turntable-card-img h-full w-full object-cover object-center"
                    />

                    {/* Mandatory WCAG AAA Top & Bottom Scrims */}
                    <span
                      aria-hidden="true"
                      className="turntable-card-scrim-top"
                    />
                    <span
                      aria-hidden="true"
                      className="turntable-card-scrim-bottom"
                    />

                    {/* Top Card Chrome: Role Badge + Tabular Index */}
                    <div className="relative z-[var(--z-base)] flex w-full items-start justify-between gap-[var(--space-2)] p-[var(--space-3)]">
                      <span
                        className="turntable-card-badge hud-tabular"
                        data-active={isActive ? "true" : "false"}
                      >
                        {program.roleTag}
                      </span>
                      <span className="turntable-card-index hud-tabular">
                        {program.index}
                      </span>
                    </div>

                    {/* Bottom Card Overlay: Subtitle + Anton Title + Inspect Cue */}
                    <div className="relative z-[var(--z-base)] mt-auto flex w-full flex-col gap-[var(--space-1)] p-[var(--space-4)]">
                      <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase">
                        {program.subtitle}
                      </span>

                      <span className="font-[family-name:var(--font-display)] text-[length:var(--text-display-sm)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase md:text-[length:var(--text-display-md)]">
                        {program.title}
                      </span>

                      <p className="turntable-card-summary m-[var(--space-0)] mt-[var(--space-1)] text-[length:var(--text-xs)] leading-[var(--leading-snug)] text-[var(--color-text-dark-body)]">
                        {program.summary}
                      </p>

                      <span className="turntable-card-cue mt-[var(--space-2)] inline-flex items-center justify-between border-t border-[var(--color-border-dark-strong)] pt-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] uppercase">
                        <span>
                          {isActive
                            ? AERIAL_STAGE_COPY.inspectCue
                            : "ROTATE TO FRONT →"}
                        </span>
                        <span className="hud-tabular text-[var(--color-red)]">
                          {program.code}
                        </span>
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Flanking Accessible Orbital Controls */}
          <button
            ref={navPrevRef}
            type="button"
            onClick={() => stepProgram(-1)}
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") {
                hoveredItemIdRef.current = "nav-prev";
              }
            }}
            onPointerLeave={(e) => {
              if (
                e.pointerType !== "touch" &&
                hoveredItemIdRef.current === "nav-prev"
              ) {
                hoveredItemIdRef.current = null;
              }
            }}
            aria-label="Previous fight discipline"
            className="turntable-nav-btn turntable-nav-prev hidden md:inline-flex"
          >
            <ChevronLeft
              aria-hidden="true"
              className="h-[var(--space-5)] w-[var(--space-5)]"
            />
            <span className="sr-only">Previous discipline</span>
          </button>

          <button
            ref={navNextRef}
            type="button"
            onClick={() => stepProgram(1)}
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") {
                hoveredItemIdRef.current = "nav-next";
              }
            }}
            onPointerLeave={(e) => {
              if (
                e.pointerType !== "touch" &&
                hoveredItemIdRef.current === "nav-next"
              ) {
                hoveredItemIdRef.current = null;
              }
            }}
            aria-label="Next fight discipline"
            className="turntable-nav-btn turntable-nav-next hidden md:inline-flex"
          >
            <ChevronRight
              aria-hidden="true"
              className="h-[var(--space-5)] w-[var(--space-5)]"
            />
            <span className="sr-only">Next discipline</span>
          </button>
        </div>
      </div>

      {/* Compact Orbital Control Strip (Mobile & Keyboard Hint) */}
      <div
        ref={controlsRef}
        data-turntable-controls="true"
        className="relative z-[var(--z-hud)] mx-auto flex w-full max-w-[var(--container-wide)] items-center justify-between gap-[var(--space-3)] px-[var(--gutter-mobile)] pb-[var(--space-3)] md:px-[var(--gutter)]"
      >
        <div className="flex items-center gap-[var(--space-2)]">
          <button
            type="button"
            onClick={() => stepProgram(-1)}
            aria-label="Previous fight discipline"
            className="turntable-step-btn hud-tabular"
          >
            <ChevronLeft
              aria-hidden="true"
              className="h-[var(--space-4)] w-[var(--space-4)]"
            />
            <span>PREV</span>
          </button>

          <span className="hud-tabular border border-[var(--color-border-dark)] bg-[var(--color-surface-card)] px-[var(--space-3)] py-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-white)]">
            {activeCounter}
          </span>

          <button
            type="button"
            onClick={() => stepProgram(1)}
            aria-label="Next fight discipline"
            className="turntable-step-btn hud-tabular"
          >
            <span>NEXT</span>
            <ChevronRight
              aria-hidden="true"
              className="h-[var(--space-4)] w-[var(--space-4)]"
            />
          </button>
        </div>

        <span className="hidden font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] uppercase sm:inline">
          LIVE 3D ORBIT · DRAG OR USE ← / → KEYS · CLICK FRONT CARD TO ENTER DIMENSION
        </span>
      </div>

      {/* ===================================================================
          BOTTOM MINIMALIST HUD TELEMETRY BAR
         =================================================================== */}
      <div
        ref={telemetryRef}
        data-turntable-telemetry="true"
        className="turntable-telemetry-bar relative z-[var(--z-hud)] w-full"
      >
        <div className="mx-auto flex w-full max-w-[var(--container-wide)] flex-wrap items-center justify-between gap-x-[var(--space-4)] gap-y-[var(--space-2)] px-[var(--gutter-mobile)] py-[var(--space-3)] md:px-[var(--gutter)]">
          {/* Left Solid Fight Red Selected Pill */}
          <div className="flex flex-wrap items-center gap-[var(--space-3)]">
            <span className="turntable-selected-pill hud-tabular">
              <span
                aria-hidden="true"
                className="inline-block h-[var(--space-1)] w-[var(--space-1)] bg-[var(--color-white)]"
              />
              <span>SELECTED • {activeProgram.roleTag}</span>
            </span>

            {/* Right Tabular Metadata (Live-Updated per Active Discipline) */}
            <p
              aria-live="polite"
              className="hud-tabular m-[var(--space-0)] font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-body)] uppercase sm:text-[length:var(--text-sm)]"
            >
              <span className="text-[var(--color-white)]">
                {activeProgram.coach}
              </span>
              {activeProgram.telemetryItems.map((item) => (
                <span key={item}>
                  <span
                    aria-hidden="true"
                    className="mx-[var(--space-2)] text-[var(--color-red)]"
                  >
                    •
                  </span>
                  <span>{item}</span>
                </span>
              ))}
            </p>
          </div>

          {/* Crisp Trial Action Link */}
          <a
            href={AERIAL_STAGE_COPY.trialHref}
            onClick={() => {
              try {
                window.sessionStorage.setItem(
                  "guts_selected_discipline",
                  activeProgram.title
                );
              } catch {
                // Ignore storage failures
              }
              window.dispatchEvent(
                new CustomEvent("guts:select-discipline", {
                  detail: {
                    discipline: activeProgram.title,
                    programId: activeProgram.id,
                  },
                })
              );
            }}
            className="turntable-trial-link hud-tabular no-underline"
          >
            <span>{AERIAL_STAGE_COPY.trialCtaLabel}</span>
          </a>
        </div>
      </div>

      {/* ===================================================================
          FULL-SCREEN DEDICATED SPORT DIMENSION (LIVE REMOTION PLAYER STAGE)
         =================================================================== */}
      {inspectedProgram && (
        <SportDimensionView
          program={inspectedProgram}
          isClosing={tearMode === "closing"}
          onRequestClose={() => requestCloseSportDimension(false)}
          onClaimTrial={() => requestCloseSportDimension(true)}
        />
      )}

      {/* ===================================================================
          WEBGL GLSL VERTICAL CENTER TEAR & BURN CURTAIN OVERLAY
         =================================================================== */}
      <VerticalBurnTear
        mode={tearMode}
        onSeamClosed={handleBurnSeamClosed}
        onComplete={handleBurnComplete}
      />
    </section>
  );
}
