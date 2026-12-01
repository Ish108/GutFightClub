"use client";

import React from "react";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { FirstClassRound } from "@/data/firstClassRounds";

export const ROUND_VIDEO_WIDTH = 1280;
export const ROUND_VIDEO_HEIGHT = 720;
export const ROUND_VIDEO_FPS = 30;
export const ROUND_VIDEO_DURATION = 180;

export type RoundShowcaseVideoProps = {
  round: FirstClassRound;
};

/* ============================================================================
   1. SEAMLESS KEN BURNS BACKDROP + ROUND-CALIBRATED LIGHTING
   ============================================================================ */
function RoundBackdropLayer({ round }: { round: FirstClassRound }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // Seamless cyclic loop curve so frame 0 and frame 180 connect smoothly
  const loopAngle = (frame / durationInFrames) * Math.PI * 2;
  const zoom = 1.075 - Math.cos(loopAngle) * 0.04;
  const driftX = Math.sin(loopAngle) * 18;
  const driftY = Math.cos(loopAngle) * 8;

  // Pads & Bags rhythmic crimson strike flash every 60 frames
  const strikeLocal = frame % 60;
  const padsFlash =
    round.id === "pads-bags"
      ? interpolate(strikeLocal, [0, 3, 16], [0.28, 0.14, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Conditioning transitions from crimson output into Warm Canvas recovery glow
  const recoveryWash =
    round.id === "conditioning"
      ? interpolate(frame, [90, 145, 179], [0, 0.24, 0.18], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.inOut(Easing.cubic),
        })
      : 0;

  const conditioningHeat =
    round.id === "conditioning"
      ? interpolate(frame, [0, 90, 130], [0.22, 0.18, 0.02], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const scanProgress = (frame % 180) / 180;
  const scanX = interpolate(scanProgress, [0, 1], [-220, ROUND_VIDEO_WIDTH + 220]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "var(--color-obsidian-deep)",
        overflow: "hidden",
      }}
    >
      {/* Full-bleed authentic club photography with seamless Ken Burns */}
      <AbsoluteFill
        style={{
          transform: `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`,
          transformOrigin: "50% 50%",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={round.image}
          alt={round.imageAlt}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            filter:
              round.id === "pads-bags"
                ? "contrast(1.14) saturate(0.95) brightness(0.62)"
                : round.id === "conditioning"
                  ? "contrast(1.06) saturate(0.86) brightness(0.64)"
                  : "contrast(1.08) saturate(0.88) brightness(0.66)",
          }}
        />
      </AbsoluteFill>

      {/* Dark editorial radial vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 78% 76% at 54% 46%, var(--color-scrim-soft) 0%, var(--color-scrim-mid) 56%, var(--color-obsidian-deep) 100%)",
        }}
      />

      {/* Top/Bottom + Left legibility scrims */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, var(--color-scrim-mid) 0%, transparent 26%, transparent 52%, var(--color-scrim-heavy) 100%)",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, var(--color-scrim-heavy) 0%, var(--color-scrim-mid) 34%, transparent 72%)",
        }}
      />

      {/* Round-specific atmospheric lighting */}
      {round.id === "warm-up" && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse 52% 48% at 78% 36%, var(--color-red-glow) 0%, transparent 70%)",
            opacity: 0.65 + 0.25 * Math.sin(loopAngle * 2),
          }}
        />
      )}

      {round.id === "technique" && (
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: 180,
            transform: `translate3d(${scanX.toFixed(1)}px, 0, 0)`,
            background:
              "linear-gradient(90deg, transparent 0%, var(--color-watermark-stroke) 50%, transparent 100%)",
            opacity: 0.3,
          }}
        />
      )}

      {round.id === "pads-bags" && (
        <AbsoluteFill
          style={{
            backgroundColor: "var(--color-red)",
            opacity: padsFlash,
            mixBlendMode: "screen",
          }}
        />
      )}

      {round.id === "conditioning" && (
        <>
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 62% 54% at 68% 48%, var(--color-red-glow-strong) 0%, transparent 72%)",
              opacity: conditioningHeat,
            }}
          />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 68% 58% at 50% 44%, var(--color-canvas) 0%, transparent 72%)",
              opacity: recoveryWash,
              mixBlendMode: "screen",
            }}
          />
        </>
      )}
    </AbsoluteFill>
  );
}

