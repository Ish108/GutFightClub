"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import gsap from "gsap";
import { Player, type CallbackListener, type PlayerRef } from "@remotion/player";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Pause,
  Play,
} from "lucide-react";
import {
  FIGHT_CLOCK_COPY,
  FIRST_CLASS_ROUNDS,
  type RoundId,
} from "@/data/firstClassRounds";
import { playSound } from "@/lib/soundManager";
import {
  ROUND_VIDEO_DURATION,
  ROUND_VIDEO_FPS,
  ROUND_VIDEO_HEIGHT,
  ROUND_VIDEO_WIDTH,
  RoundShowcaseVideo,
} from "@/remotion/RoundShowcaseVideo";

type CageState = "outside" | "walking" | "inside";

interface LenisScrollToDetail {
  target?: number | string | HTMLElement;
  offset?: number;
  duration?: number;
  immediate?: boolean;
  lock?: boolean;
}

/* Authentic qualitative ECG intensity waveform traces per round (zero fake BPMs) */
const ECG_WAVEFORM_PATHS: Record<RoundId, string> = {
  "warm-up":
    "M 0 22 L 26 22 L 34 18 L 42 22 L 62 22 L 70 11 L 78 29 L 86 22 L 122 22 L 130 18 L 138 22 L 158 22 L 166 11 L 174 29 L 182 22 L 220 22 L 228 18 L 236 22 L 256 22 L 264 11 L 272 29 L 280 22 L 320 22",
  technique:
    "M 0 22 L 20 22 L 27 16 L 34 22 L 46 22 L 53 7 L 60 33 L 67 22 L 96 22 L 103 16 L 110 22 L 124 22 L 131 7 L 138 33 L 145 22 L 176 22 L 183 16 L 190 22 L 204 22 L 211 7 L 218 33 L 225 22 L 258 22 L 265 16 L 272 22 L 286 22 L 293 7 L 300 33 L 307 22 L 320 22",
  "pads-bags":
    "M 0 22 L 12 22 L 18 4 L 24 38 L 30 14 L 36 26 L 42 22 L 58 22 L 64 2 L 70 40 L 76 12 L 82 28 L 88 22 L 106 22 L 112 3 L 118 39 L 124 13 L 130 27 L 136 22 L 154 22 L 160 2 L 166 40 L 172 12 L 178 28 L 184 22 L 202 22 L 208 3 L 214 39 L 220 13 L 226 27 L 232 22 L 250 22 L 256 2 L 262 40 L 268 12 L 274 28 L 280 22 L 298 22 L 304 4 L 310 38 L 316 22 L 320 22",
  conditioning:
    "M 0 22 L 14 22 L 20 5 L 26 37 L 32 22 L 50 22 L 56 6 L 62 36 L 68 22 L 92 22 L 98 11 L 104 31 L 110 22 L 142 22 Q 156 14 170 22 T 198 22 Q 216 17 234 22 T 270 22 Q 290 19 310 22 L 320 22",
};

function formatClockMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.min(60, Math.round(minutes)));
  return `${String(clamped).padStart(2, "0")}:00`;
}

