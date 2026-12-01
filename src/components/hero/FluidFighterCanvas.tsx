"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export interface FluidFighterCanvasProps {
  baseImage: string;
  revealImage: string;
  altBase: string;
  altReveal: string;
  discipline: "BOXING" | "MMA";
  coachName: string;
  coachRole: string;
  legendName: string;
  side: "left" | "right";
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseTex;
  uniform sampler2D uRevealTex;
  uniform vec2 uMouse;
  uniform vec2 uTrail1;
  uniform vec2 uTrail2;
  uniform vec2 uTrail3;
  uniform float uRadius;
  uniform float uWaveProgress;
  uniform float uVelocity;
  uniform float uTime;
  uniform float uAspect;

  varying vec2 vUv;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      v += amp * noise(p);
      p = p * 2.05 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  float metaballField(vec2 uv, vec2 center, float radius) {
    vec2 d = (uv - center) * vec2(uAspect, 1.0);
    float dist = length(d);
    return smoothstep(radius, radius * 0.25, dist);
  }

  void main() {
    vec2 uv = vUv;

    // Organic animated liquid displacement field
    float n1 = fbm(uv * 5.2 + vec2(uTime * 0.35, -uTime * 0.25));
    float n2 = fbm(uv * 9.0 - vec2(uTime * 0.28, uTime * 0.42));
    vec2 warp = vec2(n1, n2);

    // Cursor + 3 damped liquid trail blobs
    float baseR = uRadius * (1.0 + clamp(uVelocity * 1.4, 0.0, 0.45));
    float m0 = metaballField(uv + warp * 0.055, uMouse, max(baseR, 0.0001));
    float m1 = metaballField(uv + warp * 0.045, uTrail1, max(baseR * 0.78, 0.0001));
    float m2 = metaballField(uv + warp * 0.04,  uTrail2, max(baseR * 0.58, 0.0001));
    float m3 = metaballField(uv + warp * 0.035, uTrail3, max(baseR * 0.42, 0.0001));

    float cursorField = clamp(m0 + m1 * 0.72 + m2 * 0.48 + m3 * 0.3, 0.0, 1.0);

    // Tap/click full-body liquid wave sweep
    float waveDist = length((uv - vec2(0.5, 0.52)) * vec2(uAspect, 1.0)) + n1 * 0.14;
    float waveField = smoothstep(uWaveProgress + 0.06, uWaveProgress - 0.12, waveDist) * step(0.005, uWaveProgress);

    float combined = max(cursorField, waveField);
    float revealMask = smoothstep(0.28, 0.62, combined);

    // Subtle liquid refraction along the fluid boundary
    float edgeMask = smoothstep(0.14, 0.48, combined) * (1.0 - smoothstep(0.52, 0.88, combined));
    float refractAmt = edgeMask * (0.024 + clamp(uVelocity * 0.03, 0.0, 0.025));

    vec2 baseUv = clamp(uv + warp * refractAmt, 0.001, 0.999);
    vec2 revealUv = clamp(uv - warp * refractAmt * 0.85, 0.001, 0.999);

    vec4 baseCol = texture2D(uBaseTex, baseUv);
    vec4 revealCol = texture2D(uRevealTex, revealUv);

    vec4 mixedCol = mix(baseCol, revealCol, revealMask);

    // Overhead championship spotlight illumination directly on upper head/shoulders
    float spotCone = smoothstep(0.58, 0.04, abs(uv.x - 0.5)) * smoothstep(0.18, 0.98, uv.y);
    float spotPulse = 0.94 + 0.06 * sin(uTime * 1.4);
    vec3 spotTint = vec3(1.0, 0.97, 0.92);
    vec3 litRgb = mixedCol.rgb * (0.86 + spotCone * 0.34 * spotPulse) + spotTint * spotCone * 0.075 * mixedCol.a;

    // Fight Red heat-rim along moving fluid edge
    vec3 fightRed = vec3(0.878, 0.169, 0.125);
    float rimIntensity = edgeMask * mixedCol.a * 0.85;
    vec3 finalRgb = mix(litRgb, fightRed, rimIntensity * 0.58) + fightRed * rimIntensity * 0.24;

    // Seamless bottom waist fade so cutout melts into dark arena with zero box seam
    float bottomFade = smoothstep(0.0, 0.15, uv.y);
    gl_FragColor = vec4(finalRgb, mixedCol.a * bottomFade);
  }
