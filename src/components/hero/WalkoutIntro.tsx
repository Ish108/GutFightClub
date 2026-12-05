"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { playSound, preloadCoreSounds, unlockAudio } from "@/lib/soundManager";
import { ArenaFlashes } from "@/components/hero/ArenaFlashes";

type IntroPhase = "walkout" | "burning" | "done";

const ARENA_IMAGE_URL = "/images/intro/ufc-arena-vibrant.jpg";
const WALKOUT_HOLD_SEC = 1.75;
const BURN_DISSOLVE_SEC = 1.05;

const BURN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Automatic 2.8s POV Arena Walkout shader: forward camera push-in + moving stadium searchlights + center-out burn dissolve
const BURN_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform vec2 uParallax;
  uniform float uWalkZoom;
  uniform float uBurn;
  uniform float uTime;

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
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = p * 2.08 + vec2(3.1, 5.7);
      amp *= 0.5;
    }
    return v;
  }

  // Object-fit: cover UV with smooth forward POV walkout camera zoom
  vec2 coverUv(vec2 uv, vec2 res, vec2 img, float zoom) {
    float screenRatio = res.x / max(res.y, 1.0);
    float imgRatio = img.x / max(img.y, 1.0);
    vec2 scale = screenRatio > imgRatio
      ? vec2(1.0, imgRatio / screenRatio)
      : vec2(screenRatio / imgRatio, 1.0);
    vec2 zoomed = (uv - 0.5) / max(zoom, 1.0) + 0.5;
    vec2 centered = (zoomed - 0.5) * scale + 0.5;
    return clamp(centered + uParallax * 0.014, 0.002, 0.998);
  }

  vec3 stadiumSpotlight(
    vec2 uv,
    float aspect,
    vec2 origin,
    vec2 target,
    float spread,
    float smoke,
    vec3 tint
  ) {
    vec2 p = (uv - origin) * vec2(aspect, 1.0);
    vec2 dir = normalize((target - origin) * vec2(aspect, 1.0));
    float along = dot(p, dir);
    if (along < -0.02) return vec3(0.0);

    vec2 perpVec = p - dir * along;
    float distPerp = length(perpVec);

    float coneRadius = 0.015 + max(along, 0.0) * spread;
    float rNorm = distPerp / coneRadius;

    float innerShaft = exp(-rNorm * rNorm * 5.6);
    float outerHaze  = exp(-rNorm * rNorm * 1.3);
    float falloff = smoothstep(-0.02, 0.05, along) / (1.0 + along * along * 2.4);

    float beam = (innerShaft * 0.45 + outerHaze * 0.18) * falloff * (0.64 + 0.62 * smoke);

    vec2 lampD = (uv - vec2(origin.x, 0.992)) * vec2(aspect, 1.0);
    float lampBulb = exp(-dot(lampD, lampD) * 520.0);
    float anamorphic = exp(-abs(lampD.y) * 95.0) * exp(-abs(lampD.x) * 8.0) * 0.28;

    return tint * (beam + lampBulb * 0.65 + anamorphic);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    vec2 imgUv = coverUv(uv, uResolution, uImageSize, uWalkZoom);
    vec4 arenaTex = texture2D(uTex, imgUv);

    float vig = smoothstep(1.45, 0.25, length((uv - 0.5) * vec2(aspect, 1.0)));
    vec3 baseRgb = arenaTex.rgb * (0.94 + 0.10 * vig);

    float smokeA = 0.5 + 0.5 * fbm(vec2(uv.x * 3.6 + uTime * 0.05, uv.y * 2.8 - uTime * 0.03));
    float smokeB = 0.5 + 0.5 * fbm(vec2(uv.x * 5.2 - uTime * 0.04, uv.y * 3.4 - uTime * 0.025));
    float mist = mix(smokeA, smokeB, 0.5);

    float swayL = sin(uTime * 0.85) * 0.16;
    float swayR = cos(uTime * 0.78 + 0.6) * 0.16;

    vec3 coolWhite = vec3(0.95, 0.97, 1.0);
    vec3 warmGold  = vec3(1.0, 0.95, 0.86);

    vec3 spotL = stadiumSpotlight(
      uv,
      aspect,
      vec2(0.22 + uParallax.x * 0.02, 1.03),
      vec2(0.44 + swayL, 0.14),
      0.18,
      mist,
      coolWhite
    );

    vec3 spotR = stadiumSpotlight(
      uv,
      aspect,
      vec2(0.78 + uParallax.x * 0.02, 1.03),
      vec2(0.56 + swayR, 0.14),
      0.18,
      mist,
      warmGold
    );

    vec3 totalLight = (spotL + spotR) * 0.36;
    baseRgb = 1.0 - (1.0 - clamp(baseRgb, 0.0, 1.0)) * (1.0 - clamp(totalLight, 0.0, 0.65));

    if (uBurn <= 0.001) {
      gl_FragColor = vec4(baseRgb, 1.0);
      return;
    }

    vec2 centered = (uv - 0.5) * vec2(aspect, 1.0);
    float radial = length(centered);
    float cornerDist = length(vec2(aspect * 0.5, 0.5));

    float nMacro = fbm(centered * 3.8 + vec2(uTime * 0.45, -uTime * 0.38));
    float nFine  = fbm(centered * 13.5 - vec2(uTime * 1.1, uTime * 0.85));
    float noiseRamp = smoothstep(0.0, 0.14, uBurn);
    float burnNoise = (nMacro * 0.19 + nFine * 0.06) * noiseRamp;

    float burnField = radial + burnNoise;
    float threshold = mix(-0.02, cornerDist + 0.32, uBurn);
    float edgeDelta = burnField - threshold;

    if (edgeDelta < 0.0) {
      discard;
    }

    float charBand = 1.0 - smoothstep(0.018, 0.12, edgeDelta);
    vec3 charredRgb = mix(baseRgb, vec3(0.03, 0.02, 0.02), charBand * 0.9);

    float flicker = 0.84 + 0.28 * sin(uTime * 16.0 + nFine * 11.0);
    float redGlow    = 1.0 - smoothstep(0.0, 0.08, edgeDelta);
    float orangeCore = 1.0 - smoothstep(0.0, 0.04, edgeDelta);
    float whiteHot   = 1.0 - smoothstep(0.0, 0.015, edgeDelta);

    vec3 fightRed   = vec3(0.878, 0.169, 0.125);
    vec3 flameAmber = vec3(1.0, 0.48, 0.08);
    vec3 hotCore    = vec3(1.0, 0.94, 0.72);

    vec3 flameColor = charredRgb;
    flameColor = mix(flameColor, fightRed * 1.4, redGlow * 0.88);
    flameColor = mix(flameColor, flameAmber * 1.6, orangeCore * flicker);
    flameColor += hotCore * whiteHot * 1.2 * flicker;

    float rimAlpha = smoothstep(0.0, 0.012, edgeDelta);
    gl_FragColor = vec4(flameColor, rimAlpha);
  }