/* ============================================================================
   2A. RD 01 — WARM UP & WRAP UP (HAND-WRAP RIBBONS + STEADY PULSE BARS)
   ============================================================================ */
function WarmUpMotionLayer() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const ribbonLength = 980;
  const wrapProgress1 = interpolate(frame, [0, 56], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const wrapProgress2 = interpolate(frame, [16, 76], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const wrapProgress3 = interpolate(frame, [34, 98], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ribbonDrift = interpolate(frame, [0, durationInFrames], [0, -56]);

  // Kinetic warmup clock progress 00:00 -> 10:00
  const displayMin = Math.min(
    10,
    Math.floor(interpolate(frame, [0, durationInFrames - 1], [0, 10]))
  );
  const displaySec = Math.floor(((frame % 18) / 18) * 60);
  const kineticClock = `${String(displayMin).padStart(2, "0")}:${
    displayMin === 10 ? "00" : String(displaySec).padStart(2, "0")
  }`;

  const barCount = 16;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg
        viewBox={`0 0 ${ROUND_VIDEO_WIDTH} ${ROUND_VIDEO_HEIGHT}`}
        style={{ width: "100%", height: "100%" }}
        fill="none"
      >
        {/* Crisp diagonal Fight Red hand-wrap binding ribbons */}
        <g transform={`translate(${ribbonDrift.toFixed(1)} 0)`}>
          <line
            x1={470}
            y1={640}
            x2={1220}
            y2={90}
            stroke="var(--color-red)"
            strokeWidth={28}
            strokeOpacity={0.22}
            strokeDasharray={ribbonLength}
            strokeDashoffset={(ribbonLength * wrapProgress1).toFixed(1)}
          />
          <line
            x1={470}
            y1={640}
            x2={1220}
            y2={90}
            stroke="var(--color-red)"
            strokeWidth={3}
            strokeOpacity={0.9}
            strokeDasharray={ribbonLength}
            strokeDashoffset={(ribbonLength * wrapProgress1).toFixed(1)}
          />

          <line
            x1={560}
            y1={690}
            x2={1280}
            y2={175}
            stroke="var(--color-red)"
            strokeWidth={18}
            strokeOpacity={0.34}
            strokeDasharray={ribbonLength}
            strokeDashoffset={(ribbonLength * wrapProgress2).toFixed(1)}
          />
          <line
            x1={560}
            y1={690}
            x2={1280}
            y2={175}
            stroke="var(--color-canvas)"
            strokeWidth={1.5}
            strokeOpacity={0.55}
            strokeDasharray={ribbonLength}
            strokeDashoffset={(ribbonLength * wrapProgress2).toFixed(1)}
          />

          {/* Cross-bind wrist lock strap */}
          <line
            x1={660}
            y1={120}
            x2={1210}
            y2={560}
            stroke="var(--color-red)"
            strokeWidth={22}
            strokeOpacity={0.28}
            strokeDasharray={ribbonLength}
            strokeDashoffset={(ribbonLength * wrapProgress3).toFixed(1)}
          />
          <line
            x1={660}
            y1={120}
            x2={1210}
            y2={560}
            stroke="var(--color-red)"
            strokeWidth={2.5}
            strokeOpacity={0.85}
            strokeDasharray={ribbonLength}
            strokeDashoffset={(ribbonLength * wrapProgress3).toFixed(1)}
          />
        </g>

        {/* Wrist-wrap binding cross-node anchor */}
        <g transform="translate(948 342)">
          <rect
            x={-28}
            y={-28}
            width={56}
            height={56}
            stroke="var(--color-red)"
            strokeWidth={2}
            strokeOpacity={0.85}
            transform={`rotate(${interpolate(frame, [0, durationInFrames], [0, 90]).toFixed(1)})`}
          />
          <circle r={5} fill="var(--color-white)" />
        </g>

        {/* Steady rhythmic warmup pulse bars (bottom-right telemetry block) */}
        <g transform="translate(808 486)">
          <line
            x1={0}
            y1={64}
            x2={412}
            y2={64}
            stroke="var(--color-canvas)"
            strokeOpacity={0.2}
            strokeWidth={1}
          />
          {Array.from({ length: barCount }).map((_, idx) => {
            const wave =
              0.38 +
              0.62 *
                Math.abs(
                  Math.sin((frame / durationInFrames) * Math.PI * 4 - idx * 0.38)
                );
            const barH = 14 + wave * 46;
            const x = idx * 26;
            const isLead = idx % 4 === 0;
            return (
              <rect
                key={idx}
                x={x}
                y={64 - barH}
                width={12}
                height={barH}
                fill={isLead ? "var(--color-red)" : "var(--color-canvas)"}
                fillOpacity={isLead ? 0.92 : 0.44}
              />
            );
          })}
        </g>
      </svg>

      {/* Kinetic 00:00 — 10:00 Telemetry Callout */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 152,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 4.5,
            color: "var(--color-red)",
            textTransform: "uppercase",
          }}
        >
          HAND WRAPS ON // WARMUP IGNITION
        </span>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 18,
            fontFamily: "var(--font-display)",
            fontSize: 84,
            lineHeight: 0.92,
            fontVariantNumeric: "tabular-nums",
            color: "var(--color-white)",
          }}
        >
          <span>{kineticClock}</span>
          <span
            style={{
              fontFamily: "var(--font-cond)",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 3,
              color: "var(--color-text-dark-secondary)",
            }}
          >
            / 10:00
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
}