`;

export function FluidFighterCanvas({
  baseImage,
  revealImage,
  altBase,
  altReveal,
  discipline,
  coachName,
  coachRole,
  legendName,
  side,
}: FluidFighterCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const pointerStateRef = useRef({
    targetX: 0.5,
    targetY: 0.5,
    x: 0.5,
    y: 0.5,
    t1x: 0.5,
    t1y: 0.5,
    t2x: 0.5,
    t2y: 0.5,
    t3x: 0.5,
    t3y: 0.5,
    targetRadius: 0,
    radius: 0,
    velocity: 0,
    waveLocked: false,
    waveProgress: 0,
    isHovering: false,
    isDragging: false,
    downX: 0,
    downY: 0,
  });

  useEffect(() => {
    const stageEl = stageRef.current;
    const canvasEl = canvasRef.current;
    if (!stageEl || !canvasEl) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      setFallbackMode(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let disposed = false;
    let rafId = 0;
    let isRunning = false;
    let isHeroPaused =
      stageEl
        .closest("[data-tunnel-state]")
        ?.getAttribute("data-tunnel-state") !== undefined &&
      stageEl
        .closest("[data-tunnel-state]")
        ?.getAttribute("data-tunnel-state") !== "hero";
    let isInViewport = true;
    let isDocumentHidden = document.hidden;
    let accumTime = 0;
    let lastFrameTime = performance.now();
    let lastWidth = 0;
    let lastHeight = 0;

    const renderSingleFrame = () => {
      if (disposed || !renderer) return;
      renderer.render(scene, camera);
    };

    const loader = new THREE.TextureLoader();
    const baseTex = loader.load(baseImage, () => {
      if (!isRunning) renderSingleFrame();
    });
    const revealTex = loader.load(revealImage, () => {
      if (!isRunning) renderSingleFrame();
    });

    [baseTex, revealTex].forEach((tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
    });

    const uniforms = {
      uBaseTex: { value: baseTex },
      uRevealTex: { value: revealTex },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uTrail1: { value: new THREE.Vector2(0.5, 0.5) },
      uTrail2: { value: new THREE.Vector2(0.5, 0.5) },
      uTrail3: { value: new THREE.Vector2(0.5, 0.5) },
      uRadius: { value: 0 },
      uWaveProgress: { value: 0 },
      uVelocity: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 5 / 6 },
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const updateSize = () => {
      if (disposed || !renderer || !stageEl) return;
      const width = stageEl.clientWidth;
      const height = stageEl.clientHeight;
      if (width <= 0 || height <= 0) return;
      if (width === lastWidth && height === lastHeight) return;
      lastWidth = width;
      lastHeight = height;
      renderer.setSize(width, height, false);
      uniforms.uAspect.value = width / height;
      if (!isRunning) {
        renderSingleFrame();
      }
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(stageEl);

    const syncHudAttributes = () => {
      const s = pointerStateRef.current;
      const isActive = s.isHovering || s.isDragging || s.waveLocked;
      // Show coach name when coach image is revealed via click-lock or deep fluid hover
      const isRevealed = s.waveLocked || s.waveProgress > 0.35 || s.radius > 0.22;
      stageEl.dataset.active = isActive ? "true" : "false";
      stageEl.dataset.revealed = isRevealed ? "true" : "false";
    };

    const tick = (now: number) => {
      if (!isRunning || disposed) return;

      const s = pointerStateRef.current;
      const dt = Math.min(Math.max((now - lastFrameTime) * 0.001, 0), 0.05);
      lastFrameTime = now;
      accumTime += dt;

      const prevX = s.x;
      const prevY = s.y;

      s.x += (s.targetX - s.x) * 0.16;
      s.y += (s.targetY - s.y) * 0.16;

      s.t1x += (s.x - s.t1x) * 0.14;
      s.t1y += (s.y - s.t1y) * 0.14;
      s.t2x += (s.t1x - s.t2x) * 0.12;
      s.t2y += (s.t1y - s.t2y) * 0.12;
      s.t3x += (s.t2x - s.t3x) * 0.1;
      s.t3y += (s.t2y - s.t3y) * 0.1;

      const dx = s.x - prevX;
      const dy = s.y - prevY;
      const instantVel = Math.min(Math.hypot(dx, dy) * 18, 1.5);
      s.velocity += (instantVel - s.velocity) * 0.14;

      s.radius += (s.targetRadius - s.radius) * 0.12;

      const targetWave = s.waveLocked ? 1.55 : 0;
      s.waveProgress += (targetWave - s.waveProgress) * 0.085;

      uniforms.uMouse.value.set(s.x, s.y);
      uniforms.uTrail1.value.set(s.t1x, s.t1y);
      uniforms.uTrail2.value.set(s.t2x, s.t2y);
      uniforms.uTrail3.value.set(s.t3x, s.t3y);
      uniforms.uRadius.value = s.radius;
      uniforms.uWaveProgress.value = s.waveProgress;
      uniforms.uVelocity.value = s.velocity;
      uniforms.uTime.value = accumTime;

      syncHudAttributes();
      renderer?.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    const updatePlaybackState = () => {
      if (disposed) return;
      const shouldRun = !isHeroPaused && isInViewport && !isDocumentHidden;
      if (shouldRun && !isRunning) {
        isRunning = true;
        lastFrameTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      } else if (!shouldRun && isRunning) {
        isRunning = false;
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onHeroDiveStart = () => {
      isHeroPaused = true;
      updatePlaybackState();
    };

    const onHeroActive = () => {
      isHeroPaused = false;
      updatePlaybackState();
    };

    const onVisibilityChange = () => {
      isDocumentHidden = document.hidden;
      updatePlaybackState();
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewport = entry.isIntersecting;
        updatePlaybackState();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(stageEl);

    window.addEventListener("guts:hero-dive-start", onHeroDiveStart);
    window.addEventListener("guts:hero-active", onHeroActive);
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Draw initial crisp frame immediately, then run RAF only if active & visible
    renderSingleFrame();
    updatePlaybackState();

    return () => {
      disposed = true;
      isRunning = false;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("guts:hero-dive-start", onHeroDiveStart);
      window.removeEventListener("guts:hero-active", onHeroActive);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      geometry.dispose();
      material.dispose();
      baseTex.dispose();
      revealTex.dispose();
      renderer?.dispose();
    };
  }, [baseImage, revealImage]);

  const setPointerFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = 1 - (e.clientY - rect.top) / rect.height;
    const s = pointerStateRef.current;
    s.targetX = Math.min(Math.max(nx, 0), 1);
    s.targetY = Math.min(Math.max(ny, 0), 1);
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const s = pointerStateRef.current;
    setPointerFromEvent(e);
    s.x = s.targetX;
    s.y = s.targetY;
    s.t1x = s.targetX;
    s.t1y = s.targetY;
    s.t2x = s.targetX;
    s.t2y = s.targetY;
    s.t3x = s.targetX;
    s.t3y = s.targetY;
    s.isHovering = true;
    s.targetRadius = 0.42;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = pointerStateRef.current;
    if (e.pointerType === "touch" && !s.isDragging) return;
    setPointerFromEvent(e);
    s.targetRadius = e.pointerType === "touch" ? 0.46 : 0.42;
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const s = pointerStateRef.current;
    s.isHovering = false;
    s.targetRadius = 0;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = pointerStateRef.current;
    s.downX = e.clientX;
    s.downY = e.clientY;
    setPointerFromEvent(e);
    if (e.pointerType === "touch") {
      s.isDragging = true;
      s.x = s.targetX;
      s.y = s.targetY;
      s.t1x = s.targetX;
      s.t1y = s.targetY;
      s.targetRadius = 0.46;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = pointerStateRef.current;
    const moved = Math.hypot(e.clientX - s.downX, e.clientY - s.downY);
    if (e.pointerType === "touch") {
      s.isDragging = false;
      s.targetRadius = 0;
      if (moved < 12) {
        s.waveLocked = !s.waveLocked;
        if (stageRef.current && fallbackMode) {
          stageRef.current.dataset.revealed = s.waveLocked ? "true" : "false";
        }
      }
    } else if (moved < 8) {
      s.waveLocked = !s.waveLocked;
      if (stageRef.current && fallbackMode) {
        stageRef.current.dataset.revealed = s.waveLocked ? "true" : "false";
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const s = pointerStateRef.current;
      s.waveLocked = !s.waveLocked;
      if (stageRef.current) {
        stageRef.current.dataset.revealed = s.waveLocked ? "true" : "false";
      }
    }
  };

  const alignClass = side === "left" ? "left-[var(--space-2)]" : "right-[var(--space-2)]";

  return (
    <div
      ref={stageRef}
      role="button"
      tabIndex={0}
      aria-label={`${discipline}: ${legendName}. Hover or click to reveal ${coachName}, ${coachRole}.`}
      data-active="false"
      data-revealed="false"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      className="fighter-stage mx-auto"
    >
      {/* Subtle floor spotlight pool directly underneath fighter */}
      <div className="fighter-floor-pool" aria-hidden="true" />

      {/* WebGL Liquid Shader Canvas OR Graceful Fallback */}
      {!fallbackMode ? (
        <canvas
          ref={canvasRef}
          className="relative z-[var(--z-stage)] block h-full w-full"
          aria-hidden="true"
        />
      ) : (
        <div className="relative z-[var(--z-stage)] h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={baseImage}
            alt={altBase}
            className="absolute inset-0 h-full w-full object-contain object-bottom"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={revealImage}
            alt={altReveal}
            className="fighter-fallback-reveal absolute inset-0 h-full w-full object-contain object-bottom"
          />
        </div>
      )}

      {/* Dynamic UFC Nameplate: Identical width & height on both GGG and Oliveira */}
      <div
        className={`hud-nameplate pointer-events-none absolute bottom-[var(--space-2)] sm:bottom-[var(--space-3)] ${alignClass} z-[var(--z-hud)] px-[var(--space-3)] py-[var(--space-2)] sm:px-[var(--space-4)]`}
      >
        <div className="hud-label-stack">
          <div className="hud-label-layer hud-label-base">
            <div className="whitespace-nowrap font-[family-name:var(--font-display)] text-[length:var(--hud-nameplate-title)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase">
              {legendName}
            </div>
            <div className="mt-[var(--space-1)] whitespace-nowrap font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase">
              {discipline} · CLICK TO REVEAL
            </div>
          </div>

          <div className="hud-label-layer hud-label-reveal">
            <div className="whitespace-nowrap font-[family-name:var(--font-display)] text-[length:var(--hud-nameplate-title)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-red)] uppercase">
              {coachName}
            </div>
            <div className="mt-[var(--space-1)] whitespace-nowrap font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-white)] uppercase">
              {coachRole}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