`;

export function WalkoutIntro() {
  const [phase, setPhase] = useState<IntroPhase>("walkout");
  const [webglFallback, setWebglFallback] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prePaintImgRef = useRef<HTMLDivElement | null>(null);
  const fallbackBgRef = useRef<HTMLDivElement | null>(null);
  const overlayUiRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const fxLayerRef = useRef<HTMLDivElement | null>(null);
  const walkoutTlRef = useRef<gsap.core.Timeline | null>(null);
  const completedRef = useRef(false);

  const shaderRef = useRef<{
    uWalkZoom: { value: number };
    uBurn: { value: number };
    uParallax: { value: THREE.Vector2 };
    targetParallax: THREE.Vector2;
  } | null>(null);

  const isDone = phase === "done";

  const finishIntroImmediately = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    walkoutTlRef.current?.kill();
    walkoutTlRef.current = null;
    try {
      window.sessionStorage.setItem("guts_arena_entered", "1");
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent("guts:arena-entered"));
    setPhase("done");
  }, []);

  const handleSkipIntro = useCallback(() => {
    unlockAudio();
    playSound("intro-arena", { volumeScale: 0.75 });
    finishIntroImmediately();
  }, [finishIntroImmediately]);

  // Lock scroll while walkout is active; restore cleanly on completion
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });

    if (isDone) {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      return;
    }

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, [isDone]);

  // Preload SFX + bypass for reduced motion / repeat session visits / ?direct=1 ad links
  useEffect(() => {
    preloadCoreSounds();

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let shouldBypass = prefersReduced;
    try {
      const params = new URLSearchParams(window.location.search);
      const isDirect =
        params.get("direct") === "1" || window.location.hash.length > 1;
      const alreadyEntered =
        window.sessionStorage.getItem("guts_arena_entered") === "1";
      if (isDirect || alreadyEntered) {
        shouldBypass = true;
      }
    } catch {
      // ignore
    }

    if (shouldBypass) {
      finishIntroImmediately();
      return;
    }

    // Unlock & play arena bell if user taps/clicks anywhere during the walkout
    const onEarlyGesture = () => {
      unlockAudio();
      playSound("intro-arena");
      window.removeEventListener("pointerdown", onEarlyGesture);
    };
    window.addEventListener("pointerdown", onEarlyGesture, { passive: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSkipIntro();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("pointerdown", onEarlyGesture);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [finishIntroImmediately, handleSkipIntro]);

  // Mount Three.js WebGL Arena POV Walkout + Center-Out Burn Dissolve
  useEffect(() => {
    if (isDone) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uResolution = {
      value: new THREE.Vector2(window.innerWidth, window.innerHeight),
    };
    const uImageSize = { value: new THREE.Vector2(1920, 1080) };
    const uParallax = { value: new THREE.Vector2(0, 0) };
    const targetParallax = new THREE.Vector2(0, 0);
    const uWalkZoom = { value: 1.0 };
    const uBurn = { value: 0.0 };
    const uTime = { value: 0.0 };

    let textureReady = false;
    let firstTextureFramePainted = false;

    const texLoader = new THREE.TextureLoader();
    const arenaTex = texLoader.load(ARENA_IMAGE_URL, (loaded) => {
      const img = loaded.image as HTMLImageElement | undefined;
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        uImageSize.value.set(img.naturalWidth, img.naturalHeight);
      }
      textureReady = true;
    });
    arenaTex.minFilter = THREE.LinearFilter;
    arenaTex.magFilter = THREE.LinearFilter;
    arenaTex.generateMipmaps = false;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: arenaTex },
        uResolution,
        uImageSize,
        uParallax,
        uWalkZoom,
        uBurn,
        uTime,
      },
      vertexShader: BURN_VERTEX_SHADER,
      fragmentShader: BURN_FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    shaderRef.current = { uWalkZoom, uBurn, uParallax, targetParallax };

    const handleResize = () => {
      if (!renderer) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      uResolution.value.set(window.innerWidth, window.innerHeight);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetParallax.set(nx, -ny);
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      uTime.value = (now - startTime) * 0.001;
      uParallax.value.lerp(targetParallax, 0.07);
      if (renderer && textureReady) {
        renderer.render(scene, camera);
        if (!firstTextureFramePainted && prePaintImgRef.current) {
          firstTextureFramePainted = true;
          prePaintImgRef.current.style.opacity = "0";
          prePaintImgRef.current.style.visibility = "hidden";
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      geometry.dispose();
      material.dispose();
      arenaTex.dispose();
      renderer?.dispose();
      shaderRef.current = null;
    };
  }, [isDone]);

  // Automatic 2.8s POV Arena Walkout Timeline -> Seamless Center-Out Burn Into Hero
  useEffect(() => {
    if (isDone || completedRef.current) return;

    const tl = gsap.timeline({
      onComplete: () => {
        finishIntroImmediately();
      },
    });
    walkoutTlRef.current = tl;

    // 0.0s -> 1.75s: Smooth POV forward walk-in toward the glowing Octagon + progress fill
    if (shaderRef.current) {
      tl.to(
        shaderRef.current.uWalkZoom,
        {
          value: 1.28,
          duration: WALKOUT_HOLD_SEC + 0.35,
          ease: "power2.in",
        },
        0
      );
    } else if (fallbackBgRef.current) {
      tl.fromTo(
        fallbackBgRef.current,
        { scale: 1 },
        { scale: 1.22, duration: WALKOUT_HOLD_SEC + 0.35, ease: "power2.in" },
        0
      );
    }

    if (prePaintImgRef.current) {
      tl.fromTo(
        prePaintImgRef.current,
        { scale: 1 },
        { scale: 1.22, duration: WALKOUT_HOLD_SEC, ease: "power2.in" },
        0
      );
    }

    if (progressBarRef.current) {
      tl.fromTo(
        progressBarRef.current,
        { scaleX: 0 },
        { scaleX: 1, duration: WALKOUT_HOLD_SEC, ease: "none" },
        0
      );
    }

    // 1.55s: Fade out walkout UI & camera flashes cleanly right before burn opens
    if (overlayUiRef.current) {
      tl.to(
        overlayUiRef.current,
        {
          autoAlpha: 0,
          scale: 1.05,
          duration: 0.3,
          ease: "power2.in",
        },
        WALKOUT_HOLD_SEC - 0.2
      );
    }

    if (fxLayerRef.current) {
      tl.to(
        fxLayerRef.current,
        { autoAlpha: 0, duration: 0.32, ease: "power2.out" },
        WALKOUT_HOLD_SEC - 0.15
      );
    }

    // 1.75s -> 2.8s: Automatic Center-Out Burning Page Dissolve directly into Hero!
    tl.add(() => {
      if (completedRef.current) return;
      setPhase("burning");
      if (prePaintImgRef.current) {
        prePaintImgRef.current.style.opacity = "0";
        prePaintImgRef.current.style.visibility = "hidden";
      }
      window.dispatchEvent(new CustomEvent("guts:arena-entered"));
      playSound("intro-arena");
    }, WALKOUT_HOLD_SEC);

    if (shaderRef.current) {
      tl.to(
        shaderRef.current.uBurn,
        {
          value: 1.0,
          duration: BURN_DISSOLVE_SEC,
          ease: "power2.inOut",
        },
        WALKOUT_HOLD_SEC
      );
    } else if (fallbackBgRef.current) {
      tl.to(
        fallbackBgRef.current,
        {
          autoAlpha: 0,
          scale: 1.32,
          duration: 0.65,
          ease: "power2.inOut",
        },
        WALKOUT_HOLD_SEC
      );
    }

    return () => {
      tl.kill();
    };
  }, [finishIntroImmediately, isDone]);

  if (isDone) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Entering Guts Fight Club Arena"
      className="fixed inset-0 overflow-hidden"
      style={{ zIndex: "var(--z-modal)" }}
    >
      {/* Instant first-paint arena image (hides seamlessly once WebGL renders frame 0) */}
      {!webglFallback && (
        <div
          ref={prePaintImgRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[var(--color-obsidian)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ARENA_IMAGE_URL}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {/* Full-Viewport WebGL POV Arena Walkout + Center-Out Burn Dissolve Canvas */}
      {!webglFallback ? (
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 block h-full w-full"
          aria-hidden="true"
        />
      ) : (
        <div
          ref={fallbackBgRef}
          className="pointer-events-none absolute inset-0 bg-[var(--color-obsidian)]"
          aria-hidden="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ARENA_IMAGE_URL}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {/* Live Audience Camera Flashes */}
      <div
        ref={fxLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ zIndex: "var(--z-stage)" }}
      >
        <ArenaFlashes />
      </div>

      {/* Zero-Click Automatic Walkout Overlay + Optional Skip Button */}
      <div
        ref={overlayUiRef}
        className="relative flex h-full w-full flex-col items-center justify-between px-[var(--gutter)] py-[var(--space-7)] text-center"
        style={{ zIndex: "var(--z-overlay)" }}
      >
        {/* Top Broadcast Tag + Optional Skip Button */}
        <div className="relative flex w-full items-center justify-center">
          <div className="hud-tabular inline-flex items-center gap-[var(--space-3)] border border-[var(--border-strong)] bg-[var(--color-hud-glass)] px-[var(--space-4)] py-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-white)]">
            <span
              className="live-dot inline-block h-[var(--space-2)] w-[var(--space-2)]"
              aria-hidden="true"
            />
            <span>ENTERING THE ARENA · CHAMPA GALI, NEW DELHI</span>
          </div>

          <button
            type="button"
            onClick={handleSkipIntro}
            className="hud-tabular absolute right-0 cursor-pointer border border-[var(--color-border-dark-strong)] bg-[var(--color-hud-glass)] px-[var(--space-4)] py-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-hud)] text-[var(--color-canvas)] transition-colors hover:border-[var(--color-red)] hover:text-[var(--color-white)]"
          >
            SKIP →
          </button>
        </div>

        {/* Center Brand Crest + Auto-Walkout Progress Bar (Zero Click Required) */}
        <div className="intro-center-scrim flex flex-col items-center gap-[var(--space-5)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/brand/logo-dark-hero.png"
            alt="Guts Fight Club — No Guts No Glory"
            className="intro-logo-glow"
          />

          <p className="max-w-[var(--measure)] font-[family-name:var(--font-cond)] text-[length:var(--text-body)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-white)]">
            MMA · BOXING · REAL COACHES · ZERO EGO
          </p>

          <div className="intro-loader-track" aria-hidden="true">
            <div ref={progressBarRef} className="intro-loader-fill" />
          </div>
        </div>

        {/* Bottom Cue */}
        <p className="hud-tabular border border-[var(--color-border-dark-strong)] bg-[var(--color-hud-glass)] px-[var(--space-4)] py-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-white)]">
          ROUND ONE IS ON US · PRESS ESC OR SKIP ANYTIME
        </p>
      </div>
    </div>
  );
}
