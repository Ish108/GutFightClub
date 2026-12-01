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
import type { FightProgram } from "@/data/programs";

export const SPORT_VIDEO_WIDTH = 1280;
export const SPORT_VIDEO_HEIGHT = 720;
export const SPORT_VIDEO_FPS = 30;
export const SPORT_VIDEO_DURATION = 240;
export const SPORT_CHAPTER_FRAMES = 60;

export type SportShowcaseVideoProps = {
  program: FightProgram;
};

/* ============================================================================
   1. CINEMATIC BACKGROUND (KEN BURNS ZOOM + DRIFT + VIGNETTE + RED SCAN LIGHT)
   ============================================================================ */
function BackdropLayer({ program }: { program: FightProgram }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const zoom = interpolate(frame, [0, durationInFrames], [1.04, 1.14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });

  const driftX = interpolate(frame, [0, durationInFrames], [-18, 18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });

  const driftY = interpolate(frame, [0, durationInFrames], [8, -8], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const scanProgress = (frame % 120) / 120;
  const scanX = interpolate(scanProgress, [0, 1], [-220, SPORT_VIDEO_WIDTH + 220]);

  const beatFrame = frame % SPORT_CHAPTER_FRAMES;
  const beatFlash = interpolate(beatFrame, [0, 4, 18], [0.22, 0.08, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "var(--color-obsidian-deep)",
        overflow: "hidden",
      }}
    >
      {/* Full-bleed club photography with Ken Burns slow zoom + horizontal drift */}
      <AbsoluteFill
        style={{
          transform: `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`,
          transformOrigin: "50% 50%",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={program.image}
          alt={program.imageAlt}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            filter: "contrast(1.08) saturate(0.92) brightness(0.68)",
          }}
        />
      </AbsoluteFill>

      {/* Rich dark obsidian atmospheric vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 76% 74% at 54% 46%, var(--color-scrim-soft) 0%, var(--color-scrim-mid) 58%, var(--color-obsidian-deep) 100%)",
        }}
      />

      {/* Bottom & left editorial contrast scrim for massive Move Lab typography */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, var(--color-scrim-mid) 0%, transparent 28%, transparent 50%, var(--color-scrim-heavy) 100%)",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, var(--color-scrim-heavy) 0%, var(--color-scrim-mid) 36%, transparent 74%)",
        }}
      />

      {/* Moving Fight Red vertical scan light */}
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: 220,
          transform: `translate3d(${scanX.toFixed(1)}px, 0, 0)`,
          background:
            "linear-gradient(90deg, transparent 0%, var(--color-red-glow) 46%, var(--color-red) 50%, var(--color-red-glow) 54%, transparent 100%)",
          opacity: 0.34,
          mixBlendMode: "screen",
        }}
      />

      {/* Subtle chapter-beat crimson camera flash */}
      <AbsoluteFill
        style={{
          backgroundColor: "var(--color-red)",
          opacity: beatFlash,
          mixBlendMode: "screen",
        }}
      />
    </AbsoluteFill>
  );
}

/* ============================================================================
   2. SPORT-UNIQUE ANIMATED VECTOR HUD LAYER (100% FRAME-DRIVEN SVG)
   ============================================================================ */
const BOXING_TARGETS: readonly { x: number; y: number; code: string }[] = [
  { x: 920, y: 270, code: "T-01 // HEAD" },
  { x: 985, y: 315, code: "T-02 // CENTERLINE" },
  { x: 865, y: 345, code: "T-03 // GUARD BREAK" },
  { x: 945, y: 255, code: "T-04 // SLIP ANGLE" },
];

