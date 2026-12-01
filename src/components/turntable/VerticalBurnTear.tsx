"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";

export type VerticalBurnMode = "opening" | "closing" | null;

export interface VerticalBurnTearProps {
  mode: VerticalBurnMode;
  onComplete: () => void;
  onSeamClosed?: () => void;
}

const TEAR_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Real-time vertical center-line tear & burn dissolve shader:
// 0.00 -> 0.22: Molten vertical crack ignites at uv.x = 0.5 growing from y = 0.5 to top & bottom
// 0.18 -> 1.00: Burning vertical rift tears open left & right revealing live Sport Dimension underneath
const TEAR_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTear;
  uniform float uTime;
  uniform float uOpacity;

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
      p = p * 2.06 + vec2(2.7, 5.3);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // Rising organic fire turbulence along vertical axis
    vec2 flowUv = vec2((uv.x - 0.5) * aspect, uv.y);
    float nMacro = fbm(flowUv * 4.2 + vec2(uTime * 0.25, -uTime * 0.95));
    float nFine  = fbm(flowUv * 15.0 + vec2(-uTime * 0.65, -uTime * 1.9));

    // Rich dark obsidian curtain surface with subtle carbon weave
    float grain = 0.5 + 0.5 * nFine;
    vec3 obsidianBase = vec3(0.027, 0.027, 0.035) + vec3(0.012, 0.010, 0.014) * grain;

    float dx = abs(uv.x - 0.5);
    float dy = abs(uv.y - 0.5);

    // Phase 1 (0.00 -> 0.28): Deliberate, clearly visible vertical seam ignites down dead center (y=0.5 outward)
    float crackGrow = smoothstep(0.0, 0.28, uTear);
    float crackHalfH = mix(0.03, 0.58, crackGrow);
    float vertMask = 1.0 - smoothstep(crackHalfH - 0.08, crackHalfH + 0.02, dy);

    float crackWobble = (nMacro * 0.011 + nFine * 0.003) * crackGrow;
    float seamDist = abs((uv.x - 0.5) + crackWobble);

    // Phase 2 (0.24 -> 1.00): Vertical rift slowly tears open outward left & right
    float tearProgress = smoothstep(0.24, 1.0, uTear);
    float noiseRamp = smoothstep(0.16, 0.40, uTear);
    float fbmNoise = (nMacro * 0.068 + nFine * 0.022) * noiseRamp;

    // Subtle mid-height tension bow so tear peels organically from center outward
    float centerBow = (1.0 - pow(min(dy * 2.0, 1.0), 1.7)) * 0.045 * smoothstep(0.24, 0.48, uTear) * (1.0 - tearProgress);
    float splitHalfWidth = mix(-0.010, 0.64, tearProgress) + centerBow;
    float edgeDelta = (dx + fbmNoise) - splitHalfWidth;

    // Torn-open center becomes 100% transparent revealing Sport Dimension underneath
    if (tearProgress > 0.001 && edgeDelta < 0.0) {
      discard;
    }

    // Restrained, classy smoldering ember palette (less vibrant, razor-thin charred edge — not loud fire)
    vec3 mutedCrimson = vec3(0.58, 0.11, 0.08);
    vec3 warmEmber    = vec3(0.76, 0.32, 0.09);
    vec3 subtleGlint  = vec3(0.95, 0.78, 0.55);
    float flicker     = 0.88 + 0.14 * sin(uTime * 11.0 + nFine * 9.0 + uv.y * 6.0);

    // Tight, subtle smoldering bands along the torn paper edge
    float tearPresence = smoothstep(0.22, 0.34, uTear);
    float charBand     = (1.0 - smoothstep(0.008, 0.056, edgeDelta)) * tearPresence;
    float redGlow      = (1.0 - smoothstep(0.0, 0.032, edgeDelta)) * tearPresence;
    float emberCore    = (1.0 - smoothstep(0.0, 0.014, edgeDelta)) * tearPresence;
    float thinGlint    = (1.0 - smoothstep(0.0, 0.005, edgeDelta)) * tearPresence;

    vec3 color = mix(obsidianBase, vec3(0.016, 0.014, 0.015), charBand * 0.92);
    color = mix(color, mutedCrimson, redGlow * 0.78);
    color = mix(color, warmEmber, emberCore * 0.74 * flicker);
    color += subtleGlint * thinGlint * 0.42 * flicker;

    // Subtle, clearly visible vertical seam glow (dominant during 0.00 -> 0.30 before parting)
    float crackIntensity = smoothstep(0.0, 0.06, uTear) * (1.0 - smoothstep(0.26, 0.44, uTear)) * vertMask;
    float crackRed   = (1.0 - smoothstep(0.0, 0.022, seamDist)) * crackIntensity;
    float crackEmber = (1.0 - smoothstep(0.0, 0.009, seamDist)) * crackIntensity;
    float crackGlint = (1.0 - smoothstep(0.0, 0.0035, seamDist)) * crackIntensity;

    color = mix(color, mutedCrimson * 1.1, crackRed * 0.85);
    color = mix(color, warmEmber * 1.1, crackEmber * 0.8 * flicker);
    color += subtleGlint * crackGlint * 0.55 * flicker;

    // Crisp feathered alpha right at the disintegrating ash rim
    float rimAlpha = mix(1.0, smoothstep(0.0, 0.009, edgeDelta), tearPresence);
    float finalAlpha = rimAlpha * uOpacity;

    if (finalAlpha <= 0.002) {
      discard;
    }

    gl_FragColor = vec4(color, finalAlpha);
  }