/* ============================================================================
   2B. RD 02 — TECHNIQUE (OVERHEAD TACTICAL STANCE GRID + 4 SPRING CALLOUTS)
   ============================================================================ */
const TECHNIQUE_BEATS: readonly {
  readonly index: string;
  readonly label: string;
  readonly detail: string;
  readonly targetX: number;
  readonly targetY: number;
}[] = [
  {
    index: "01",
    label: "STANCE",
    detail: "SHOULDER-WIDTH BASE · KNEES ATHLETIC",
    targetX: 896,
    targetY: 468,
  },
  {
    index: "02",
    label: "GUARD",
    detail: "CHIN TUCKED · ELBOWS IN · HANDS HIGH",
    targetX: 932,
    targetY: 268,
  },
  {
    index: "03",
    label: "JAB",
    detail: "SNAP STRAIGHT DOWN THE CENTERLINE",
    targetX: 1020,
    targetY: 310,
  },
  {
    index: "04",
    label: "CROSS",
    detail: "REAR HIP PIVOT · FULL SHOULDER ROTATION",
    targetX: 964,
    targetY: 356,
  },
] as const;

const TECHNIQUE_BEAT_FRAMES = 45;

function TechniqueBeatOverlay({
  beat,
}: {
  beat: (typeof TECHNIQUE_BEATS)[number];
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lock = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 180, mass: 0.7 },
  });

  const fadeOut = interpolate(frame, [36, 44], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const slideX = interpolate(lock, [0, 1], [-36, 0]);
  const reticleScale = interpolate(lock, [0, 1], [1.45, 1]);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: fadeOut }}>
      {/* Target Lock Vector Callout */}
      <svg
        viewBox={`0 0 ${ROUND_VIDEO_WIDTH} ${ROUND_VIDEO_HEIGHT}`}
        style={{ width: "100%", height: "100%" }}
        fill="none"
      >
        <g
          transform={`translate(${beat.targetX} ${beat.targetY}) scale(${reticleScale.toFixed(3)})`}
        >
          <rect
            x={-44}
            y={-44}
            width={88}
            height={88}
            stroke="var(--color-red)"
            strokeWidth={2}
          />
          <line x1={-66} y1={0} x2={-48} y2={0} stroke="var(--color-white)" strokeWidth={2} />
          <line x1={48} y1={0} x2={66} y2={0} stroke="var(--color-white)" strokeWidth={2} />
          <line x1={0} y1={-66} x2={0} y2={-48} stroke="var(--color-white)" strokeWidth={2} />
          <line x1={0} y1={48} x2={0} y2={66} stroke="var(--color-white)" strokeWidth={2} />
          <circle r={5} fill="var(--color-red)" />
        </g>

        {/* Precision callout leader line */}
        <polyline
          points={`${beat.targetX - 44},${beat.targetY} ${beat.targetX - 108},${beat.targetY} ${beat.targetX - 140},${beat.targetY - 32}`}
          stroke="var(--color-canvas)"
          strokeOpacity={0.75}
          strokeWidth={1.5}
        />
      </svg>

      {/* Spring-Locked Technique Step Banner */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 158,
          transform: `translate3d(${slideX.toFixed(2)}px, 0, 0)`,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 4.5,
            color: "var(--color-canvas)",
            textTransform: "uppercase",
          }}
        >
          STEP-BY-STEP MECHANICS // {beat.index} OF 04
        </span>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 16,
            fontFamily: "var(--font-display)",
            fontSize: 96,
            lineHeight: 0.9,
            textTransform: "uppercase",
          }}
        >
          <span style={{ color: "var(--color-red)" }}>{beat.index}</span>
          <span style={{ color: "var(--color-white)" }}>{beat.label}</span>
        </div>
        <span
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: 3.5,
            color: "var(--color-text-dark-secondary)",
            textTransform: "uppercase",
          }}
        >
          {beat.detail}
        </span>
      </div>
    </AbsoluteFill>
  );
}

