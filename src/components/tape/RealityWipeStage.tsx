"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import gsap from "gsap";
import { MoveHorizontal } from "lucide-react";
import { TAPE_STAGE_COPY } from "@/data/taleOfTheTape";
import { WireframeTreadmill } from "@/components/tape/WireframeTreadmill";

export interface RealityWipeStageHandle {
  playHintGlide: () => void;
  cancelHintGlide: () => void;
}

export interface RealityWipeStageProps {
  children?: React.ReactNode;
  initialSplit?: number;
}

const MIN_SPLIT = 10;
const MAX_SPLIT = 90;
const KEY_STEP = 5;
const KEY_STEP_LARGE = 10;

export const RealityWipeStage = forwardRef<
  RealityWipeStageHandle,
  RealityWipeStageProps
>(function RealityWipeStage({ children, initialSplit = 50 }, ref) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const splitReadoutRef = useRef<HTMLSpanElement | null>(null);
  const splitValueRef = useRef<number>(initialSplit);
  const isDraggingRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const hasInteractedRef = useRef<boolean>(false);
  const hasPlayedHintRef = useRef<boolean>(false);
  const hintTimelineRef = useRef<gsap.core.Timeline | null>(null);

  const applySplit = useCallback((rawPct: number) => {
    const clamped = Math.max(MIN_SPLIT, Math.min(MAX_SPLIT, rawPct));
    splitValueRef.current = clamped;

    const stageEl = stageRef.current;
    if (stageEl) {
      stageEl.style.setProperty("--wipe-pct", `${clamped}%`);
    }

    const rounded = Math.round(clamped);
    const handleEl = handleRef.current;
    if (handleEl) {
      handleEl.setAttribute("aria-valuenow", String(rounded));
      handleEl.setAttribute(
        "aria-valuetext",
        `${rounded}% Regular Gym, ${100 - rounded}% Guts Fight Club`
      );
    }

    if (splitReadoutRef.current) {
      splitReadoutRef.current.textContent = `${String(rounded).padStart(2, "0")}/${String(100 - rounded).padStart(2, "0")}`;
    }
  }, []);

  const cancelHintGlide = useCallback(() => {
    if (hintTimelineRef.current) {
      hintTimelineRef.current.kill();
      hintTimelineRef.current = null;
    }
    const stageEl = stageRef.current;
    if (stageEl) {
      stageEl.removeAttribute("data-hinting");
    }
  }, []);

  const playHintGlide = useCallback(() => {
    if (
      hasInteractedRef.current ||
      hasPlayedHintRef.current ||
      isDraggingRef.current
    ) {
      return;
    }
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const stageEl = stageRef.current;
    if (!stageEl) return;

    hasPlayedHintRef.current = true;
    cancelHintGlide();
    stageEl.setAttribute("data-hinting", "true");

    const proxy = { pct: splitValueRef.current };
    const tl = gsap.timeline({
      delay: 0.25,
      onUpdate: () => {
        if (hasInteractedRef.current || isDraggingRef.current) {
          cancelHintGlide();
          return;
        }
        applySplit(proxy.pct);
      },
      onComplete: () => {
        stageEl.removeAttribute("data-hinting");
        hintTimelineRef.current = null;
      },
    });

    tl.to(proxy, {
      pct: 56,
      duration: 0.45,
      ease: "power2.inOut",
    })
      .to(proxy, {
        pct: 46,
        duration: 0.65,
        ease: "power2.inOut",
      })
      .to(proxy, {
        pct: 50,
        duration: 0.45,
        ease: "power3.out",
      });

    hintTimelineRef.current = tl;
  }, [applySplit, cancelHintGlide]);

  useImperativeHandle(
    ref,
    () => ({
      playHintGlide,
      cancelHintGlide,
    }),
    [playHintGlide, cancelHintGlide]
  );

  useEffect(() => {
    return () => {
      cancelHintGlide();
    };
  }, [cancelHintGlide]);

  const computePctFromClientX = useCallback((clientX: number): number => {
    const stageEl = stageRef.current;
    if (!stageEl) return splitValueRef.current;
    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0) return splitValueRef.current;
    return ((clientX - rect.left) / rect.width) * 100;
  }, []);

  const beginActiveDrag = useCallback(
    (pointerId: number) => {
      const stageEl = stageRef.current;
      if (!stageEl) return;

      hasInteractedRef.current = true;
      cancelHintGlide();
      isDraggingRef.current = true;
      activePointerIdRef.current = pointerId;
      stageEl.setAttribute("data-dragging", "true");
      try {
        stageEl.setPointerCapture(pointerId);
      } catch {
        // Ignore capture failures on synthetic pointer events
      }
    },
    [cancelHintGlide]
  );

  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const target = e.target as HTMLElement | null;
      const onHandle = Boolean(target?.closest('[data-tape-wipe-handle="true"]'));
      // Only engage slide when user explicitly holds the Fight Red octagon handle
      if (!onHandle) return;
      beginActiveDrag(e.pointerId);
    },
    [beginActiveDrag]
  );

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current || activePointerIdRef.current !== e.pointerId) {
        return;
      }
      applySplit(computePctFromClientX(e.clientX));
    },
    [applySplit, computePctFromClientX]
  );

  const stopDragging = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || activePointerIdRef.current !== e.pointerId) {
      return;
    }
    isDraggingRef.current = false;
    activePointerIdRef.current = null;
    const stageEl = stageRef.current;
    if (stageEl) {
      stageEl.removeAttribute("data-dragging");
      try {
        if (stageEl.hasPointerCapture(e.pointerId)) {
          stageEl.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Safe cleanup
      }
    }
  }, []);

  const handleSliderKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
      switch (e.key) {
        case "ArrowLeft":
        case "ArrowDown":
          e.preventDefault();
          hasInteractedRef.current = true;
          cancelHintGlide();
          applySplit(splitValueRef.current - step);
          break;
        case "ArrowRight":
        case "ArrowUp":
          e.preventDefault();
          hasInteractedRef.current = true;
          cancelHintGlide();
          applySplit(splitValueRef.current + step);
          break;
        case "Home":
          e.preventDefault();
          hasInteractedRef.current = true;
          cancelHintGlide();
          applySplit(MIN_SPLIT);
          break;
        case "End":
          e.preventDefault();
          hasInteractedRef.current = true;
          cancelHintGlide();
          applySplit(MAX_SPLIT);
          break;
        default:
          break;
      }
    },
    [applySplit, cancelHintGlide]
  );

  return (
    <div className="relative w-full">
      <div
        ref={stageRef}
        data-tape-wipe-stage="true"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
        className="tape-wipe-stage relative w-full select-none overflow-hidden"
        style={
          {
            "--wipe-pct": `${initialSplit}%`,
          } as React.CSSProperties
        }
      >
        {/* Architectural Hairline Corner Targeting Brackets */}
        <span
          aria-hidden="true"
          className="tape-stage-corner tape-stage-corner-tl"
        />
        <span
          aria-hidden="true"
          className="tape-stage-corner tape-stage-corner-tr"
        />
        <span
          aria-hidden="true"
          className="tape-stage-corner tape-stage-corner-bl"
        />
        <span
          aria-hidden="true"
          className="tape-stage-corner tape-stage-corner-br"
        />

        {/* ===============================================================
            RIGHT LAYER (BASE): GUTS FIGHT CLUB — LIVE ARENA
           =============================================================== */}
        <div
          data-tape-pane="guts"
          className="tape-pane-guts absolute inset-[var(--space-0)] flex flex-col justify-between p-[var(--space-4)] sm:p-[var(--space-6)] md:p-[var(--space-7)]"
        >
          {/* 3D Heavy Bag Mount Slot (Right Half Centerpiece) */}
          <div className="pointer-events-none absolute inset-y-[var(--space-0)] right-[var(--space-0)] flex w-1/2 items-center justify-center">
            {children}
          </div>

          {/* Top-Right HUD Corner Badge */}
          <div className="relative z-[var(--z-stage)] flex items-start justify-end">
            <div className="tape-corner-badge tape-corner-badge-guts hud-tabular">
              <span
                aria-hidden="true"
                className="live-dot inline-block h-[var(--space-2)] w-[var(--space-2)] shrink-0"
              />
              <span>
                {TAPE_STAGE_COPY.gutsCornerShort}
                <span className="hidden sm:inline">
                  {" "}
                  {TAPE_STAGE_COPY.gutsCornerDetail}
                </span>
              </span>
            </div>
          </div>

          {/* Bottom-Right Live Arena Reality Callouts */}
          <div className="relative z-[var(--z-stage)] ml-auto flex max-w-[46%] flex-col items-end text-right md:max-w-md">
            <p className="font-[family-name:var(--font-display)] text-[length:var(--text-display-sm)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase md:text-[length:var(--text-display-md)]">
              {TAPE_STAGE_COPY.gutsHeadline}
            </p>
            <ul
              aria-label="Guts Fight Club attributes"
              className="mt-[var(--space-2)] flex flex-col items-end gap-y-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase sm:mt-[var(--space-3)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-[var(--space-3)] sm:text-[length:var(--text-eyebrow)]"
            >
              {TAPE_STAGE_COPY.gutsCallouts.map((item, idx) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-[var(--space-2)] sm:gap-[var(--space-3)]"
                >
                  {idx > 0 ? (
                    <span
                      aria-hidden="true"
                      className="hidden text-[var(--color-red)] sm:inline"
                    >
                      ·
                    </span>
                  ) : null}
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ===============================================================
            LEFT LAYER (CLIPPED OVERLAY): REGULAR GYM — DEAD ZONE
           =============================================================== */}
        <div
          data-tape-pane="gym"
          className="tape-pane-gym tape-scanlines absolute inset-[var(--space-0)] flex flex-col justify-between p-[var(--space-4)] sm:p-[var(--space-6)] md:p-[var(--space-7)]"
        >
          {/* Architectural Hairline Wireframe Treadmill Backdrop (Left Half) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[var(--space-0)] left-[var(--space-0)] flex w-1/2 items-center justify-center px-[var(--space-3)] sm:px-[var(--space-6)]"
          >
            <WireframeTreadmill className="h-auto w-full max-w-[var(--tape-bag-stage-w)] opacity-85" />
          </div>

          {/* Top-Left Muted Corner Badge */}
          <div className="relative z-[var(--z-stage)] flex items-start justify-start">
            <div className="tape-corner-badge tape-corner-badge-gym hud-tabular">
              <span
                aria-hidden="true"
                className="inline-block h-[var(--space-2)] w-[var(--space-2)] shrink-0 bg-[var(--color-tape-gym-dim)]"
              />
              <span>
                {TAPE_STAGE_COPY.gymCornerShort}
                <span className="hidden sm:inline">
                  {" "}
                  {TAPE_STAGE_COPY.gymCornerDetail}
                </span>
              </span>
            </div>
          </div>

          {/* Bottom-Left Sterile Dead Zone Callouts */}
          <div className="relative z-[var(--z-stage)] mr-auto flex max-w-[46%] flex-col items-start text-left md:max-w-md">
            <p className="font-[family-name:var(--font-display)] text-[length:var(--text-display-sm)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-tape-gym-ink)] uppercase md:text-[length:var(--text-display-md)]">
              {TAPE_STAGE_COPY.gymHeadline}
            </p>
            <ul
              aria-label="Regular Gym attributes"
              className="mt-[var(--space-2)] flex flex-col items-start gap-y-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-tape-gym-ink)] uppercase sm:mt-[var(--space-3)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-start sm:gap-x-[var(--space-3)] sm:text-[length:var(--text-eyebrow)]"
            >
              {TAPE_STAGE_COPY.gymCallouts.map((item, idx) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-[var(--space-2)] sm:gap-[var(--space-3)]"
                >
                  {idx > 0 ? (
                    <span
                      aria-hidden="true"
                      className="hidden text-[var(--color-tape-gym-dim)] sm:inline"
                    >
                      ·
                    </span>
                  ) : null}
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ===============================================================
            DRAGGABLE FIGHT RED BLADE + OCTAGON HANDLE
           =============================================================== */}
        <div className="tape-wipe-divider" aria-hidden="false">
          <div aria-hidden="true" className="tape-wipe-blade" />

          <div
            ref={handleRef}
            data-tape-wipe-handle="true"
            role="slider"
            tabIndex={0}
            aria-label="Compare Regular Gym and Guts Fight Club"
            aria-valuemin={MIN_SPLIT}
            aria-valuemax={MAX_SPLIT}
            aria-valuenow={initialSplit}
            aria-valuetext={`${initialSplit}% Regular Gym, ${100 - initialSplit}% Guts Fight Club`}
            onKeyDown={handleSliderKeyDown}
            className="tape-wipe-handle-focus"
          >
            <span className="tape-wipe-handle">
              <MoveHorizontal
                aria-hidden="true"
                className="h-[var(--space-4)] w-[var(--space-4)] text-[var(--color-white)]"
              />
            </span>
          </div>
        </div>
      </div>

      {/* Minimalist Bottom Telemetry Strip Under Stage */}
      <div className="flex items-center justify-between gap-[var(--space-3)] border-x border-b border-[var(--color-border-dark)] bg-[var(--color-obsidian-deep)] px-[var(--space-4)] py-[var(--space-2)]">
        <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-muted)] uppercase sm:tracking-[var(--tracking-eyebrow)]">
          REALITY WIPE // DRAG BLADE
          <span className="hidden sm:inline"> OR USE ARROW KEYS</span>
        </span>
        <span
          ref={splitReadoutRef}
          aria-hidden="true"
          className="hud-tabular shrink-0 font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-canvas)] uppercase"
        >
          {String(initialSplit).padStart(2, "0")}/
          {String(100 - initialSplit).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
});