`;

export function VerticalBurnTear({
  mode,
  onComplete,
  onSeamClosed,
}: VerticalBurnTearProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backingRef = useRef<HTMLDivElement | null>(null);

  const onCompleteRef = useRef(onComplete);
  const onSeamClosedRef = useRef(onSeamClosed);
  onCompleteRef.current = onComplete;
  onSeamClosedRef.current = onSeamClosed;

  useEffect(() => {
    if (!mode) return;

    const backingEl = backingRef.current;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      if (mode === "closing") {
        onSeamClosedRef.current?.();
      }
      onCompleteRef.current();
      return;
    }

    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    // Ensure opaque obsidian backing covers frame 0 on opening (zero flash of SportDimensionView)
    if (backingEl) {
      gsap.killTweensOf(backingEl);
      backingEl.style.opacity = mode === "opening" ? "1" : "0";
      backingEl.style.visibility = mode === "opening" ? "visible" : "hidden";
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
      if (!backingEl) {
        if (mode === "closing") onSeamClosedRef.current?.();
        onCompleteRef.current();
        return;
      }

      backingEl.style.visibility = "visible";

      const tl = gsap.timeline({
        onComplete: () => onCompleteRef.current(),
      });

      if (mode === "opening") {
        tl.fromTo(
          backingEl,
          { autoAlpha: 1 },
          { autoAlpha: 0, duration: 0.48, ease: "power2.out" }
        );
      } else {
        tl.fromTo(
          backingEl,
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            duration: 0.28,
            ease: "power2.in",
            onComplete: () => onSeamClosedRef.current?.(),
          }
        ).to(
          backingEl,
          {
            autoAlpha: 0,
            duration: 0.32,
            ease: "power2.out",
          },
          "+=0.06"
        );
      }

      return () => {
        tl.kill();
      };
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uResolution: {
        value: new THREE.Vector2(window.innerWidth, window.innerHeight),
      },
      uTear: { value: mode === "opening" ? 0.0 : 1.0 },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: TEAR_VERTEX_SHADER,
      fragmentShader: TEAR_FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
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

    // Render frame 0 immediately so WebGL obsidian curtain covers viewport before backing clears
    renderer.render(scene, camera);

    let rafId = 0;
    let backingCleared = mode !== "opening";
    const startTime = performance.now();
    const tick = (now: number) => {
      uniforms.uTime.value = (now - startTime) * 0.001;
      renderer?.render(scene, camera);
      // Clear opaque backing right after first composited WebGL frame (well before tear opens at uTear=0.18)
      if (!backingCleared && backingEl) {
        backingCleared = true;
        backingEl.style.opacity = "0";
        backingEl.style.visibility = "hidden";
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    const tl = gsap.timeline({
      onComplete: () => {
        onCompleteRef.current();
      },
    });

    if (mode === "opening") {
      tl.to(uniforms.uTear, {
        value: 1.0,
        duration: 2.05,
        ease: "power2.inOut",
      });
    } else {
      tl.to(uniforms.uTear, {
        value: 0.0,
        duration: 1.75,
        ease: "power2.inOut",
        onComplete: () => {
          onSeamClosedRef.current?.();
        },
      }).to(
        uniforms.uOpacity,
        {
          value: 0.0,
          duration: 0.36,
          ease: "power2.out",
        },
        "+=0.06"
      );
    }

    return () => {
      tl.kill();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      geometry.dispose();
      material.dispose();
      renderer?.dispose();
    };
  }, [mode]);

  if (!mode) return null;

  return (
    <div
      aria-hidden="true"
      data-vertical-burn-tear={mode}
      className="pointer-events-none fixed inset-[var(--space-0)] overflow-hidden"
      style={{ zIndex: "var(--z-burn-curtain)" }}
    >
      {/* Frame-0 opaque obsidian backing prevents any 16ms flash before WebGL compiles; also serves as non-WebGL fallback */}
      <div
        ref={backingRef}
        aria-hidden="true"
        className="absolute inset-[var(--space-0)] bg-[var(--color-obsidian-deep)]"
        style={{
          opacity: mode === "opening" ? 1 : 0,
          visibility: mode === "opening" ? "visible" : "hidden",
        }}
      />
      <canvas
        ref={canvasRef}
        className="relative block h-full w-full"
        aria-hidden="true"
      />
    </div>
  );
}