function TechniqueMotionLayer() {
  const frame = useCurrentFrame();
  const activeStep = Math.min(3, Math.floor(frame / TECHNIQUE_BEAT_FRAMES));

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Minimalist overhead tactical stance & footwork coordinate floor grid */}
      <svg
        viewBox={`0 0 ${ROUND_VIDEO_WIDTH} ${ROUND_VIDEO_HEIGHT}`}
        style={{ width: "100%", height: "100%" }}
        fill="none"
      >
        {/* Floor coordinate grid */}
        <g stroke="var(--color-canvas)" strokeOpacity={0.12} strokeWidth={1}>
          {[680, 760, 840, 920, 1000, 1080, 1160].map((x) => (
            <line key={`vx-${x}`} x1={x} y1={130} x2={x} y2={580} />
          ))}
          {[160, 240, 320, 400, 480, 560].map((y) => (
            <line key={`hy-${y}`} x1={650} y1={y} x2={1210} y2={y} />
          ))}
        </g>

        {/* Centerline axis & 45-degree stance angle */}
        <line
          x1={920}
          y1={120}
          x2={920}
          y2={590}
          stroke="var(--color-red)"
          strokeOpacity={0.42}
          strokeWidth={1.5}
          strokeDasharray="8 8"
        />
        <line
          x1={730}
          y1={540}
          x2={1110}
          y2={180}
          stroke="var(--color-canvas)"
          strokeOpacity={0.28}
          strokeWidth={1}
        />

        {/* Lead & Rear Foot Stance Anchors */}
        <g transform="translate(868 492) rotate(-24)">
          <rect
            x={-22}
            y={-42}
            width={44}
            height={84}
            stroke="var(--color-canvas)"
            strokeOpacity={0.55}
            strokeWidth={1.5}
          />
          <text
            x={0}
            y={5}
            textAnchor="middle"
            fill="var(--color-canvas)"
            fontFamily="var(--font-cond)"
            fontSize={12}
            fontWeight={700}
            letterSpacing={2}
          >
            LEAD
          </text>
        </g>
        <g transform="translate(972 536) rotate(-36)">
          <rect
            x={-22}
            y={-42}
            width={44}
            height={84}
            stroke="var(--color-red)"
            strokeOpacity={0.68}
            strokeWidth={1.5}
          />
          <text
            x={0}
            y={5}
            textAnchor="middle"
            fill="var(--color-white)"
            fontFamily="var(--font-cond)"
            fontSize={12}
            fontWeight={700}
            letterSpacing={2}
          >
            REAR
          </text>
        </g>

        {/* 4-step compact coordinate index along top-right */}
        {TECHNIQUE_BEATS.map((item, idx) => {
          const isActive = idx === activeStep;
          const x = 670 + idx * 136;
          return (
            <g key={item.index} transform={`translate(${x} 138)`}>
              <rect
                x={0}
                y={0}
                width={122}
                height={32}
                fill={isActive ? "var(--color-red)" : "var(--color-hud-glass)"}
                stroke={
                  isActive
                    ? "var(--color-red)"
                    : "var(--color-border-dark-strong)"
                }
                strokeWidth={1}
              />
              <text
                x={61}
                y={21}
                textAnchor="middle"
                fill={
                  isActive ? "var(--color-white)" : "var(--color-text-dark-muted)"
                }
                fontFamily="var(--font-cond)"
                fontSize={14}
                fontWeight={700}
                letterSpacing={2.5}
              >
                {`${item.index} ${item.label}`}
              </text>
            </g>
          );
        })}
      </svg>

      {TECHNIQUE_BEATS.map((beat, idx) => (
        <Sequence
          key={beat.index}
          from={idx * TECHNIQUE_BEAT_FRAMES}
          durationInFrames={TECHNIQUE_BEAT_FRAMES}
        >
          <TechniqueBeatOverlay beat={beat} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

/* ============================================================================
   2C. RD 03 — PADS & BAG WORK (STRIKE RINGS + CADENCE BARS + BAG IMPACT)
   ============================================================================ */
const PADS_STRIKES: readonly {
  readonly count: string;
  readonly name: string;
  readonly cx: number;
  readonly cy: number;
}[] = [
  { count: "01", name: "JAB", cx: 880, cy: 295 },
  { count: "02", name: "CROSS", cx: 990, cy: 335 },
  { count: "03", name: "HOOK", cx: 830, cy: 365 },
] as const;

const PADS_BEAT_FRAMES = 60;

function PadsStrikeBeat({
  strike,
}: {
  strike: (typeof PADS_STRIKES)[number];
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const impact = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 210, mass: 0.65 },
  });

  const ring1 = interpolate(impact, [0, 1], [16, 178]);
  const ring2 = interpolate(frame, [4, 42], [20, 240], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ringOpacity = interpolate(frame, [0, 5, 38], [0, 0.95, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const recoilX =
    Math.sin(frame * 1.6) *
    interpolate(frame, [0, 18], [16, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const exitOpacity = interpolate(frame, [50, 59], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: exitOpacity }}>
      <svg
        viewBox={`0 0 ${ROUND_VIDEO_WIDTH} ${ROUND_VIDEO_HEIGHT}`}
        style={{ width: "100%", height: "100%" }}
        fill="none"
      >
        {/* Expanding combo strike shockwave rings */}
        <g transform={`translate(${strike.cx} ${strike.cy})`}>
          <circle
            r={ring2}
            stroke="var(--color-red)"
            strokeOpacity={ringOpacity * 0.55}
            strokeWidth={2}
          />
          <circle
            r={ring1}
            stroke="var(--color-red)"
            strokeOpacity={ringOpacity}
            strokeWidth={4}
          />
          <circle
            r={ring1 * 0.52}
            stroke="var(--color-white)"
            strokeOpacity={ringOpacity * 0.85}
            strokeWidth={2}
          />
          <circle r={7} fill="var(--color-red)" />
          {/* Impact diagonal flash ticks */}
          <line
            x1={-56}
            y1={-56}
            x2={-24}
            y2={-24}
            stroke="var(--color-white)"
            strokeOpacity={ringOpacity}
            strokeWidth={2.5}
          />
          <line
            x1={56}
            y1={-56}
            x2={24}
            y2={-24}
            stroke="var(--color-white)"
            strokeOpacity={ringOpacity}
            strokeWidth={2.5}
          />
          <line
            x1={-56}
            y1={56}
            x2={-24}
            y2={24}
            stroke="var(--color-red)"
            strokeOpacity={ringOpacity}
            strokeWidth={2.5}
          />
          <line
            x1={56}
            y1={56}
            x2={24}
            y2={24}
            stroke="var(--color-red)"
            strokeOpacity={ringOpacity}
            strokeWidth={2.5}
          />
        </g>

        {/* Kinetic Heavy Bag Impact Silhouette Recoil */}
        <g transform={`translate(${(1126 + recoilX).toFixed(2)} 148)`}>
          <line
            x1={0}
            y1={-30}
            x2={0}
            y2={26}
            stroke="var(--color-canvas)"
            strokeOpacity={0.45}
            strokeWidth={2}
          />
          <rect
            x={-34}
            y={26}
            width={68}
            height={236}
            fill="var(--color-hud-glass)"
            stroke="var(--color-red)"
            strokeWidth={2.5}
          />
          <rect
            x={-34}
            y={104}
            width={68}
            height={38}
            fill="var(--color-red)"
            fillOpacity={0.28 + ringOpacity * 0.45}
          />
        </g>
      </svg>

      {/* Kinetic Strike Callout */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 158,
          transform: `translate3d(${(recoilX * 0.45).toFixed(2)}px, 0, 0)`,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 4.5,
            color: "var(--color-red)",
            textTransform: "uppercase",
          }}
        >
          PEAK OUTPUT // COMBO CADENCE
        </span>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 18,
            fontFamily: "var(--font-display)",
            fontSize: 108,
            lineHeight: 0.9,
            textTransform: "uppercase",
          }}
        >
          <span style={{ color: "var(--color-red)" }}>{strike.count}</span>
          <span style={{ color: "var(--color-white)" }}>{strike.name}</span>
        </div>
        <span
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: 5,
            color: "var(--color-canvas)",
            textTransform: "uppercase",
          }}
        >
          JAB · CROSS · HOOK
        </span>
      </div>
    </AbsoluteFill>
  );
}