function BoxingVectorHud() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chapterIdx = Math.min(3, Math.floor(frame / SPORT_CHAPTER_FRAMES));
  const prevIdx = (chapterIdx + 3) % 4;
  const localFrame = frame % SPORT_CHAPTER_FRAMES;

  const lockSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 170, mass: 0.7 },
  });

  const fromTarget = BOXING_TARGETS[prevIdx];
  const toTarget = BOXING_TARGETS[chapterIdx];
  const cx = interpolate(lockSpring, [0, 1], [fromTarget.x, toTarget.x]);
  const cy = interpolate(lockSpring, [0, 1], [fromTarget.y, toTarget.y]);

  const pulseRadius = interpolate(localFrame, [0, 26], [28, 126], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const pulseOpacity = interpolate(localFrame, [0, 6, 26], [0, 0.85, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const ropeVibe =
    Math.sin(localFrame * 1.45) *
    interpolate(localFrame, [0, 22], [11, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  const ringRot = interpolate(frame, [0, SPORT_VIDEO_DURATION], [0, 90]);

  return (
    <svg
      viewBox={`0 0 ${SPORT_VIDEO_WIDTH} ${SPORT_VIDEO_HEIGHT}`}
      style={{ width: "100%", height: "100%" }}
      fill="none"
    >
      {/* Crisp boxing ring horizontal tension ropes vibrating on each strike beat */}
      {[176, 354, 532].map((baseY, idx) => {
        const amp = idx === 1 ? ropeVibe : ropeVibe * 0.55;
        return (
          <path
            key={baseY}
            d={`M 0 ${baseY} Q 640 ${(baseY + amp).toFixed(2)} 1280 ${baseY}`}
            stroke={idx === 1 ? "var(--color-red)" : "var(--color-canvas)"}
            strokeOpacity={idx === 1 ? 0.52 : 0.16}
            strokeWidth={idx === 1 ? 2 : 1}
          />
        );
      })}

      {/* Vertical corner post ticks */}
      <line
        x1={76}
        y1={120}
        x2={76}
        y2={580}
        stroke="var(--color-canvas)"
        strokeOpacity={0.14}
        strokeWidth={1}
        strokeDasharray="6 10"
      />
      <line
        x1={1204}
        y1={120}
        x2={1204}
        y2={580}
        stroke="var(--color-canvas)"
        strokeOpacity={0.14}
        strokeWidth={1}
        strokeDasharray="6 10"
      />

      {/* Pulsing circular strike target crosshairs tracking cadence */}
      <g transform={`translate(${cx.toFixed(2)} ${cy.toFixed(2)})`}>
        <circle
          r={pulseRadius}
          stroke="var(--color-red)"
          strokeOpacity={pulseOpacity}
          strokeWidth={2}
        />
        <g transform={`rotate(${ringRot.toFixed(2)})`}>
          <circle
            r={74}
            stroke="var(--color-canvas)"
            strokeOpacity={0.34}
            strokeWidth={1.25}
            strokeDasharray="14 10"
          />
        </g>
        <circle
          r={46}
          stroke="var(--color-red)"
          strokeOpacity={0.92}
          strokeWidth={2}
        />
        <circle r={5} fill="var(--color-red)" />
        {/* Precision reticle ticks */}
        <line x1={-96} y1={0} x2={-54} y2={0} stroke="var(--color-red)" strokeWidth={2} />
        <line x1={54} y1={0} x2={96} y2={0} stroke="var(--color-red)" strokeWidth={2} />
        <line x1={0} y1={-96} x2={0} y2={-54} stroke="var(--color-red)" strokeWidth={2} />
        <line x1={0} y1={54} x2={0} y2={96} stroke="var(--color-red)" strokeWidth={2} />
        <text
          x={58}
          y={-58}
          fill="var(--color-canvas)"
          fontFamily="var(--font-cond)"
          fontSize={16}
          fontWeight={700}
          letterSpacing={3}
        >
          {toTarget.code}
        </text>
      </g>
    </svg>
  );
}

function buildOctagonPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 8) + (i * Math.PI) / 4;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

function MmaVectorHud() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const localFrame = frame % SPORT_CHAPTER_FRAMES;
  const beatScale = interpolate(
    spring({
      frame: localFrame,
      fps,
      config: { damping: 16, stiffness: 150 },
    }),
    [0, 1],
    [0.92, 1]
  );

  const outerRot = interpolate(frame, [0, SPORT_VIDEO_DURATION], [0, 45]);
  const innerRot = interpolate(frame, [0, SPORT_VIDEO_DURATION], [0, -67.5]);
  const sweepDeg = interpolate(frame, [0, SPORT_VIDEO_DURATION], [0, 720]);

  const cx = 910;
  const cy = 350;
  const outerOct = buildOctagonPoints(0, 0, 238);
  const midOct = buildOctagonPoints(0, 0, 174);
  const innerOct = buildOctagonPoints(0, 0, 108);

  return (
    <svg
      viewBox={`0 0 ${SPORT_VIDEO_WIDTH} ${SPORT_VIDEO_HEIGHT}`}
      style={{ width: "100%", height: "100%" }}
      fill="none"
    >
      <defs>
        <linearGradient id="mmaRadarSector" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--color-red)" stopOpacity="0.46" />
          <stop offset="100%" stopColor="var(--color-red)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle cage chain-link diagonal grid */}
      <g opacity={0.14} stroke="var(--color-canvas)" strokeWidth={1}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <line
            key={`d1-${i}`}
            x1={660 + i * 110}
            y1={70}
            x2={860 + i * 110}
            y2={630}
          />
        ))}
      </g>

      {/* Rotating geometric octagon wireframe cage overlay */}
      <g transform={`translate(${cx} ${cy}) scale(${beatScale.toFixed(4)})`}>
        {/* Crimson tactical radar sweep sector */}
        <g transform={`rotate(${sweepDeg.toFixed(2)})`}>
          <path
            d="M 0 0 L 230 0 A 230 230 0 0 1 162.6 162.6 Z"
            fill="url(#mmaRadarSector)"
          />
          <line
            x1={0}
            y1={0}
            x2={236}
            y2={0}
            stroke="var(--color-red)"
            strokeWidth={2.5}
          />
        </g>

        <g transform={`rotate(${outerRot.toFixed(2)})`}>
          <polygon
            points={outerOct}
            stroke="var(--color-red)"
            strokeOpacity={0.78}
            strokeWidth={2}
          />
        </g>

        <g transform={`rotate(${innerRot.toFixed(2)})`}>
          <polygon
            points={midOct}
            stroke="var(--color-canvas)"
            strokeOpacity={0.34}
            strokeWidth={1.25}
            strokeDasharray="10 8"
          />
        </g>

        <g transform={`rotate(${(outerRot * 1.5).toFixed(2)})`}>
          <polygon
            points={innerOct}
            stroke="var(--color-red)"
            strokeOpacity={0.5}
            strokeWidth={1.5}
          />
        </g>

        {/* Crosshair axes & center lock dot */}
        <line x1={-255} y1={0} x2={255} y2={0} stroke="var(--color-canvas)" strokeOpacity={0.16} strokeWidth={1} />
        <line x1={0} y1={-255} x2={0} y2={255} stroke="var(--color-canvas)" strokeOpacity={0.16} strokeWidth={1} />
        <circle r={6} fill="var(--color-red)" />
      </g>
    </svg>
  );
}

