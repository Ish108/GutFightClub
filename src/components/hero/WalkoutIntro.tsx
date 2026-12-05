"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { Flame } from "lucide-react";
import { playSound, preloadCoreSounds, unlockAudio } from "@/lib/soundManager";
import { ArenaFlashes } from "@/components/hero/ArenaFlashes";

type IntroPhase = "loading" | "ready" | "burning" | "done";

const ARENA_IMAGE_URL = "/images/intro/ufc-arena-vibrant.jpg";
const LOADER_STATUS_EARLY = "CHAMPA GALI · NEW DELHI";
const LOADER_STATUS_MID = "CALIBRATING ARENA LIGHTS";
const LOADER_STATUS_READY = "ARENA READY · STEP IN";
const LOADER_DEFAULT_SEC = 1.35;
const LOADER_EXIT_DEFAULT_SEC = 0.48;
const LOADER_MAX_WAIT_MILLIS = 2200;
const LOADER_HOLD_MILLIS = 120;

function readTokenDurationSeconds(
  tokenName: string,
  fallbackSeconds: number
): number {
  if (typeof window === "undefined") return fallbackSeconds;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallbackSeconds;
  const isMillis =
    raw.length >= 2 &&
    raw.charCodeAt(raw.length - 2) === 109 &&
    raw.charCodeAt(raw.length - 1) === 115;
  return isMillis ? parsed / 1000 : parsed;
}