function PadsBagsMotionLayer() {
  const frame = useCurrentFrame();
  const localBeat = frame % PADS_BEAT_FRAMES;
  const barCount = 20;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Crimson energy cadence equalizer bars */}
      <svg
        viewBox={`0 0 ${ROUND_VIDEO_WIDTH} ${ROUND_VIDEO_HEIGHT}`}
        style={{ width: "100%", height: "100%" }}
        fill="none"
      >
        <g transform="translate(56 462)">
          {Array.from({ length: barCount }).map((_, idx) => {
            const impactBoost = interpolate(localBeat, [0, 6, 26], [1, 0.88, 0.34], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const ripple =
              0.3 + 0.7 * Math.abs(Math.sin(frame * 0.24 + idx * 0.55));
            const height = 16 + ripple * impactBoost * 86;
            return (
              <rect
                key={idx}
                x={idx * 24}
                y={104 - height}
                width={14}
                height={height}
                fill={idx % 3 === 0 ? "var(--color-white)" : "var(--color-red)"}
                fillOpacity={idx % 3 === 0 ? 0.8 : 0.9}
              />
            );
          })}
        </g>
      </svg>

      {PADS_STRIKES.map((strike, idx) => (
        <Sequence
          key={strike.count}
          from={idx * PADS_BEAT_FRAMES}
          durationInFrames={PADS_BEAT_FRAMES}
        >
          <PadsStrikeBeat strike={strike} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

/* ============================================================================
   2D. RD 04 — CONDITIONING & COOLDOWN (OUTPUT EQUALIZER -> WARM CANVAS RECOVERY)
   ============================================================================ */
function FinalBellLockup() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.8 },
  });

  const translateY = interpolate(enter, [0, 1], [28, 0]);
  const opacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 56,
        top: 154,
        opacity,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          fontFamily: "var(--font-cond)",
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: 4.5,
          color: "var(--color-canvas)",
          textTransform: "uppercase",
        }}
      >
        <span
          style={{
            display: "inline-block",
            width: 24,
            height: 3,
            backgroundColor: "var(--color-red)",
          }}
        />
        <span>RECOVERY &amp; STRETCH // ROUND ONE COMPLETE</span>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 18,
          fontFamily: "var(--font-display)",
          fontSize: 94,
          lineHeight: 0.92,
          fontVariantNumeric: "tabular-nums",
          textTransform: "uppercase",
        }}
      >
        <span style={{ color: "var(--color-canvas)" }}>60:00</span>
        <span style={{ color: "var(--color-red)", fontSize: 58 }}>//</span>
        <span style={{ color: "var(--color-white)" }}>FINAL BELL</span>
      </div>
    </div>
  );
}