const MUAY_SLASHES: readonly { x1: number; y1: number; x2: number; y2: number; tag: string }[] = [
  { x1: 690, y1: 520, x2: 1180, y2: 185, tag: "LIMB 01 // TEEP VECTOR" },
  { x1: 1190, y1: 470, x2: 670, y2: 220, tag: "LIMB 02 // SHIN ARC" },
  { x1: 790, y1: 590, x2: 1090, y2: 140, tag: "LIMB 03 // SPEAR KNEE" },
  { x1: 730, y1: 175, x2: 1150, y2: 525, tag: "LIMB 04 // DOWN ELBOW" },
];

function MuayThaiVectorHud() {
  const frame = useCurrentFrame();
  const chapterIdx = Math.min(3, Math.floor(frame / SPORT_CHAPTER_FRAMES));
  const localFrame = frame % SPORT_CHAPTER_FRAMES;

  const activeSlash = MUAY_SLASHES[chapterIdx];
  const primaryDraw = interpolate(localFrame, [0, 14], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.exp),
  });
  const echoDraw = interpolate(localFrame, [4, 20], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const slashFade = interpolate(localFrame, [0, 6, 48, 59], [0, 1, 0.85, 0.15], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const slashLen = 760;

  return (
    <svg
      viewBox={`0 0 ${SPORT_VIDEO_WIDTH} ${SPORT_VIDEO_HEIGHT}`}
      style={{ width: "100%", height: "100%" }}
      fill="none"
    >
      {/* Subtle ghost trajectories of all 8-limb strike angles */}
      {MUAY_SLASHES.map((s, idx) => (
        <line
          key={s.tag}
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke="var(--color-canvas)"
          strokeOpacity={idx === chapterIdx ? 0.24 : 0.08}
          strokeWidth={1}
          strokeDasharray="6 12"
        />
      ))}

      {/* Razor-sharp active diagonal strike slash + parallel speed echo */}
      <g opacity={slashFade}>
        <line
          x1={activeSlash.x1}
          y1={activeSlash.y1}
          x2={activeSlash.x2}
          y2={activeSlash.y2}
          stroke="var(--color-red)"
          strokeWidth={4}
          strokeDasharray={slashLen}
          strokeDashoffset={(slashLen * primaryDraw).toFixed(1)}
        />
        <line
          x1={activeSlash.x1}
          y1={activeSlash.y1 - 20}
          x2={activeSlash.x2}
          y2={activeSlash.y2 - 20}
          stroke="var(--color-white)"
          strokeOpacity={0.78}
          strokeWidth={1.5}
          strokeDasharray={slashLen}
          strokeDashoffset={(slashLen * echoDraw).toFixed(1)}
        />
        <line
          x1={activeSlash.x1}
          y1={activeSlash.y1 + 22}
          x2={activeSlash.x2}
          y2={activeSlash.y2 + 22}
          stroke="var(--color-red)"
          strokeOpacity={0.45}
          strokeWidth={1.5}
          strokeDasharray={slashLen}
          strokeDashoffset={(slashLen * echoDraw).toFixed(1)}
        />

        {/* Impact apex chevron */}
        <circle
          cx={activeSlash.x2}
          cy={activeSlash.y2}
          r={interpolate(localFrame, [6, 22], [6, 36], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
          stroke="var(--color-red)"
          strokeOpacity={interpolate(localFrame, [6, 12, 26], [0, 0.9, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
          strokeWidth={2}
        />
        <text
          x={840}
          y={156}
          fill="var(--color-canvas)"
          fontFamily="var(--font-cond)"
          fontSize={16}
          fontWeight={700}
          letterSpacing={3}
        >
          {activeSlash.tag}
        </text>
      </g>
    </svg>
  );
}

function WrestlingVectorHud() {
  const frame = useCurrentFrame();

  // Continuous fighter conditioning / ECG intensity pulse wave sweeping cleanly across lower horizon
  const waveBaseY = 505;
  const scrollShift = interpolate(frame, [0, SPORT_VIDEO_DURATION], [0, 640]);
  const localFrame = frame % SPORT_CHAPTER_FRAMES;
  const spikeBoost = interpolate(localFrame, [0, 10, 30], [1.45, 1.15, 0.85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const points: string[] = [];
  const step = 12;
  let headX = 1180;
  let headY = waveBaseY;

  for (let x = 60; x <= 1220; x += step) {
    const phase = ((x + scrollShift) % 160) / 160;
    let dy = Math.sin((x + scrollShift) * 0.045) * 6;
    if (phase > 0.36 && phase < 0.42) {
      dy = -26 * spikeBoost;
    } else if (phase >= 0.42 && phase < 0.48) {
      dy = -98 * spikeBoost;
    } else if (phase >= 0.48 && phase < 0.54) {
      dy = 44 * spikeBoost;
    } else if (phase >= 0.54 && phase < 0.62) {
      dy = -18 * spikeBoost;
    }
    const y = waveBaseY + dy;
    points.push(`${x},${y.toFixed(1)}`);
    if (x === 1188) {
      headX = x;
      headY = y;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${SPORT_VIDEO_WIDTH} ${SPORT_VIDEO_HEIGHT}`}
      style={{ width: "100%", height: "100%" }}
      fill="none"
    >
      {/* Horizon telemetry baseline & grid ticks */}
      <line
        x1={60}
        y1={waveBaseY}
        x2={1220}
        y2={waveBaseY}
        stroke="var(--color-canvas)"
        strokeOpacity={0.18}
        strokeWidth={1}
        strokeDasharray="4 8"
      />

      {/* Mat pressure concentric horizon arcs on right */}
      <circle
        cx={960}
        cy={320}
        r={136}
        stroke="var(--color-canvas)"
        strokeOpacity={0.14}
        strokeWidth={1}
        strokeDasharray="10 10"
      />
      <circle
        cx={960}
        cy={320}
        r={84}
        stroke="var(--color-red)"
        strokeOpacity={0.42}
        strokeWidth={1.5}
      />

      {/* Glowing ECG conditioning pulse trace */}
      <polyline
        points={points.join(" ")}
        stroke="var(--color-red)"
        strokeOpacity={0.35}
        strokeWidth={8}
        strokeLinejoin="miter"
      />
      <polyline
        points={points.join(" ")}
        stroke="var(--color-red)"
        strokeWidth={2.5}
        strokeLinejoin="miter"
      />

      {/* Active telemetry lead pulse dot */}
      <circle cx={headX} cy={headY} r={11} fill="var(--color-red)" opacity={0.28} />
      <circle cx={headX} cy={headY} r={4.5} fill="var(--color-white)" />

      {/* Live conditioning output tag */}
      <text
        x={960}
        y={326}
        textAnchor="middle"
        fill="var(--color-white)"
        fontFamily="var(--font-cond)"
        fontSize={20}
        fontWeight={700}
        letterSpacing={4}
      >
        GAS TANK // LIVE
      </text>
    </svg>
  );
}

function SportVectorHud({ sportId }: { sportId: FightProgram["id"] }) {
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {sportId === "boxing" && <BoxingVectorHud />}
      {sportId === "mma" && <MmaVectorHud />}
      {sportId === "muay-thai" && <MuayThaiVectorHud />}
      {sportId === "wrestling" && <WrestlingVectorHud />}
    </AbsoluteFill>
  );
}

/* ============================================================================
   3. FRAME-LOCKED MOVE LAB CHAPTER (60 FRAMES PER MOVE)
   ============================================================================ */
function MoveLabChapter({
  moveName,
  stepIndex,
  totalSteps,
  subtitle,
}: {
  moveName: string;
  stepIndex: number;
  totalSteps: number;
  subtitle: string;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 170, mass: 0.72 },
  });

  const exitOpacity = interpolate(frame, [50, 59], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const slideX = interpolate(enterSpring, [0, 1], [-48, 0]);
  const titleOpacity =
    interpolate(frame, [0, 7], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) * exitOpacity;

  // Impact ring burst at onset of every chapter beat
  const burstSpring = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 130, mass: 0.8 },
  });
  const burstRadius = interpolate(burstSpring, [0, 1], [18, 170]);
  const burstOpacity = interpolate(frame, [0, 6, 28], [0, 0.85, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const stepLabel = String(stepIndex + 1).padStart(2, "0");
  const totalLabel = String(totalSteps).padStart(2, "0");

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Spring-in Fight Red impact ring burst anchored behind the headline */}
      <svg
        viewBox={`0 0 ${SPORT_VIDEO_WIDTH} ${SPORT_VIDEO_HEIGHT}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        fill="none"
      >
        <circle
          cx={176}
          cy={388}
          r={burstRadius}
          stroke="var(--color-red)"
          strokeOpacity={burstOpacity}
          strokeWidth={3}
        />
        <circle
          cx={176}
          cy={388}
          r={burstRadius * 0.62}
          stroke="var(--color-white)"
          strokeOpacity={burstOpacity * 0.5}
          strokeWidth={1.5}
        />
      </svg>

      {/* Kinetic Broadcast Move Lab Title Block */}
      <div
        style={{
          position: "absolute",
          left: 64,
          bottom: 146,
          maxWidth: 1120,
          opacity: titleOpacity,
          transform: `translate3d(${slideX.toFixed(2)}px, 0, 0)`,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {/* Eyebrow row */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            fontFamily: "var(--font-cond)",
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: 5,
            textTransform: "uppercase",
            color: "var(--color-canvas)",
          }}
        >
          <span
            style={{
              display: "inline-block",
              width: 28,
              height: 3,
              backgroundColor: "var(--color-red)",
            }}
          />
          <span>{`MOVE LAB // CHAPTER ${stepLabel} OF ${totalLabel}`}</span>
        </div>

        {/* Giant Anton Kinetic Move Title: 01 // JAB */}
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 18,
            fontFamily: "var(--font-display)",
            fontSize: 104,
            lineHeight: 0.92,
            letterSpacing: 2,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: "var(--color-red)" }}>{stepLabel}</span>
          <span style={{ color: "var(--color-canvas)", fontSize: 64, opacity: 0.48 }}>
            //
          </span>
          <span style={{ color: "var(--color-white)" }}>{moveName}</span>
        </div>

        {/* Subtitle drill line */}
        <div
          style={{
            fontFamily: "var(--font-cond)",
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "var(--color-text-dark-secondary)",
          }}
        >
          {subtitle}
        </div>
      </div>
    </AbsoluteFill>
  );
}

/* ============================================================================
   4. BROADCAST CHROME OVERLAY (TIMECODE + BADGE + COACH + TIMELINE BAR)
   ============================================================================ */
function BroadcastChromeLayer({ program }: { program: FightProgram }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const seconds = Math.floor(frame / fps);
  const subFrames = frame % fps;
  const timecode = `00:${String(seconds).padStart(2, "0")}:${String(subFrames).padStart(2, "0")}`;

  const activeChapter = Math.min(
    program.moveSequence.length - 1,
    Math.floor(frame / SPORT_CHAPTER_FRAMES)
  );
  const chapterProgress =
    ((frame % SPORT_CHAPTER_FRAMES) / SPORT_CHAPTER_FRAMES) * 100;

  const livePulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(frame * 0.28));

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Top Broadcast HUD Bar */}
      <div
        style={{
          position: "absolute",
          top: 34,
          left: 44,
          right: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Top-Left: Discipline Badge + Live Indicator */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              backgroundColor: "var(--color-red)",
              color: "var(--color-white)",
              paddingTop: 7,
              paddingBottom: 7,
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
                borderRadius: "50%",
                backgroundColor: "var(--color-white)",
                opacity: livePulse,
              }}
            />
            <span>{program.roleTag}</span>
          </div>

          <span
            style={{
              fontFamily: "var(--font-cond)",
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: 3.5,
              textTransform: "uppercase",
              color: "var(--color-canvas)",
              backgroundColor: "var(--color-hud-glass)",
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: "var(--color-border-dark-strong)",
              paddingTop: 6,
              paddingBottom: 6,
              paddingLeft: 12,
              paddingRight: 12,
            }}
          >
            {program.coach}
          </span>
        </div>

        {/* Top-Right: Frame-Accurate Broadcast Timecode */}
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
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: 3,
            fontVariantNumeric: "tabular-nums",
            color: "var(--color-white)",
          }}
        >
          <span style={{ color: "var(--color-red)" }}>TC</span>
          <span>{timecode}</span>
          <span style={{ color: "var(--color-text-dark-muted)", fontSize: 14 }}>
            30FPS
          </span>
        </div>
      </div>

      {/* Bottom Animated 4-Chapter Timeline Bar */}
      <div
        style={{
          position: "absolute",
          left: 44,
          right: 44,
          bottom: 34,
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 12,
        }}
      >
        {program.moveSequence.slice(0, 4).map((move, idx) => {
          const isPast = idx < activeChapter;
          const isCurrent = idx === activeChapter;
          const fillPct = isPast ? 100 : isCurrent ? chapterProgress : 0;

          return (
            <div
              key={move}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontFamily: "var(--font-cond)",
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 2.5,
                  textTransform: "uppercase",
                  color: isCurrent
                    ? "var(--color-white)"
                    : "var(--color-text-dark-muted)",
                }}
              >
                <span>
                  <span style={{ color: "var(--color-red)", marginRight: 6 }}>
                    {`0${idx + 1}`}
                  </span>
                  {move}
                </span>
                {isCurrent && (
                  <span style={{ color: "var(--color-red)", fontSize: 13 }}>
                    LIVE
                  </span>
                )}
              </div>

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
                    width: `${fillPct.toFixed(1)}%`,
                    height: "100%",
                    backgroundColor: "var(--color-red)",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

/* ============================================================================
   MAIN REMOTION COMPOSITION EXPORT
   ============================================================================ */
export const SportShowcaseVideo: React.FC<SportShowcaseVideoProps> = ({
  program,
}) => {
  const moves = program.moveSequence.slice(0, 4);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "var(--color-obsidian-deep)",
        overflow: "hidden",
      }}
    >
      <BackdropLayer program={program} />
      <SportVectorHud sportId={program.id} />

      {moves.map((move, idx) => (
        <Sequence
          key={`${program.id}-${move}`}
          from={idx * SPORT_CHAPTER_FRAMES}
          durationInFrames={SPORT_CHAPTER_FRAMES}
        >
          <MoveLabChapter
            moveName={move}
            stepIndex={idx}
            totalSteps={moves.length}
            subtitle={program.subtitle}
          />
        </Sequence>
      ))}

      <BroadcastChromeLayer program={program} />
    </AbsoluteFill>
  );
};