function ChainLinkMeshSvg({ patternId }: { patternId: string }) {
  return (
    <svg
      aria-hidden="true"
      className="octagon-gate-mesh-svg"
      width="100%"
      height="100%"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern
          id={patternId}
          width="56"
          height="56"
          patternUnits="userSpaceOnUse"
        >
          {/* Deep shadow offset for industrial steel depth */}
          <path
            d="M 28 2 L 54 28 L 28 54 L 2 28 Z"
            fill="none"
            stroke="var(--color-gate-mesh-shadow)"
            strokeWidth="3.5"
          />
          {/* Primary matte-black steel chain-link diamond wire */}
          <path
            d="M 28 0 L 56 28 L 28 56 L 0 28 Z"
            fill="none"
            stroke="var(--color-gate-mesh-wire)"
            strokeWidth="2.4"
          />
          {/* Crisp overhead metallic edge sheen along upper diamond facets */}
          <path
            d="M 1 28 L 28 1 L 55 28"
            fill="none"
            stroke="var(--color-gate-mesh-highlight)"
            strokeWidth="1"
          />
          {/* Steel wire twist knuckles at diamond intersections */}
          <path
            d="M 23 4 L 33 4 M 28 0 L 28 8 M 51 28 L 56 28 M 0 28 L 5 28 M 28 48 L 28 56"
            fill="none"
            stroke="var(--color-gate-mesh-highlight)"
            strokeWidth="1.4"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

export function OctagonFightClockSection() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // DOM & Motion Refs (Zero setState on wheel/scroll/clock ticks!)
  const sectionRef = useRef<HTMLElement | null>(null);
  const playerRef = useRef<PlayerRef | null>(null);
  const playerFrameRef = useRef<HTMLDivElement | null>(null);
  const briefingRef = useRef<HTMLDivElement | null>(null);
  const clockDigitsRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // State Machine & Playback Control Refs
  const activeIndexRef = useRef<number>(0);
  const cageStateRef = useRef<CageState>("inside");
  const clockMinutesRef = useRef<number>(FIRST_CLASS_ROUNDS[0].clockTarget);
  const clockTweenRef = useRef<gsap.core.Tween | null>(null);
  const roundBriefTweenRef = useRef<gsap.core.Tween | null>(null);
  const roundFrameTweenRef = useRef<gsap.core.Tween | null>(null);
  const hasMountedRoundRef = useRef<boolean>(false);
  const suppressRoundAnimRef = useRef<boolean>(false);

  const isInViewRef = useRef<boolean>(false);
  const userPausedRef = useRef<boolean>(false);
  const isAutoPausingRef = useRef<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);
  const ensureCageOpenRef = useRef<(() => void) | null>(null);

  const totalRounds = FIRST_CLASS_ROUNDS.length;
  const activeRound = FIRST_CLASS_ROUNDS[activeIndex] ?? FIRST_CLASS_ROUNDS[0];
  const isFinalRound = activeIndex === totalRounds - 1;
  const nextRound = !isFinalRound
    ? FIRST_CLASS_ROUNDS[activeIndex + 1]
    : null;

  const playerInputProps = useMemo(
    () => ({ round: activeRound }),
    [activeRound]
  );

  // =========================================================================
  // ZERO-SETSTATE FIGHT CLOCK DIGIT TWEEN HELPERS
  // =========================================================================
  const setClockImmediate = useCallback((minutes: number) => {
    clockTweenRef.current?.kill();
    clockTweenRef.current = null;
    clockMinutesRef.current = minutes;
    if (clockDigitsRef.current) {
      clockDigitsRef.current.textContent = formatClockMinutes(minutes);
    }
  }, []);

  const animateClockTo = useCallback(
    (targetMinutes: number, duration = 0.55) => {
      clockTweenRef.current?.kill();
      clockTweenRef.current = null;

      const digitsEl = clockDigitsRef.current;
      if (!digitsEl) {
        clockMinutesRef.current = targetMinutes;
        return;
      }

      if (reducedMotionRef.current || duration <= 0) {
        setClockImmediate(targetMinutes);
        return;
      }

      const proxy = { val: clockMinutesRef.current };
      let lastFormatted = digitsEl.textContent ?? "";

      clockTweenRef.current = gsap.to(proxy, {
        val: targetMinutes,
        duration,
        ease: "power2.out",
        onUpdate: () => {
          clockMinutesRef.current = proxy.val;
          const formatted = formatClockMinutes(proxy.val);
          if (formatted !== lastFormatted) {
            lastFormatted = formatted;
            digitsEl.textContent = formatted;
          }
        },
        onComplete: () => {
          clockMinutesRef.current = targetMinutes;
          digitsEl.textContent = formatClockMinutes(targetMinutes);
          clockTweenRef.current = null;
        },
      });
    },
    [setClockImmediate]
  );

  // =========================================================================
  // ZERO OFF-SCREEN REMOTION OVERHEAD (INTERSECTION OBSERVER + USER PAUSE)
  // =========================================================================
  const syncPlayerPlayback = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    const shouldPlay =
      isInViewRef.current &&
      !reducedMotionRef.current &&
      !userPausedRef.current &&
      cageStateRef.current === "inside";

    if (shouldPlay) {
      if (!player.isPlaying()) {
        player.play();
      }
    } else if (player.isPlaying()) {
      isAutoPausingRef.current = true;
      player.pause();
      isAutoPausingRef.current = false;
    }
  }, []);

  // Respect prefers-reduced-motion cleanly without hydration mismatch
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => {
      reducedMotionRef.current = mq.matches;
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setIsPlaying(false);
        isAutoPausingRef.current = true;
        playerRef.current?.pause();
        isAutoPausingRef.current = false;
      } else {
        syncPlayerPlayback();
      }
    };

    syncPreference();
    mq.addEventListener("change", syncPreference);
    return () => {
      mq.removeEventListener("change", syncPreference);
    };
  }, [syncPlayerPlayback]);

  // Pause Remotion <Player> when #first-class is off-screen; resume when visible
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    if (typeof IntersectionObserver === "undefined") {
      isInViewRef.current = true;
      syncPlayerPlayback();
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isInViewRef.current = Boolean(entry?.isIntersecting);
        syncPlayerPlayback();
      },
      { threshold: 0.08 }
    );

    io.observe(sectionEl);
    return () => {
      io.disconnect();
      isInViewRef.current = false;
    };
  }, [syncPlayerPlayback]);

  // Sync Remotion Player play/pause state whenever active round remounts
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const handlePlay: CallbackListener<"play"> = () => {
      userPausedRef.current = false;
      setIsPlaying(true);
    };

    const handlePause: CallbackListener<"pause"> = () => {
      if (
        !isAutoPausingRef.current &&
        isInViewRef.current &&
        !reducedMotionRef.current &&
        cageStateRef.current === "inside"
      ) {
        userPausedRef.current = true;
      }
      setIsPlaying(false);
    };

    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);

    syncPlayerPlayback();
    setIsPlaying(player.isPlaying());

    // Follow-up RAF guarantees reliable playback start after key-based <Player> remount
    const rafId = window.requestAnimationFrame(() => {
      if (playerRef.current === player) {
        syncPlayerPlayback();
        setIsPlaying(player.isPlaying());
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
    };
  }, [activeRound.id, reducedMotion, syncPlayerPlayback]);

  // =========================================================================
  // SMOOTH ROUND SWITCH CHOREOGRAPHY (SCROLL-SWITCH & TAB/PREV/NEXT CLICKS)
  // =========================================================================
  useEffect(() => {
    activeIndexRef.current = activeIndex;

    if (!hasMountedRoundRef.current) {
      hasMountedRoundRef.current = true;
      return;
    }

    if (suppressRoundAnimRef.current) {
      suppressRoundAnimRef.current = false;
      return;
    }

    const targetRound = FIRST_CLASS_ROUNDS[activeIndex] ?? FIRST_CLASS_ROUNDS[0];
    animateClockTo(targetRound.clockTarget, 0.55);

    if (reducedMotionRef.current) return;

    roundBriefTweenRef.current?.kill();
    roundFrameTweenRef.current?.kill();

    if (briefingRef.current) {
      roundBriefTweenRef.current = gsap.fromTo(
        briefingRef.current,
        { y: 14, autoAlpha: 0.2 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.46,
          ease: "power3.out",
          overwrite: true,
          force3D: true,
        }
      );
    }

    if (playerFrameRef.current) {
      roundFrameTweenRef.current = gsap.fromTo(
        playerFrameRef.current,
        { scale: 0.98 },
        {
          scale: 1,
          duration: 0.42,
          ease: "power3.out",
          overwrite: true,
          force3D: true,
        }
      );
    }
  }, [activeIndex, animateClockTo]);

  // Cleanup round & clock tweens on unmount
  useEffect(() => {
    return () => {
      clockTweenRef.current?.kill();
      roundBriefTweenRef.current?.kill();
      roundFrameTweenRef.current?.kill();
    };
  }, []);

  // =========================================================================
  // TRANSITION 3 (3D HINGED OCTAGON GATE WALK-IN) & SCROLL ROUND ENGINE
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
        "--gate-return-threshold"
      );
      const parsed = Number.parseFloat(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 420;
    };

    const mm = gsap.matchMedia();

    // -----------------------------------------------------------------------
    // DESKTOP (>= 48rem & motion enabled):
    //   1. 3D Hinged Double-Leaf Octagon Gate Walk-In
    //   2. Scroll-Driven Round Engine (RD 01 <-> RD 04) + Hard-Scroll Exit
    // -----------------------------------------------------------------------
    mm.add(
      "(min-width: 48rem) and (prefers-reduced-motion: no-preference)",
      () => {
        sectionEl.dataset.gateEngine = "gsap";

        let gateTween: gsap.core.Tween | null = null;
        let scrollAlignTween: gsap.core.Tween | null = null;
        let decayTween: gsap.core.Tween | null = null;
        let decayTimer = 0;
        let anchorBypassTimer = 0;
        let wheelResetTimer = 0;
        let exitFallbackTimer = 0;
        let anchorBypass = false;
        let isInternalScrollDispatch = false;

        let returnAccum = 0;
        let wheelDownAccum = 0;
        let wheelUpAccum = 0;
        let lastRoundSwitchAt = 0;
        let lastScrollY = window.scrollY;
        let wasBelowTopBoundary = false;
        let arrivedTopAt = 0;
        let lastGateStatusOpen: boolean | null = null;

        const RETURN_THRESHOLD = getReturnThreshold();
        const RETURN_DECAY_DELAY = 450;
        const MAX_SINGLE_TICK = 160;
        const ARRIVAL_CUSHION = 180;
        const ROUND_SWITCH_COOLDOWN = 620;
        const WHEEL_ACCUM_THRESHOLD = 48;
        const WHEEL_SINGLE_TICK_THRESHOLD = 24;

        const ctx = gsap.context(() => {
          const overlayEl = sectionEl.querySelector<HTMLElement>(
            "[data-gate-overlay]"
          );
          const leftLeafEl = sectionEl.querySelector<HTMLElement>(
            '[data-gate-leaf="left"]'
          );
          const rightLeafEl = sectionEl.querySelector<HTMLElement>(
            '[data-gate-leaf="right"]'
          );
          const leftPostEl = sectionEl.querySelector<HTMLElement>(
            '[data-gate-post="left"]'
          );
          const rightPostEl = sectionEl.querySelector<HTMLElement>(
            '[data-gate-post="right"]'
          );
          const boltEl = sectionEl.querySelector<HTMLElement>("[data-gate-bolt]");
          const latchEl = sectionEl.querySelector<HTMLElement>("[data-gate-latch]");
          const statusEl = sectionEl.querySelector<HTMLElement>(
            "[data-gate-status]"
          );
          const seamEl = sectionEl.querySelector<HTMLElement>("[data-gate-seam]");
          const interiorEl = sectionEl.querySelector<HTMLElement>(
            "[data-cage-interior]"
          );
          const returnBarEl = sectionEl.querySelector<HTMLElement>(
            "[data-clock-return-bar]"
          );
          const returnPillEl = sectionEl.querySelector<HTMLElement>(
            "[data-clock-return-pill]"
          );

          const syncGateStatus = (progress: number) => {
            const isOpen = progress >= 0.08;
            if (statusEl && isOpen !== lastGateStatusOpen) {
              lastGateStatusOpen = isOpen;
              statusEl.textContent = isOpen
                ? FIGHT_CLOCK_COPY.gateStatusOpen
                : FIGHT_CLOCK_COPY.gateStatusLocked;
              statusEl.dataset.status = isOpen ? "open" : "locked";
            }
            if (overlayEl) {
              overlayEl.dataset.gateState = progress >= 0.99 ? "open" : "locked";
            }
          };

          const dispatchInternalLenisScrollTo = (
            detail: LenisScrollToDetail & { onComplete?: () => void }
          ) => {
            isInternalScrollDispatch = true;
            window.dispatchEvent(
              new CustomEvent("guts:lenis-scroll-to", { detail })
            );
            isInternalScrollDispatch = false;
          };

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
            Boolean(document.querySelector("[data-sport-dimension]"));

          const armAnchorBypass = (durationMs: number) => {
            anchorBypass = true;
            window.clearTimeout(anchorBypassTimer);
            anchorBypassTimer = window.setTimeout(() => {
              anchorBypass = false;
            }, durationMs);
          };

          const scheduleWheelReset = () => {
            window.clearTimeout(wheelResetTimer);
            wheelResetTimer = window.setTimeout(() => {
              wheelDownAccum = 0;
              wheelUpAccum = 0;
            }, 240);
          };

          // Initial CLOSED gate GPU states (you see dark arena & 00:00 through mesh)
          if (overlayEl) {
            gsap.set(overlayEl, { autoAlpha: 1, force3D: true });
          }
          if (boltEl) {
            gsap.set(boltEl, { yPercent: 0, force3D: true });
          }
          if (latchEl) {
            gsap.set(latchEl, {
              xPercent: -50,
              yPercent: -50,
              scale: 1,
              autoAlpha: 1,
              force3D: true,
            });
          }
          if (seamEl) {
            gsap.set(seamEl, { xPercent: -50, autoAlpha: 1, force3D: true });
          }
          if (leftLeafEl) {
            gsap.set(leftLeafEl, {
              rotateY: 0,
              autoAlpha: 1,
              transformOrigin: "left center",
              force3D: true,
            });
          }
          if (rightLeafEl) {
            gsap.set(rightLeafEl, {
              rotateY: 0,
              autoAlpha: 1,
              transformOrigin: "right center",
              force3D: true,
            });
          }
          if (leftPostEl) {
            gsap.set(leftPostEl, {
              xPercent: 0,
              scale: 1,
              autoAlpha: 1,
              transformOrigin: "left center",
              force3D: true,
            });
          }
          if (rightPostEl) {
            gsap.set(rightPostEl, {
              xPercent: 0,
              scale: 1,
              autoAlpha: 1,
              transformOrigin: "right center",
              force3D: true,
            });
          }
          if (interiorEl) {
            gsap.set(interiorEl, {
              scale: 0.9,
              autoAlpha: 0.72,
              transformOrigin: "50% 50%",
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

          // =================================================================
          // PAUSED MASTER TIMELINE: 3D HINGED OCTAGON GATE WALK-IN (0 -> 1)
          // Pure GPU transforms + opacity ONLY (force3D: true)
          // =================================================================
          const gateTl = gsap.timeline({
            paused: true,
            defaults: { force3D: true, ease: "none" },
            onUpdate: () => {
              syncGateStatus(gateTl.progress());
            },
          });

          // 0.00 -> 0.24: Retract bolt, pulse latch, flip status text, fade latch & seam
          if (boltEl) {
            gateTl.to(
              boltEl,
              { yPercent: -85, duration: 0.14, ease: "power2.out" },
              0.0
            );
          }
          if (latchEl) {
            gateTl
              .to(
                latchEl,
                {
                  xPercent: -50,
                  yPercent: -50,
                  scale: 1.05,
                  duration: 0.08,
                  ease: "power2.out",
                },
                0.02
              )
              .to(
                latchEl,
                {
                  xPercent: -50,
                  yPercent: -50,
                  scale: 0.96,
                  autoAlpha: 0,
                  duration: 0.12,
                  ease: "power2.in",
                },
                0.12
              );
          }
          if (seamEl) {
            gateTl.to(
              seamEl,
              { xPercent: -50, autoAlpha: 0, duration: 0.12 },
              0.12
            );
          }

          // 0.16 -> 0.86: True 3D double-leaf hinge swing + posts sweep + forward cage walk-in
          if (leftLeafEl) {
            gateTl
              .to(
                leftLeafEl,
                {
                  rotateY: -82,
                  transformOrigin: "left center",
                  duration: 0.7,
                },
                0.16
              )
              .to(leftLeafEl, { autoAlpha: 0, duration: 0.34 }, 0.52);
          }
          if (rightLeafEl) {
            gateTl
              .to(
                rightLeafEl,
                {
                  rotateY: 82,
                  transformOrigin: "right center",
                  duration: 0.7,
                },
                0.16
              )
              .to(rightLeafEl, { autoAlpha: 0, duration: 0.34 }, 0.52);
          }
          if (leftPostEl) {
            gateTl
              .to(
                leftPostEl,
                { xPercent: -115, scale: 1.32, duration: 0.7 },
                0.16
              )
              .to(leftPostEl, { autoAlpha: 0, duration: 0.3 }, 0.56);
          }
          if (rightPostEl) {
            gateTl
              .to(
                rightPostEl,
                { xPercent: 115, scale: 1.32, duration: 0.7 },
                0.16
              )
              .to(rightPostEl, { autoAlpha: 0, duration: 0.3 }, 0.56);
          }
          if (interiorEl) {
            gateTl.to(
              interiorEl,
              { scale: 1, autoAlpha: 1, duration: 0.7 },
              0.16
            );
          }

          // 0.86 -> 1.00: Settle gate overlay completely clear
          if (overlayEl) {
            gateTl.to(overlayEl, { autoAlpha: 0, duration: 0.14 }, 0.86);
          }

          // Initialize settled vs outside state cleanly
          const initialRect = sectionEl.getBoundingClientRect();
          const initialTopbarH = getTopbarOffset();
          const startSettled = initialRect.top <= initialTopbarH + 24;

          if (startSettled) {
            gateTl.progress(1);
            syncGateStatus(1);
            cageStateRef.current = "inside";
            wasBelowTopBoundary = initialRect.top < initialTopbarH - 8;
            const currentTarget =
              FIRST_CLASS_ROUNDS[activeIndexRef.current]?.clockTarget ?? 10;
            setClockImmediate(currentTarget);
            syncPlayerPlayback();
          } else {
            gateTl.progress(0);
            syncGateStatus(0);
            cageStateRef.current = "outside";
            wasBelowTopBoundary = false;
            setClockImmediate(0);
            syncPlayerPlayback();
          }

          // Allow manual tab/button interaction to open gate cleanly if still outside
          ensureCageOpenRef.current = () => {
            if (cageStateRef.current === "outside") {
              gateTween?.kill();
              scrollAlignTween?.kill();
              gateTl.progress(1);
              syncGateStatus(1);
              cageStateRef.current = "inside";
              isInViewRef.current = true;
              animateClockTo(
                FIRST_CLASS_ROUNDS[activeIndexRef.current]?.clockTarget ?? 10,
                0.55
              );
              syncPlayerPlayback();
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

          // Forward Walk-In: Align flush beneath Topbar (0.38s) -> 3D Gate Swing (1.35s) -> Round 01 (00:00 -> 10:00)
          const walkIntoCage = () => {
            if (cageStateRef.current !== "outside") return;

            cageStateRef.current = "walking";
            wheelDownAccum = 0;
            wheelUpAccum = 0;
            resetReturnGuard(true);

            // Guarantee we enter Round 01 starting from 00:00
            if (activeIndexRef.current !== 0) {
              suppressRoundAnimRef.current = true;
              activeIndexRef.current = 0;
              setActiveIndex(0);
            }
            setClockImmediate(0);

            window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

            const alignedTop = getAlignedSectionTop();
            const alignDistance = Math.abs(window.scrollY - alignedTop);

            const launchGateSwing = () => {
              playSound("octagon-gate");
              gateTween?.kill();
              gateTween = gsap.to(gateTl, {
                progress: 1,
                duration: 1.35,
                ease: "power3.inOut",
                overwrite: true,
                onComplete: () => {
                  const finalTop = getAlignedSectionTop();
                  cageStateRef.current = "inside";
                  wasBelowTopBoundary = false;
                  const now = performance.now();
                  arrivedTopAt = now;
                  lastRoundSwitchAt = now;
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

                  // Animate Fight Clock 00:00 -> 10:00 & launch Remotion player
                  isInViewRef.current = true;
                  animateClockTo(FIRST_CLASS_ROUNDS[0].clockTarget, 0.55);
                  syncPlayerPlayback();
                },
              });
            };

            scrollAlignTween?.kill();
            if (alignDistance > 4) {
              const scrollProxy = { y: window.scrollY };
              scrollAlignTween = gsap.to(scrollProxy, {
                y: alignedTop,
                duration: 0.38,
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
                  launchGateSwing();
                },
              });
            } else {
              window.scrollTo({
                top: alignedTop,
                left: 0,
                behavior: "instant" as ScrollBehavior,
              });
              launchGateSwing();
            }
          };

          // Reverse Exit: Count clock -> 00:00, swing 3D gate shut (1.2s), glide back to #programs
          const exitCageToSection3 = () => {
            if (cageStateRef.current !== "inside") return;

            cageStateRef.current = "walking";
            playSound("octagon-gate", { volumeScale: 0.7 });
            wheelDownAccum = 0;
            wheelUpAccum = 0;
            resetReturnGuard(false);

            window.dispatchEvent(new CustomEvent("guts:lenis-stop"));
            syncPlayerPlayback();

            gateTween?.kill();
            scrollAlignTween?.kill();

            animateClockTo(0, 0.55);

            gateTween = gsap.to(gateTl, {
              progress: 0,
              duration: 1.2,
              ease: "power3.inOut",
              overwrite: true,
              onComplete: () => {
                const topbarH = getTopbarOffset();
                const programsEl = document.querySelector<HTMLElement>(
                  "#programs"
                );
                const targetY = programsEl
                  ? Math.max(
                      0,
                      Math.round(
                        programsEl.getBoundingClientRect().top +
                          window.scrollY -
                          topbarH
                      )
                    )
                  : Math.max(
                      0,
                      Math.round(
                        sectionEl.getBoundingClientRect().top +
                          window.scrollY -
                          topbarH -
                          window.innerHeight * 0.85
                      )
                    );

                const finishExit = (() => {
                  let done = false;
                  return () => {
                    if (done) return;
                    done = true;
                    window.clearTimeout(exitFallbackTimer);
                    cageStateRef.current = "outside";
                    wasBelowTopBoundary = false;
                    lastScrollY = window.scrollY;
                    syncPlayerPlayback();
                    window.dispatchEvent(new CustomEvent("guts:lenis-start"));
                  };
                })();

                window.clearTimeout(exitFallbackTimer);
                exitFallbackTimer = window.setTimeout(finishExit, 1250);

                dispatchInternalLenisScrollTo({
                  target: programsEl ?? targetY,
                  offset: programsEl ? -topbarH : 0,
                  duration: 0.78,
                  lock: true,
                  onComplete: finishExit,
                });
              },
            });
          };

          const snapOpenForTrialJump = () => {
            armAnchorBypass(2400);
            gateTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            gateTl.progress(1);
            syncGateStatus(1);
            cageStateRef.current = "inside";
            wasBelowTopBoundary = true;

            const finalIdx = totalRounds - 1;
            const finalTarget =
              FIRST_CLASS_ROUNDS[finalIdx]?.clockTarget ?? 60;
            if (activeIndexRef.current !== finalIdx) {
              suppressRoundAnimRef.current = true;
              activeIndexRef.current = finalIdx;
              setActiveIndex(finalIdx);
            }
            setClockImmediate(finalTarget);
            syncPlayerPlayback();
          };

          const resetOutsideForUpperJump = () => {
            armAnchorBypass(2400);
            gateTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            cageStateRef.current = "outside";
            wasBelowTopBoundary = false;
            wheelDownAccum = 0;
            wheelUpAccum = 0;

            if (activeIndexRef.current !== 0) {
              suppressRoundAnimRef.current = true;
              activeIndexRef.current = 0;
              setActiveIndex(0);
            }
            setClockImmediate(0);
            syncPlayerPlayback();

            gateTween = gsap.to(gateTl, {
              progress: 0,
              duration: 0.36,
              ease: "power2.out",
              overwrite: true,
              onComplete: () => {
                syncGateStatus(0);
              },
            });
          };

          const normalizeWheelDeltaY = (e: WheelEvent) => {
            if (e.deltaMode === 1) return e.deltaY * 34;
            if (e.deltaMode === 2) return e.deltaY * 300;
            return e.deltaY;
          };

          const getForwardTriggerY = (topbarH: number) =>
            Math.min(window.innerHeight * 0.48, topbarH + 340);

          const onWheel = (e: WheelEvent) => {
            if (isBlocked()) return;

            if (cageStateRef.current === "walking") {
              e.preventDefault();
              e.stopPropagation();
              return;
            }

            if (anchorBypass) return;

            const deltaY = normalizeWheelDeltaY(e);
            if (Math.abs(deltaY) < 0.5) return;

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            // 1. Approaching #first-class from Section 3 -> launch 3D Octagon Gate Walk-In
            if (cageStateRef.current === "outside") {
              if (
                deltaY > 8 &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 120
              ) {
                e.preventDefault();
                e.stopPropagation();
                walkIntoCage();
              }
              return;
            }

            // 2. Inside the cage: check if #first-class is aligned beneath Topbar
            const isAligned = Math.abs(rect.top - topbarH) <= 26;
            if (!isAligned) {
              if (deltaY > 0 && returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            const now = performance.now();

            // Downward Wheel inside cage
            if (deltaY > 0) {
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
              wheelUpAccum = 0;

              if (activeIndexRef.current < totalRounds - 1) {
                e.preventDefault();
                e.stopPropagation();

                if (Math.abs(rect.top - topbarH) > 2) {
                  clampToAlignedTop();
                }

                if (
                  now - arrivedTopAt < ARRIVAL_CUSHION ||
                  now - lastRoundSwitchAt < ROUND_SWITCH_COOLDOWN
                ) {
                  return;
                }

                const mag = Math.abs(deltaY);
                wheelDownAccum += mag;
                scheduleWheelReset();

                if (
                  wheelDownAccum >= WHEEL_ACCUM_THRESHOLD ||
                  mag >= WHEEL_SINGLE_TICK_THRESHOLD
                ) {
                  wheelDownAccum = 0;
                  lastRoundSwitchAt = now;
                  const nextIdx = activeIndexRef.current + 1;
                  activeIndexRef.current = nextIdx;
                  setActiveIndex(nextIdx);
                }
                return;
              }

              // Round 4 (60:00): Absorb brief post-switch trackpad inertia during cooldown,
              // otherwise allow natural Lenis scroll down past hazard stripe into #trial!
              if (now - lastRoundSwitchAt < ROUND_SWITCH_COOLDOWN) {
                e.preventDefault();
                e.stopPropagation();
              } else {
                wheelDownAccum = 0;
              }
              return;
            }

            // Upward Wheel inside cage (deltaY < 0)
            wheelDownAccum = 0;
            e.preventDefault();
            e.stopPropagation();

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

            // Step cleanly back RD 04 -> RD 03 -> RD 02 -> RD 01
            if (activeIndexRef.current > 0) {
              if (now - lastRoundSwitchAt < ROUND_SWITCH_COOLDOWN) {
                return;
              }

              const mag = Math.abs(deltaY);
              wheelUpAccum += mag;
              scheduleWheelReset();

              if (
                wheelUpAccum >= WHEEL_ACCUM_THRESHOLD ||
                mag >= WHEEL_SINGLE_TICK_THRESHOLD
              ) {
                wheelUpAccum = 0;
                lastRoundSwitchAt = now;
                const prevIdx = activeIndexRef.current - 1;
                activeIndexRef.current = prevIdx;
                setActiveIndex(prevIdx);
              }
              return;
            }

            // At Round 1 (activeIndex === 0): Hard-Scroll Return Guard (>= 420px) to exit cage
            if (now - lastRoundSwitchAt < ROUND_SWITCH_COOLDOWN) {
              return;
            }

            decayTween?.kill();
            decayTween = null;

            returnAccum += Math.min(Math.abs(deltaY), MAX_SINGLE_TICK);
            const energy = Math.min(returnAccum / RETURN_THRESHOLD, 1);
            updateReturnVisuals(energy);

            if (energy >= 1) {
              exitCageToSection3();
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
              cageStateRef.current === "walking" ||
              anchorBypass
            ) {
              return;
            }

            const rect = sectionEl.getBoundingClientRect();
            const topbarH = getTopbarOffset();

            if (cageStateRef.current === "outside") {
              if (
                scrollingDown &&
                rect.top <= getForwardTriggerY(topbarH) &&
                rect.bottom > topbarH + 120
              ) {
                walkIntoCage();
              } else if (rect.bottom <= topbarH + 120) {
                gateTl.progress(1);
                syncGateStatus(1);
                cageStateRef.current = "inside";
                wasBelowTopBoundary = true;
                const finalIdx = totalRounds - 1;
                if (activeIndexRef.current !== finalIdx) {
                  suppressRoundAnimRef.current = true;
                  activeIndexRef.current = finalIdx;
                  setActiveIndex(finalIdx);
                }
                setClockImmediate(
                  FIRST_CLASS_ROUNDS[finalIdx]?.clockTarget ?? 60
                );
                syncPlayerPlayback();
              }
              return;
            }

            // cageStateRef.current === "inside"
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
                resetReturnGuard(true);
                gateTl.progress(0);
                syncGateStatus(0);
                cageStateRef.current = "outside";
                wasBelowTopBoundary = false;
                if (activeIndexRef.current !== 0) {
                  suppressRoundAnimRef.current = true;
                  activeIndexRef.current = 0;
                  setActiveIndex(0);
                }
                setClockImmediate(0);
                syncPlayerPlayback();
              }
            }
          };

          const onAnchorClick = (e: MouseEvent) => {
            if (
              document.body.style.overflow === "hidden" ||
              document.documentElement.style.overflow === "hidden"
            ) {
              return;
            }

            const target = e.target as HTMLElement | null;
            const anchor = target?.closest(
              "a[href]"
            ) as HTMLAnchorElement | null;
            if (!anchor) return;

            const rawHref = anchor.getAttribute("href") ?? "";
            const isDownstreamLink =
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
              rawHref === "/#location-map";
            const isUpperLink =
              rawHref === "#hero" ||
              rawHref === "/#hero" ||
              rawHref === "#programs" ||
              rawHref === "/#programs" ||
              rawHref === "#tale-of-the-tape" ||
              rawHref === "/#tale-of-the-tape";
            const isFirstClassLink =
              rawHref === "#first-class" || rawHref === "/#first-class";

            if (isDownstreamLink) {
              snapOpenForTrialJump();
              return;
            }

            if (isUpperLink) {
              resetOutsideForUpperJump();
              return;
            }

            if (isFirstClassLink) {
              armAnchorBypass(1800);
              gateTween?.kill();
              scrollAlignTween?.kill();
              resetReturnGuard(true);
              gateTl.progress(1);
              syncGateStatus(1);
              cageStateRef.current = "inside";
              isInViewRef.current = true;
              wasBelowTopBoundary = false;
              arrivedTopAt = performance.now();
              animateClockTo(
                FIRST_CLASS_ROUNDS[activeIndexRef.current]?.clockTarget ?? 10,
                0.55
              );
              syncPlayerPlayback();
            }
          };

          // Handle programmatic Lenis jumps (e.g. SportDimensionView -> Claim Trial -> #trial)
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
              targetId === "#trial" ||
              targetId === "#faq" ||
              targetId === "#fight-card" ||
              targetId === "#proof" ||
              targetId === "#reviews" ||
              targetId === "#location" ||
              targetId === "#location-map"
            ) {
              snapOpenForTrialJump();
            } else if (
              targetId === "#hero" ||
              targetId === "#programs" ||
              targetId === "#tale-of-the-tape"
            ) {
              resetOutsideForUpperJump();
            }
          };

          const onReplayReturnToCage = () => {
            armAnchorBypass(920);
            gateTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            gateTl.progress(1);
            syncGateStatus(1);
            cageStateRef.current = "inside";
            wasBelowTopBoundary = false;

            const finalIdx = totalRounds - 1;
            const finalTarget =
              FIRST_CLASS_ROUNDS[finalIdx]?.clockTarget ?? 60;
            if (activeIndexRef.current !== finalIdx) {
              suppressRoundAnimRef.current = true;
              activeIndexRef.current = finalIdx;
              setActiveIndex(finalIdx);
            }
            setClockImmediate(finalTarget);

            const settleAt = performance.now() + 720;
            arrivedTopAt = settleAt;
            lastRoundSwitchAt = settleAt;
            isInViewRef.current = true;
            syncPlayerPlayback();
          };

          const onGlobalKeyDown = (e: KeyboardEvent) => {
            if (isBlocked()) return;
            if (e.key !== "Home") return;
            const target = e.target as HTMLElement | null;
            if (sectionEl.contains(target)) return;
            const isEditable =
              target &&
              (target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.tagName === "SELECT" ||
                target.isContentEditable);
            if (isEditable) return;

            resetOutsideForUpperJump();
          };

          const onDimensionalLoopReset = () => {
            armAnchorBypass(1400);
            gateTween?.kill();
            scrollAlignTween?.kill();
            resetReturnGuard(true);

            gateTl.progress(0);
            syncGateStatus(0);
            cageStateRef.current = "outside";
            wasBelowTopBoundary = false;
            wheelDownAccum = 0;
            wheelUpAccum = 0;
            lastScrollY = 0;

            if (activeIndexRef.current !== 0) {
              suppressRoundAnimRef.current = true;
              activeIndexRef.current = 0;
              setActiveIndex(0);
            }
            setClockImmediate(0);
            syncPlayerPlayback();
          };

          window.addEventListener("wheel", onWheel, {
            passive: false,
            capture: true,
          });
          window.addEventListener("scroll", onWindowScroll, { passive: true });
          window.addEventListener("keydown", onGlobalKeyDown, true);
          window.addEventListener("guts:lenis-scroll-to", onLenisScrollTo);
          window.addEventListener(
            "guts:replay-return-to-cage",
            onReplayReturnToCage
          );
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
              "guts:replay-return-to-cage",
              onReplayReturnToCage
            );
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
          window.clearTimeout(wheelResetTimer);
          window.clearTimeout(exitFallbackTimer);
          gateTween?.kill();
          scrollAlignTween?.kill();
          decayTween?.kill();
          if (cageStateRef.current === "walking") {
            window.dispatchEvent(new CustomEvent("guts:lenis-start"));
          }
          ensureCageOpenRef.current = null;
          cageStateRef.current = "inside";
          delete sectionEl.dataset.gateEngine;
          ctx.revert();
        };
      }
    );

    // -----------------------------------------------------------------------
    // MOBILE (< 48rem): Zero Scroll Hijacking, Gate Hidden, Smooth Tab Engine
    // -----------------------------------------------------------------------
    mm.add(
      "(max-width: 47.9375rem) and (prefers-reduced-motion: no-preference)",
      () => {
        delete sectionEl.dataset.gateEngine;
        cageStateRef.current = "inside";
        setClockImmediate(
          FIRST_CLASS_ROUNDS[activeIndexRef.current]?.clockTarget ?? 10
        );
        syncPlayerPlayback();
        return undefined;
      }
    );

    // -----------------------------------------------------------------------
    // REDUCED MOTION: Settled Immediately, Zero Scroll Trapping
    // -----------------------------------------------------------------------
    mm.add("(prefers-reduced-motion: reduce)", () => {
      delete sectionEl.dataset.gateEngine;
      cageStateRef.current = "inside";
      setClockImmediate(
        FIRST_CLASS_ROUNDS[activeIndexRef.current]?.clockTarget ?? 10
      );
      syncPlayerPlayback();
      return undefined;
    });

    return () => mm.revert();
  }, [animateClockTo, setClockImmediate, syncPlayerPlayback, totalRounds]);

  // =========================================================================
  // INTERACTIVE CONTROLS (TABS, KEYBOARD, PREV/NEXT, PLAY/PAUSE)
  // =========================================================================
  const handleSelectRound = useCallback(
    (index: number) => {
      ensureCageOpenRef.current?.();
      const clamped = Math.max(0, Math.min(totalRounds - 1, index));
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
    },
    [totalRounds]
  );

  const handleStepRound = useCallback(
    (delta: number) => {
      ensureCageOpenRef.current?.();
      setActiveIndex((prev) => {
        const next = Math.max(0, Math.min(totalRounds - 1, prev + delta));
        activeIndexRef.current = next;
        return next;
      });
    },
    [totalRounds]
  );

  const handleTabKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
      let nextIdx: number | null = null;
      if (event.key === "ArrowRight") {
        nextIdx = (idx + 1) % totalRounds;
      } else if (event.key === "ArrowLeft") {
        nextIdx = (idx - 1 + totalRounds) % totalRounds;
      } else if (event.key === "Home") {
        nextIdx = 0;
      } else if (event.key === "End") {
        nextIdx = totalRounds - 1;
      }

      if (nextIdx !== null) {
        event.preventDefault();
        ensureCageOpenRef.current?.();
        activeIndexRef.current = nextIdx;
        setActiveIndex(nextIdx);
        tabRefs.current[nextIdx]?.focus();
      }
    },
    [totalRounds]
  );

  const handleTogglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      userPausedRef.current = true;
      player.pause();
    } else {
      userPausedRef.current = false;
      player.play();
    }
  }, []);

  const activeTabId = `fight-clock-tab-${activeRound.id}`;
  const activePanelId = `fight-clock-panel-${activeRound.id}`;

  return (
    <section
      ref={sectionRef}
      id="first-class"
      data-clock-stage="true"
      data-active-round={activeRound.id}
      data-active-index={activeIndex}
      aria-labelledby="fight-clock-heading"
      className="clock-stage-section relative w-full"
    >
      <h2 id="fight-clock-heading" className="sr-only">
        {FIGHT_CLOCK_COPY.sectionHeading}
      </h2>

      {/* ===================================================================
          TOP HARD-SCROLL RETURN GUARD HUD (GSAP DRIVEN)
         =================================================================== */}
      <div
        data-clock-return-guard="true"
        className="clock-return-guard"
        aria-hidden="true"
      >
        <div className="clock-return-bar-track">
          <div data-clock-return-bar="true" className="clock-return-bar-fill" />
        </div>
        <div data-clock-return-pill="true" className="clock-return-pill">
          <span className="clock-return-pill-dot" />
          <span className="clock-return-pill-text hud-tabular">
            {FIGHT_CLOCK_COPY.returnGuardLabel}
          </span>
        </div>
      </div>

      {/* ===================================================================
          3D HINGED DOUBLE-LEAF OCTAGON CAGE GATE OVERLAY (TRANSITION 3)
          Semi-transparent matte-black chain-link mesh lets the live arena
          & 00:00 clock shine through; pointer-events: none preserves full
          interactivity while GSAP drives hinge swing & forward walk-in.
         =================================================================== */}
      <div
        data-gate-overlay="true"
        data-gate-state="locked"
        aria-hidden="true"
        className="octagon-gate-overlay"
      >
        {/* Left & Right Heavy Padded Matte-Steel Vertical Cage Posts */}
        <div
          data-gate-post="left"
          className="octagon-gate-post octagon-gate-post-left"
        >
          <span className="octagon-gate-post-pad" />
          <span className="octagon-gate-post-trim" />
        </div>
        <div
          data-gate-post="right"
          className="octagon-gate-post octagon-gate-post-right"
        >
          <span className="octagon-gate-post-pad" />
          <span className="octagon-gate-post-trim" />
        </div>

        {/* 3D Perspective Hinged Double-Leaf Stage */}
        <div className="octagon-gate-leaves-stage">
          {/* Left Hinged Chain-Link Leaf (transform-origin: left center) */}
          <div
            data-gate-leaf="left"
            className="octagon-gate-leaf octagon-gate-leaf-left"
          >
            <div className="octagon-gate-rail octagon-gate-rail-top" />
            <ChainLinkMeshSvg patternId="octagon-mesh-left" />
            <div className="octagon-gate-rail octagon-gate-rail-bottom" />
          </div>

          {/* Right Hinged Chain-Link Leaf (transform-origin: right center) */}
          <div
            data-gate-leaf="right"
            className="octagon-gate-leaf octagon-gate-leaf-right"
          >
            <div className="octagon-gate-rail octagon-gate-rail-top" />
            <ChainLinkMeshSvg patternId="octagon-mesh-right" />
            <div className="octagon-gate-rail octagon-gate-rail-bottom" />
          </div>

          {/* Center Leaf Split Seam */}
          <div data-gate-seam="true" className="octagon-gate-seam" />

          {/* Brushed-Steel Vertical Center Latch Badge */}
          <div data-gate-latch="true" className="octagon-gate-latch">
            <div className="octagon-gate-latch-header">
              <Lock className="h-[var(--space-3)] w-[var(--space-3)] text-[var(--color-red)]" />
              <span
                className="octagon-gate-latch-bolt"
                data-gate-bolt="true"
              />
              <span className="octagon-gate-latch-code hud-tabular">
                OCTAGON // 04
              </span>
            </div>
            <span
              data-gate-status="true"
              data-status="locked"
              className="octagon-gate-status hud-tabular"
            >
              {FIGHT_CLOCK_COPY.gateStatusLocked}
            </span>
          </div>
        </div>
      </div>

      {/* ===================================================================
          INSIDE THE CAGE ARENA — THE 60-MINUTE FIGHT CLOCK
         =================================================================== */}
      <div data-cage-interior="true" className="clock-cage-interior">
        {/* TOP BROADCAST HUD RAIL (CLOCK | ECG WAVEFORM | 4-SEGMENT SCRUBBER) */}
        <div className="clock-hud-bar">
          <div className="clock-hud-inner">
            {/* LEFT: Eyebrow + Live Anton Tabular Fight Clock */}
            <div className="clock-hud-left">
              <p className="eyebrow clock-hud-eyebrow">
                {FIGHT_CLOCK_COPY.eyebrow}
              </p>
              <div className="clock-readout-row">
                <span
                  ref={clockDigitsRef}
                  data-clock-digits="true"
                  data-clock-initial={FIGHT_CLOCK_COPY.clockInitial}
                  data-clock-target={activeRound.clockDisplay}
                  aria-live="polite"
                  className="clock-digits hud-tabular"
                >
                  {FIRST_CLASS_ROUNDS[0].clockDisplay}
                </span>
                <div className="clock-readout-meta hud-tabular">
                  <span className="clock-readout-window">
                    {activeRound.timeRange}
                  </span>
                  <span className="clock-readout-unit">
                    60:00 FIRST CLASS
                  </span>
                </div>
              </div>
            </div>

            {/* CENTER: Live 1-Line SVG ECG Intensity Waveform */}
            <div
              data-clock-ecg="true"
              data-intensity-tone={activeRound.intensityTone}
              className="clock-ecg-box"
              aria-label={`Round intensity waveform: ${activeRound.intensity}`}
              role="img"
            >
              <div className="clock-ecg-meta">
                <span className="clock-ecg-label">EFFORT TRACE</span>
                <span className="clock-ecg-phase hud-tabular">
                  {activeRound.intensity}
                </span>
              </div>
              <svg
                viewBox="0 0 320 44"
                preserveAspectRatio="none"
                className="clock-ecg-svg"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="22"
                  x2="320"
                  y2="22"
                  className="clock-ecg-axis"
                />
                <path
                  d={ECG_WAVEFORM_PATHS[activeRound.id]}
                  className="clock-ecg-path-ghost"
                />
                <path
                  key={activeRound.id}
                  d={ECG_WAVEFORM_PATHS[activeRound.id]}
                  pathLength={100}
                  className="clock-ecg-path"
                />
              </svg>
            </div>

            {/* RIGHT: Clickable 4-Segment Round Scrubber + Prev/Next Controls */}
            <div className="clock-scrubber-group">
              <div className="clock-scrubber-header">
                <span className="clock-scrubber-label hud-tabular">
                  SELECT ROUND · {activeRound.index} / 04
                </span>
                <div className="clock-step-controls">
                  <button
                    type="button"
                    onClick={() => handleStepRound(-1)}
                    disabled={activeIndex === 0}
                    aria-label="Previous round"
                    className="clock-step-btn"
                  >
                    <ChevronLeft
                      aria-hidden="true"
                      className="h-[var(--space-4)] w-[var(--space-4)]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepRound(1)}
                    disabled={activeIndex === totalRounds - 1}
                    aria-label="Next round"
                    className="clock-step-btn"
                  >
                    <ChevronRight
                      aria-hidden="true"
                      className="h-[var(--space-4)] w-[var(--space-4)]"
                    />
                  </button>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="First class 60-minute rounds"
                className="clock-scrubber-rail"
              >
                {FIRST_CLASS_ROUNDS.map((round, idx) => {
                  const isActive = idx === activeIndex;
                  const isDone = idx < activeIndex;
                  return (
                    <button
                      key={round.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`fight-clock-tab-${round.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`fight-clock-panel-${round.id}`}
                      tabIndex={isActive ? 0 : -1}
                      data-round-tab={round.id}
                      data-round-index={idx}
                      data-active={isActive ? "true" : "false"}
                      data-done={isDone ? "true" : "false"}
                      onClick={() => handleSelectRound(idx)}
                      onKeyDown={(event) => handleTabKeyDown(event, idx)}
                      className="clock-scrubber-btn hud-tabular"
                    >
                      <span className="clock-scrubber-code">{round.code}</span>
                      <span className="clock-scrubber-mins">
                        {round.minuteLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            SPLIT CINEMA STAGE (~55% REMOTION PLAYER / ~45% ROUND BRIEFING)
            Calibrated to fit 100% above the fold on 1366x768 & 1440x900
           ================================================================= */}
        <div className="clock-split-shell">
          <div className="clock-split-grid">
            {/* LEFT (~55%): 16:9 Remotion Player + Fight Red Corner Brackets */}
            <div className="clock-media-col">
              <div className="clock-player-wrap">
                <div
                  ref={playerFrameRef}
                  className="clock-player-frame relative aspect-video w-full"
                >
                  <span
                    aria-hidden="true"
                    className="clock-bracket clock-bracket-tl"
                  />
                  <span
                    aria-hidden="true"
                    className="clock-bracket clock-bracket-tr"
                  />
                  <span
                    aria-hidden="true"
                    className="clock-bracket clock-bracket-bl"
                  />
                  <span
                    aria-hidden="true"
                    className="clock-bracket clock-bracket-br"
                  />

                  <Player
                    key={activeRound.id}
                    ref={playerRef}
                    component={RoundShowcaseVideo}
                    inputProps={playerInputProps}
                    durationInFrames={ROUND_VIDEO_DURATION}
                    fps={ROUND_VIDEO_FPS}
                    compositionWidth={ROUND_VIDEO_WIDTH}
                    compositionHeight={ROUND_VIDEO_HEIGHT}
                    loop
                    autoPlay={false}
                    clickToPlay
                    acknowledgeRemotionLicense
                    style={{ width: "100%", height: "100%" }}
                  />
                </div>

                {/* Compact Broadcast Controls Deck */}
                <div className="clock-player-controls">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={
                      isPlaying
                        ? `Pause ${activeRound.title} preview`
                        : `Play ${activeRound.title} preview`
                    }
                    className="clock-play-btn hud-tabular"
                  >
                    {isPlaying ? (
                      <Pause
                        aria-hidden="true"
                        className="h-[var(--space-3)] w-[var(--space-3)]"
                      />
                    ) : (
                      <Play
                        aria-hidden="true"
                        className="h-[var(--space-3)] w-[var(--space-3)]"
                      />
                    )}
                    <span>{isPlaying ? "PAUSE" : "PLAY"}</span>
                  </button>

                  <div className="clock-player-meta hud-tabular">
                    <span className="clock-live-tag">
                      <span
                        className="live-dot h-[var(--space-2)] w-[var(--space-2)]"
                        aria-hidden="true"
                      />
                      <span>LIVE FEED // {activeRound.code}</span>
                    </span>
                    <span className="clock-window-pill">
                      {activeRound.timeRange}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT (~45%): Gamified Minimalist Round Briefing Panel */}
            <div
              ref={briefingRef}
              id={activePanelId}
              role="tabpanel"
              aria-labelledby={activeTabId}
              data-round-briefing="true"
              data-intensity-tone={activeRound.intensityTone}
              className="clock-briefing-panel"
            >
              {/* Top Round Badge + Qualitative Intensity Pill */}
              <div className="clock-briefing-top">
                <span className="clock-round-badge hud-tabular">
                  {activeRound.roundBadge}
                </span>
                <span
                  data-intensity-tone={activeRound.intensityTone}
                  className="clock-intensity-pill hud-tabular"
                >
                  {activeRound.intensity}
                </span>
              </div>

              {/* Giant Anton Round Title + Verified Copy */}
              <div className="clock-briefing-body">
                <h3 className="clock-round-title">{activeRound.title}</h3>
                <p className="clock-round-copy">{activeRound.copy}</p>
              </div>

              {/* 3 Crisp Tactical Focus Chips */}
              <ul className="clock-cue-list" aria-label="Round focus cues">
                {activeRound.cues.map((cue, idx) => (
                  <li key={cue} className="clock-cue-chip hud-tabular">
                    <span className="clock-cue-index">{`0${idx + 1}`}</span>
                    <span>{cue}</span>
                  </li>
                ))}
              </ul>

              {/* Footer Band: Scroll Next Cue (RD 01–03) OR Round 4 Final Bell Offer Payoff */}
              {isFinalRound ? (
                <div className="clock-payoff-plate">
                  <div className="clock-payoff-header">
                    <p className="clock-payoff-kicker">
                      <span>{FIGHT_CLOCK_COPY.offerKickerPrefix} </span>
                      <span className="text-[var(--color-red)]">
                        {FIGHT_CLOCK_COPY.offerKickerAccent}
                      </span>
                    </p>
                    <span className="clock-payoff-tag hud-tabular">
                      60:00 // FINAL BELL
                    </span>
                  </div>

                  {activeRound.offerCallout && (
                    <p className="clock-payoff-copy">
                      {activeRound.offerCallout}
                    </p>
                  )}

                  <div className="clock-payoff-actions">
                    <a
                      href={FIGHT_CLOCK_COPY.offerHref}
                      className="cta-primary clock-payoff-cta"
                    >
                      {FIGHT_CLOCK_COPY.offerCtaLabel}
                    </a>
                    <a
                      href={FIGHT_CLOCK_COPY.phoneHref}
                      className="hero-btn-secondary clock-payoff-phone hud-tabular"
                    >
                      {FIGHT_CLOCK_COPY.phoneLabel}
                    </a>
                  </div>
                </div>
              ) : (
                <div className="clock-next-footer">
                  <span className="clock-scroll-cue hud-tabular">
                    {FIGHT_CLOCK_COPY.nextRoundCue}
                  </span>
                  {nextRound && (
                    <button
                      type="button"
                      onClick={() => handleSelectRound(activeIndex + 1)}
                      className="clock-next-btn hud-tabular"
                    >
                      <span>{`NEXT: ${nextRound.code} · ${nextRound.title}`}</span>
                      <ChevronRight
                        aria-hidden="true"
                        className="h-[var(--space-4)] w-[var(--space-4)]"
                      />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