function ConditioningMotionLayer() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // Amplitude tapers smoothly from high-output conditioning (frames 0..105) into calm recovery (frames 105..180)
  const intensityMix = interpolate(frame, [0, 78, 128, 179], [1, 0.92, 0.24, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const recoveryMix = 1 - intensityMix;

  const waveBaseY = 472;
  const shift = interpolate(frame, [0, durationInFrames], [0, 520]);

  const points: string[] = [];
  for (let x = 56; x <= 1224; x += 12) {
    const highFreq =
      Math.sin((x + shift) * 0.055) * 46 +
      Math.sin((x + shift * 1.4) * 0.14) * 28;
    const calmWave = Math.sin((x + shift * 0.45) * 0.018) * 18;
    const y = waveBaseY + highFreq * intensityMix + calmWave * recoveryMix;
    points.push(`${x},${y.toFixed(1)}`);
  }

  const phaseOpacityEarly = interpolate(frame, [0, 72, 98], [1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const barCount = 24;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg
        viewBox={`0 0 ${ROUND_VIDEO_WIDTH} ${ROUND_VIDEO_HEIGHT}`}
        style={{ width: "100%", height: "100%" }}
        fill="none"
      >
        {/* Horizon reference axis */}
        <line
          x1={56}
          y1={waveBaseY}
          x2={1224}
          y2={waveBaseY}
          stroke="var(--color-canvas)"
          strokeOpacity={0.18}
          strokeWidth={1}
          strokeDasharray="6 8"
        />

        {/* Tapering conditioning equalizer bars behind waveform */}
        <g transform="translate(56 410)">
          {Array.from({ length: barCount }).map((_, idx) => {
            const osc =
              0.25 + 0.75 * Math.abs(Math.sin(frame * 0.22 + idx * 0.48));
            const h = (10 + osc * 96) * intensityMix + 10 * recoveryMix;
            return (
              <rect
                key={idx}
                x={idx * 49}
                y={62 - h * 0.5}
                width={10}
                height={h}
                fill="var(--color-red)"
                fillOpacity={(0.52 * intensityMix).toFixed(3)}
              />
            );
          })}
        </g>

        {/* Conditioning-to-Recovery primary dual-tone wave */}
        <polyline
          points={points.join(" ")}
          stroke="var(--color-red)"
          strokeOpacity={(0.88 * intensityMix).toFixed(3)}
          strokeWidth={3.5}
        />
        <polyline
          points={points.join(" ")}
          stroke="var(--color-canvas)"
          strokeOpacity={(0.22 + 0.78 * recoveryMix).toFixed(3)}
          strokeWidth={2.5}
        />
      </svg>

      {/* Early High-Output Conditioning Label (frames 0..98) */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 158,
          opacity: phaseOpacityEarly,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 4.5,
            color: "var(--color-red)",
            textTransform: "uppercase",
          }}
        >
          FIGHTER CONDITIONING // 45:00 – 60:00
        </span>
        <div
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 92,
            lineHeight: 0.92,
            color: "var(--color-white)",
            textTransform: "uppercase",
          }}
        >
          EMPTY THE TANK
        </div>
      </div>

      {/* Recovery & 60:00 Final Bell Championship Lockup */}
      <Sequence from={96} durationInFrames={84}>
        <FinalBellLockup />
      </Sequence>
    </AbsoluteFill>
  );
}