const BURN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Vibrant live UFC arena shader with moving stadium searchlights + center-out burning page dissolve
const BURN_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform vec2 uParallax;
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

  // Object-fit: cover UV calculation so UFC arena fills any screen aspect cleanly
  vec2 coverUv(vec2 uv, vec2 res, vec2 img) {
    float screenRatio = res.x / max(res.y, 1.0);
    float imgRatio = img.x / max(img.y, 1.0);
    vec2 scale = screenRatio > imgRatio
      ? vec2(1.0, imgRatio / screenRatio)
      : vec2(screenRatio / imgRatio, 1.0);
    vec2 centered = (uv - 0.5) * scale + 0.5;
    return clamp(centered + uParallax * 0.014, 0.002, 0.998);
  }

  // Subtle volumetric moving-head stadium searchlight with atmospheric mist scatter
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

    vec2 imgUv = coverUv(uv, uResolution, uImageSize);
    vec4 arenaTex = texture2D(uTex, imgUv);

    // Vibrant, natural broadcast exposure (minimal vignette so live audience & stadium stay bright & alive)
    float vig = smoothstep(1.45, 0.25, length((uv - 0.5) * vec2(aspect, 1.0)));
    vec3 baseRgb = arenaTex.rgb * (0.94 + 0.10 * vig);

    // Live drifting arena haze for volumetric searchlights
    float smokeA = 0.5 + 0.5 * fbm(vec2(uv.x * 3.6 + uTime * 0.05, uv.y * 2.8 - uTime * 0.03));
    float smokeB = 0.5 + 0.5 * fbm(vec2(uv.x * 5.2 - uTime * 0.04, uv.y * 3.4 - uTime * 0.025));
    float mist = mix(smokeA, smokeB, 0.5);

    float swayL = sin(uTime * 0.42) * 0.14;
    float swayR = cos(uTime * 0.38 + 0.6) * 0.14;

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

    // When uBurn <= 0, display full vibrant live UFC arena
    if (uBurn <= 0.001) {
      gl_FragColor = vec4(baseRgb, 1.0);
      return;
    }

    // Center-out burning page dissolve when user clicks ENTER THE ARENA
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
  const [phase, setPhase] = useState<IntroPhase>("loading");
  const [webglFallback, setWebglFallback] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prePaintImgRef = useRef<HTMLDivElement | null>(null);
  const fallbackBgRef = useRef<HTMLDivElement | null>(null);
  const lobbyUiRef = useRef<HTMLDivElement | null>(null);
  const fxLayerRef = useRef<HTMLDivElement | null>(null);
  const enterBtnRef = useRef<HTMLButtonElement | null>(null);

  const preloaderRef = useRef<HTMLDivElement | null>(null);
  const loaderFillRef = useRef<HTMLDivElement | null>(null);
  const loaderPctRef = useRef<HTMLSpanElement | null>(null);
  const loaderStatusRef = useRef<HTMLParagraphElement | null>(null);
  const loaderTrackRef = useRef<HTMLDivElement | null>(null);

  const shaderRef = useRef<{
    uBurn: { value: number };
    uParallax: { value: THREE.Vector2 };
    targetParallax: THREE.Vector2;
  } | null>(null);

  const isDone = phase === "done";
  const isLoading = phase === "loading";

  // Force scroll position to exact top on load & intro finish, locking scroll while intro is active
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

  // Preload core arena SFX + auto-skip intro for repeat session visits or ?direct=1 ad links
  useEffect(() => {
    preloadCoreSounds();
    try {
      const params = new URLSearchParams(window.location.search);
      const isDirect = params.get("direct") === "1" || window.location.hash.length > 1;
      const alreadyEntered = window.sessionStorage.getItem("guts_arena_entered") === "1";
      if (isDirect || alreadyEntered) {
        window.dispatchEvent(new CustomEvent("guts:arena-entered"));
        setPhase("done");
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  // Continuous delta-clamped preloader (immune to initial hydration/shader stalls — never skips 0% -> 100%!)
  useEffect(() => {
    if (phase !== "loading") return;

    try {
      const params = new URLSearchParams(window.location.search);
      const isDirect = params.get("direct") === "1" || window.location.hash.length > 1;
      const alreadyEntered = window.sessionStorage.getItem("guts_arena_entered") === "1";
      if (isDirect || alreadyEntered) {
        window.dispatchEvent(new CustomEvent("guts:arena-entered"));
        setPhase("done");
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      setPhase("ready");
      return;
    }

    let cancelled = false;
    let assetsReady = false;
    let maxWaitTimer: number | null = null;
    let holdTimer: number | null = null;
    let exitTween: gsap.core.Tween | null = null;
    let rafId = 0;

    const loaderDurSec = Math.max(
      1.2,
      readTokenDurationSeconds("--dur-intro-loader", LOADER_DEFAULT_SEC)
    );
    const exitDurSec = readTokenDurationSeconds(
      "--dur-intro-loader-exit",
      LOADER_EXIT_DEFAULT_SEC
    );

    let lastPct = -1;
    let lastStatus = "";

    const applyProgressToDom = (val: number) => {
      const clamped = Math.max(0, Math.min(100, val));
      if (loaderFillRef.current) {
        loaderFillRef.current.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`;
      }

      const rounded = Math.round(clamped);
      if (rounded !== lastPct) {
        lastPct = rounded;
        if (loaderPctRef.current) {
          loaderPctRef.current.textContent = `${String(rounded).padStart(2, "0")}%`;
        }
        if (loaderTrackRef.current) {
          loaderTrackRef.current.setAttribute("aria-valuenow", String(rounded));
        }
      }

      const nextStatus =
        clamped < 40
          ? LOADER_STATUS_EARLY
          : clamped < 85
            ? LOADER_STATUS_MID
            : LOADER_STATUS_READY;

      if (nextStatus !== lastStatus) {
        lastStatus = nextStatus;
        if (loaderStatusRef.current) {
          loaderStatusRef.current.textContent = nextStatus;
        }
      }
    };

    applyProgressToDom(0);

    const arenaImageReady = new Promise<void>((resolve) => {
      const probe = new Image();
      probe.src = ARENA_IMAGE_URL;
      const finishDecode = () => {
        if (typeof probe.decode === "function") {
          probe.decode().then(() => resolve()).catch(() => resolve());
        } else {
          resolve();
        }
      };
      if (probe.complete && probe.naturalWidth > 0) {
        finishDecode();
      } else {
        probe.onload = finishDecode;
        probe.onerror = () => resolve();
      }
    });

    const fontsReady =
      typeof document !== "undefined" && document.fonts?.ready
        ? document.fonts.ready.then(() => undefined).catch(() => undefined)
        : Promise.resolve();

    const maxWaitCap = new Promise<void>((resolve) => {
      maxWaitTimer = window.setTimeout(resolve, LOADER_MAX_WAIT_MILLIS);
    });

    void Promise.race([
      Promise.all([arenaImageReady, fontsReady]),
      maxWaitCap,
    ]).then(() => {
      if (!cancelled) {
        assetsReady = true;
      }
    });

    // Wait 2 painted frames so initial hydration/WebGL compilation finishes before counting begins,
    // then advance smoothly with strictly clamped dt <= 25ms per painted frame (mathematically impossible to jump!)
    let linearT = 0;
    let lastNow = 0;

    const finishPreloader = () => {
      if (cancelled) return;
      applyProgressToDom(100);
      holdTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (preloaderRef.current) {
          exitTween = gsap.to(preloaderRef.current, {
            autoAlpha: 0,
            yPercent: -4,
            duration: exitDurSec,
            ease: "power3.inOut",
            onComplete: () => {
              if (!cancelled) {
                setPhase("ready");
              }
            },
          });
        } else {
          setPhase("ready");
        }
      }, LOADER_HOLD_MILLIS);
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (lastNow === 0) {
        lastNow = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Clamp frame delta to <= 25ms so any main-thread hitch NEVER skips numbers
      const dt = Math.min(0.025, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      // Gently cruise near 92% only if assets are still decoding; otherwise glide smoothly to 1.0
      const stepRate = !assetsReady && linearT >= 0.88 ? 0.08 : 1 / loaderDurSec;
      const cap = assetsReady ? 1 : 0.94;
      linearT = Math.min(cap, linearT + dt * stepRate);

      // Silky cubic ease-in-out display curve
      const eased =
        linearT < 0.5
          ? 2 * linearT * linearT
          : 1 - Math.pow(-2 * linearT + 2, 2) / 2;
      applyProgressToDom(eased * 100);

      if (linearT >= 0.999 && assetsReady) {
        finishPreloader();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    // Start after 2 painted frames so frame 0 renders 00% cleanly on screen first
    rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      exitTween?.kill();
      if (maxWaitTimer !== null) window.clearTimeout(maxWaitTimer);
      if (holdTimer !== null) window.clearTimeout(holdTimer);
    };
  }, [phase]);

  // Mount Three.js WebGL Vibrant UFC Arena + Center-Out Burn Shader and dispose cleanly when done
  useEffect(() => {
    if (isDone) return;
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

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
      setWebglFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uTex: { value: null as THREE.Texture | null },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uImageSize: { value: new THREE.Vector2(1376, 768) },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uBurn: { value: 0 },
      uTime: { value: 0 },
    };

    let texReady = false;
    const loader = new THREE.TextureLoader();
    const arenaTex = loader.load(ARENA_IMAGE_URL, (tex) => {
      const img = tex.image as HTMLImageElement | undefined;
      if (img && img.naturalWidth && img.naturalHeight) {
        uniforms.uImageSize.value.set(img.naturalWidth, img.naturalHeight);
      }
      tex.needsUpdate = true;
      texReady = true;
    });
    arenaTex.minFilter = THREE.LinearFilter;
    arenaTex.magFilter = THREE.LinearFilter;
    arenaTex.generateMipmaps = false;
    arenaTex.colorSpace = THREE.SRGBColorSpace;
    uniforms.uTex.value = arenaTex;

    const targetParallax = new THREE.Vector2(0, 0);
    shaderRef.current = {
      uBurn: uniforms.uBurn,
      uParallax: uniforms.uParallax,
      targetParallax,
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: BURN_VERTEX_SHADER,
      fragmentShader: BURN_FRAGMENT_SHADER,
      uniforms,
      transparent: true,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const handleResize = () => {
      if (!renderer) return;
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    };
    handleResize();
    window.addEventListener("resize", handleResize);

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetParallax.set(-nx, ny);
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let rafId = 0;
    let prePaintHidden = false;
    const startTime = performance.now();

    const tick = (now: number) => {
      uniforms.uTime.value = (now - startTime) * 0.001;
      uniforms.uParallax.value.lerp(targetParallax, 0.06);
      if (texReady) {
        renderer?.render(scene, camera);
        // Hide instant pre-paint <img> once WebGL canvas has rendered the texture cleanly
        if (!prePaintHidden && prePaintImgRef.current) {
          prePaintHidden = true;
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

  // Click "ENTER THE ARENA" or press Enter -> Center-Out Burning Page Dissolve
  const handleSkipIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem("guts_arena_entered", "1");
    } catch {
      // ignore
    }
    unlockAudio();
    window.dispatchEvent(new CustomEvent("guts:arena-entered"));
    setPhase("done");
  }, []);

  const handleEnterArena = useCallback(() => {
    if (phase !== "ready") return;

    try {
      window.sessionStorage.setItem("guts_arena_entered", "1");
    } catch {
      // ignore
    }

    // Unlock Web Audio on this user gesture and trigger Sound 1 (Ring Bell + Crowd Roar) at 0ms
    unlockAudio();
    playSound("intro-arena");

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      window.dispatchEvent(new CustomEvent("guts:arena-entered"));
      setPhase("done");
      return;
    }

    setPhase("burning");

    // Ensure pre-paint static image is hidden before center burn opens transparent hole
    if (prePaintImgRef.current) {
      prePaintImgRef.current.style.opacity = "0";
      prePaintImgRef.current.style.visibility = "hidden";
    }

    window.dispatchEvent(new CustomEvent("guts:arena-entered"));

    if (lobbyUiRef.current) {
      gsap.killTweensOf(lobbyUiRef.current);
      gsap.to(lobbyUiRef.current, {
        autoAlpha: 0,
        scale: 1.06,
        duration: 0.35,
        ease: "power2.in",
      });
    }

    if (fxLayerRef.current) {
      gsap.killTweensOf(fxLayerRef.current);
      gsap.to(fxLayerRef.current, {
        autoAlpha: 0,
        duration: 0.38,
        ease: "power2.out",
      });
    }

    if (shaderRef.current) {
      gsap.to(shaderRef.current.uBurn, {
        value: 1.0,
        duration: 1.45,
        ease: "power2.inOut",
        onComplete: () => {
          setPhase("done");
        },
      });
    } else if (fallbackBgRef.current) {
      gsap.to(fallbackBgRef.current, {
        autoAlpha: 0,
        scale: 1.06,
        duration: 0.65,
        ease: "power2.inOut",
        onComplete: () => {
          setPhase("done");
        },
      });
    } else {
      setPhase("done");
    }
  }, [phase]);

  // Animate Lobby UI in smoothly + enable Enter keyboard trigger ONLY once phase === "ready"
  useEffect(() => {
    if (phase !== "ready") return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const tweens: gsap.core.Tween[] = [];
    if (lobbyUiRef.current) {
      if (prefersReduced) {
        gsap.set(lobbyUiRef.current, { autoAlpha: 1, y: 0, scale: 1 });
      } else {
        tweens.push(
          gsap.fromTo(
            lobbyUiRef.current,
            { autoAlpha: 0, y: 14, scale: 0.98 },
            { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, ease: "power3.out" }
          )
        );
      }
    }

    enterBtnRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleEnterArena();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      tweens.forEach((t) => t.kill());
    };
  }, [phase, handleEnterArena]);

  if (isDone) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Enter Guts Fight Club Arena"
      className="fixed inset-0 overflow-hidden"
      style={{ zIndex: "var(--z-modal)" }}
    >
      {/* Instant first-paint vibrant arena image (hides seamlessly the instant WebGL renders frame 0) */}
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

      {/* Full-Viewport WebGL Vibrant Live UFC Octagon Arena + Center-Out Burn Dissolve Canvas */}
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

      {/* Sparkling Live Audience Camera Flashes */}
      <div
        ref={fxLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ zIndex: "var(--z-stage)" }}
      >
        <ArenaFlashes />
      </div>

      {/* UFC Tournament Cage Lobby + "ENTER THE ARENA" Button */}
      <div
        ref={lobbyUiRef}
        aria-hidden={isLoading}
        className={`relative flex h-full w-full flex-col items-center justify-between px-[var(--gutter)] py-[var(--space-7)] text-center opacity-0 invisible${isLoading ? " pointer-events-none" : ""}`}
        style={{ zIndex: "var(--z-overlay)" }}
      >
        {/* Top Main Event Broadcast Telemetry + Unobtrusive Skip Control */}
        <div className="relative flex w-full items-center justify-center">
          <div className="hud-tabular inline-flex items-center gap-[var(--space-3)] border border-[var(--border-strong)] bg-[var(--color-hud-glass)] px-[var(--space-4)] py-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-white)]">
            <span className="live-dot inline-block h-[var(--space-2)] w-[var(--space-2)]" aria-hidden="true" />
            <span>MAIN EVENT · CHAMPA GALI, NEW DELHI</span>
          </div>

          <button
            type="button"
            onClick={handleSkipIntro}
            className="hud-tabular absolute right-0 cursor-pointer border border-[var(--color-border-dark-strong)] bg-[var(--color-hud-glass)] px-[var(--space-3)] py-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-hud)] text-[var(--color-text-dark-secondary)] transition-colors hover:border-[var(--color-red)] hover:text-[var(--color-white)]"
          >
            SKIP →
          </button>
        </div>

        {/* Center Octagon Crest + Enter The Arena CTA (soft local scrim keeps crowd vibrant around it) */}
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

          <button
            ref={enterBtnRef}
            type="button"
            onClick={handleEnterArena}
            disabled={phase !== "ready"}
            className="cta-primary cursor-pointer px-[var(--space-7)] py-[var(--space-4)] text-[length:var(--text-body-lg)]"
            style={{ boxShadow: "var(--shadow-cta-pulse)" }}
          >
            <Flame className="h-[var(--space-5)] w-[var(--space-5)]" aria-hidden="true" />
            <span>ENTER THE ARENA</span>
          </button>
        </div>

        {/* Bottom Subtle Arena Cue */}
        <p className="hud-tabular inline-flex items-center border border-[var(--border-strong)] bg-[var(--color-hud-glass)] px-[var(--space-4)] py-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-canvas)]">
          CLICK OR PRESS ENTER · ROUND ONE IS ON US
        </p>
      </div>

      {/* Sleek Cinematic Obsidian Preloader Bar (mounts over warm WebGL arena until ready) */}
      {isLoading && (
        <div
          ref={preloaderRef}
          className="intro-preloader-screen"
          aria-live="polite"
          aria-label="Preparing Guts Fight Club Arena"
        >
          <div className="intro-preloader-inner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/brand/logo-dark-hero.png"
              alt="Guts Fight Club"
              className="intro-loader-logo"
            />

            <p ref={loaderStatusRef} className="intro-loader-status">
              {LOADER_STATUS_EARLY}
            </p>

            <div
              ref={loaderTrackRef}
              className="intro-loader-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={0}
              aria-label="Arena loading progress"
            >
              <div ref={loaderFillRef} className="intro-loader-fill" />
            </div>

            <span ref={loaderPctRef} className="intro-loader-pct hud-tabular">
              00%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