/* ============================================================================
   3. CLEAN BROADCAST CORNER TELEMETRY & BOTTOM PROGRESS RAIL
   ============================================================================ */
function RoundBroadcastChrome({ round }: { round: FirstClassRound }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const seconds = Math.floor(frame / fps);
  const subFrames = frame % fps;
  const timecode = `00:${String(seconds).padStart(2, "0")}:${String(subFrames).padStart(2, "0")}`;
  const progressPct = ((frame + 1) / durationInFrames) * 100;
  const livePulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(frame * 0.28));

  const isCooldown = round.intensityTone === "cooldown";
  const isPeak = round.intensityTone === "peak";

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Top Broadcast Corner Telemetry */}
      <div
        style={{
          position: "absolute",
          top: 32,
          left: 44,
          right: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Top-Left: Round Code + Qualitative Intensity Pill */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              backgroundColor: "var(--color-red)",
              color: "var(--color-white)",
              paddingTop: 6,
              paddingBottom: 6,
              paddingLeft: 14,
              paddingRight: 14,
              fontFamily: "var(--font-cond)",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: 3,
              textTransform: "uppercase",
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "var(--radius-circle)",
                backgroundColor: "var(--color-white)",
                opacity: livePulse,
              }}
            />
            <span>{round.code}</span>
          </div>

          <span
            style={{
              backgroundColor: "var(--color-hud-glass)",
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: isPeak
                ? "var(--color-red)"
                : "var(--color-border-dark-strong)",
              paddingTop: 6,
              paddingBottom: 6,
              paddingLeft: 12,
              paddingRight: 12,
              fontFamily: "var(--font-cond)",
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: isPeak
                ? "var(--color-red)"
                : isCooldown
                  ? "var(--color-canvas)"
                  : "var(--color-text-dark-body)",
            }}
          >
            {round.intensity}
          </span>
        </div>

        {/* Top-Right: Verified Minute Window + Frame-Accurate Timecode */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            backgroundColor: "var(--color-hud-glass)",
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: "var(--color-border-dark-strong)",
            borderRightWidth: 3,
            borderRightColor: "var(--color-red)",
            paddingTop: 6,
            paddingBottom: 6,
            paddingLeft: 14,
            paddingRight: 14,
            fontFamily: "var(--font-cond)",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 2.5,
            fontVariantNumeric: "tabular-nums",
            color: "var(--color-white)",
          }}
        >
          <span style={{ color: "var(--color-canvas)" }}>{round.timeRange}</span>
          <span style={{ color: "var(--color-border-dark-strong)" }}>|</span>
          <span style={{ color: "var(--color-red)" }}>TC</span>
          <span>{timecode}</span>
        </div>
      </div>

      {/* Bottom Round Cue Strip + Continuous Frame Progress Rail */}
      <div
        style={{
          position: "absolute",
          left: 44,
          right: 44,
          bottom: 30,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span
              style={{
                fontFamily: "var(--font-cond)",
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: 3.5,
                color: "var(--color-text-dark-muted)",
                textTransform: "uppercase",
              }}
            >
              {round.roundBadge}
            </span>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 40,
                lineHeight: 0.96,
                letterSpacing: 1,
                color: "var(--color-white)",
                textTransform: "uppercase",
              }}
            >
              {round.title}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            {round.cues.map((cue) => (
              <span
                key={cue}
                style={{
                  backgroundColor: "var(--color-hud-glass)",
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: "var(--color-border-dark-strong)",
                  paddingTop: 5,
                  paddingBottom: 5,
                  paddingLeft: 10,
                  paddingRight: 10,
                  fontFamily: "var(--font-cond)",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: 2,
                  color: "var(--color-canvas)",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                {cue}
              </span>
            ))}
          </div>
        </div>

        {/* Continuous Frame-Driven Bottom Progress Rail */}
        <div
          style={{
            width: "100%",
            height: 4,
            backgroundColor: "var(--color-border-dark-strong)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progressPct.toFixed(2)}%`,
              height: "100%",
              backgroundColor:
                isCooldown && frame > 110
                  ? "var(--color-canvas)"
                  : "var(--color-red)",
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
}

/* ============================================================================
   MAIN REMOTION COMPOSITION EXPORT
   ============================================================================ */
export const RoundShowcaseVideo: React.FC<RoundShowcaseVideoProps> = ({
  round,
}) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "var(--color-obsidian-deep)",
        overflow: "hidden",
      }}
    >
      <RoundBackdropLayer round={round} />

      {round.id === "warm-up" && <WarmUpMotionLayer />}
      {round.id === "technique" && <TechniqueMotionLayer />}
      {round.id === "pads-bags" && <PadsBagsMotionLayer />}
      {round.id === "conditioning" && <ConditioningMotionLayer />}

      <RoundBroadcastChrome round={round} />
    </AbsoluteFill>
  );
};
