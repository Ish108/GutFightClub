"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as THREE from "three";
import { playSound, unlockAudio } from "@/lib/soundManager";

export interface HeavyBag3DHandle {
  triggerStrike: (strength?: number) => void;
}

export interface HeavyBag3DProps {
  impulseSignal?: number;
  className?: string;
}

interface PendulumPhysicsState {
  angleZ: number;
  velZ: number;
  angleX: number;
  velX: number;
  twistY: number;
  velY: number;
  rimFlash: number;
  lastScrollY: number;
  elapsed: number;
  strikeParity: number;
}

interface LeatherTextureBundle {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function createProceduralLeatherTextures(): LeatherTextureBundle | null {
  if (typeof document === "undefined") return null;

  const width = 256;
  const height = 512;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext("2d");

  if (!bumpCtx || !roughCtx) return null;

  // Deterministic LCG for crisp pebbled leather micro-grain
  let seed = 133742;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Base leather tone
  bumpCtx.fillStyle = "rgb(128, 128, 128)";
  bumpCtx.fillRect(0, 0, width, height);

  roughCtx.fillStyle = "rgb(166, 166, 166)";
  roughCtx.fillRect(0, 0, width, height);

  // Subtle vertical specular compression gradient (slightly smoother upper strike zone)
  const roughGrad = roughCtx.createLinearGradient(0, 0, 0, height);
  roughGrad.addColorStop(0, "rgb(176, 176, 176)");
  roughGrad.addColorStop(0.28, "rgb(138, 138, 138)");
  roughGrad.addColorStop(0.55, "rgb(124, 124, 124)");
  roughGrad.addColorStop(0.84, "rgb(154, 154, 154)");
  roughGrad.addColorStop(1, "rgb(188, 188, 188)");
  roughCtx.fillStyle = roughGrad;
  roughCtx.fillRect(0, 0, width, height);

  // Pebbled leather grain stipples
  for (let i = 0; i < 6400; i++) {
    const x = nextRand() * width;
    const y = nextRand() * height;
    const r = 0.7 + nextRand() * 1.9;
    const delta = Math.round((nextRand() - 0.5) * 44);
    const bVal = Math.max(80, Math.min(184, 128 + delta));
    const rVal = Math.max(108, Math.min(212, 156 - Math.round(delta * 0.5)));

    bumpCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r, 0, Math.PI * 2);
    bumpCtx.fill();

    roughCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
    roughCtx.fillRect(x, y, r, r);
  }

  // Subtle packed-sand horizontal weight creases near lower half
  bumpCtx.strokeStyle = "rgba(86, 86, 86, 0.36)";
  bumpCtx.lineWidth = 1.4;
  for (let c = 0; c < 18; c++) {
    const y = height * (0.58 + nextRand() * 0.34);
    bumpCtx.beginPath();
    bumpCtx.moveTo(0, y);
    for (let x = 0; x <= width; x += 32) {
      bumpCtx.lineTo(x, y + Math.sin(x * 0.05 + c) * 2.2);
    }
    bumpCtx.stroke();
  }

  // Stitched horizontal collar seams & reinforcement panel lines
  const stitchRows = [
    height * 0.11,
    height * 0.13,
    height * 0.87,
    height * 0.89,
  ];
  for (const y of stitchRows) {
    bumpCtx.strokeStyle = "rgb(64, 64, 64)";
    bumpCtx.lineWidth = 2;
    bumpCtx.beginPath();
    bumpCtx.moveTo(0, y);
    bumpCtx.lineTo(width, y);
    bumpCtx.stroke();

    bumpCtx.strokeStyle = "rgb(198, 198, 198)";
    bumpCtx.lineWidth = 1.2;
    bumpCtx.setLineDash([4, 4]);
    bumpCtx.beginPath();
    bumpCtx.moveTo(0, y + 2.5);
    bumpCtx.lineTo(width, y + 2.5);
    bumpCtx.stroke();
    bumpCtx.setLineDash([]);

    roughCtx.strokeStyle = "rgb(218, 218, 218)";
    roughCtx.lineWidth = 3;
    roughCtx.beginPath();
    roughCtx.moveTo(0, y);
    roughCtx.lineTo(width, y);
    roughCtx.stroke();
  }

  // Twin vertical stitched side-panel seams
  for (const x of [width * 0.25, width * 0.75]) {
    bumpCtx.strokeStyle = "rgb(72, 72, 72)";
    bumpCtx.lineWidth = 1.8;
    bumpCtx.beginPath();
    bumpCtx.moveTo(x, height * 0.1);
    bumpCtx.lineTo(x, height * 0.9);
    bumpCtx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(2, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(2, 1);

  return { bumpMap, roughnessMap };
}

export const HeavyBag3D = forwardRef<HeavyBag3DHandle, HeavyBag3DProps>(
  function HeavyBag3D({ impulseSignal, className }, ref) {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const bagBodyRef = useRef<HTMLDivElement | null>(null);
    const rimFlashRef = useRef<HTMLDivElement | null>(null);
    const lastSignalRef = useRef<number | undefined>(impulseSignal);
    const webglActiveRef = useRef<boolean>(false);
    const pointerDownPosRef = useRef<{
      id: number;
      x: number;
      y: number;
    } | null>(null);

    // 100% ref-driven damped pendulum & strike physics (zero React setState!)
    const physicsRef = useRef<PendulumPhysicsState>({
      angleZ: 0,
      velZ: 0,
      angleX: 0,
      velX: 0,
      twistY: 0,
      velY: 0,
      rimFlash: 0,
      lastScrollY: 0,
      elapsed: 0,
      strikeParity: 1,
    });

    const triggerStrike = useCallback((strength = 1) => {
      const clamped = Math.max(0.25, Math.min(1.5, strength));

      if (webglActiveRef.current) {
        const p = physicsRef.current;
        p.strikeParity *= -1;
        // Inject heavy realistic lateral + back-kick angular velocity + Y-twist + red rim flash
        p.velZ = Math.max(-2.6, Math.min(2.6, p.velZ + (0.98 + 0.18 * clamped) * clamped));
        p.velX = Math.max(-2.2, Math.min(2.2, p.velX - (0.74 + 0.14 * clamped) * clamped));
        p.velY = Math.max(
          -3.2,
          Math.min(3.2, p.velY + 1.15 * clamped * p.strikeParity)
        );
        p.rimFlash = Math.min(1.5, p.rimFlash + 1.05 * clamped);
      } else {
        // Fallback SVG recoil impulse when WebGL is unavailable
        const bodyEl = bagBodyRef.current;
        if (bodyEl) {
          bodyEl.style.setProperty("--bag-strike-scale", String(clamped));
          bodyEl.removeAttribute("data-striking");
          void bodyEl.offsetWidth;
          bodyEl.setAttribute("data-striking", "true");
        }
      }

      // Synchronized Fight Red ambient stage flare
      const rimEl = rimFlashRef.current;
      if (rimEl) {
        rimEl.removeAttribute("data-striking");
        void rimEl.offsetWidth;
        rimEl.setAttribute("data-striking", "true");
      }
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        triggerStrike,
      }),
      [triggerStrike]
    );

    useEffect(() => {
      if (
        impulseSignal !== undefined &&
        impulseSignal !== lastSignalRef.current
      ) {
        lastSignalRef.current = impulseSignal;
        triggerStrike(1);
      }
    }, [impulseSignal, triggerStrike]);

    useEffect(() => {
      const mountEl = bagBodyRef.current;
      const stageEl = stageRef.current;
      if (!mountEl || !stageEl) return;

      const reducedMotionMql = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      );
      if (reducedMotionMql.matches) {
        webglActiveRef.current = false;
        mountEl.removeAttribute("data-webgl-active");
        return;
      }

      let renderer: THREE.WebGLRenderer | null = null;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
      } catch {
        webglActiveRef.current = false;
        mountEl.removeAttribute("data-webgl-active");
        return;
      }

      const gl = renderer.getContext();
      if (!gl) {
        renderer.dispose();
        webglActiveRef.current = false;
        mountEl.removeAttribute("data-webgl-active");
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(new THREE.Color(0, 0, 0), 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const canvas = renderer.domElement;
      canvas.className = "tape-bag-canvas";
      canvas.setAttribute("aria-hidden", "true");
      mountEl.appendChild(canvas);
      mountEl.setAttribute("data-webgl-active", "true");
      webglActiveRef.current = true;

      // Track every GPU resource for guaranteed disposal
      const geometries: THREE.BufferGeometry[] = [];
      const materials: THREE.Material[] = [];
      const textures: THREE.Texture[] = [];

      const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
        geometries.push(g);
        return g;
      };
      const trackMat = <T extends THREE.Material>(m: T): T => {
        materials.push(m);
        return m;
      };

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
      camera.position.set(0, 0.0, 7.65);
      camera.lookAt(0, -0.02, 0);

      // -----------------------------------------------------------------
      // PROCEDURAL STUDIO PMREM ENVIRONMENT (Makes Gunmetal Steel & Leather Gleam)
      // -----------------------------------------------------------------
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremGenerator.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0.03, 0.032, 0.038);

      const envGeos: THREE.BufferGeometry[] = [];
      const envMats: THREE.Material[] = [];

      // Overhead cool arena softbox
      const topPanelGeo = new THREE.PlaneGeometry(8, 8);
      const topPanelMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.4, 2.55, 2.8),
        side: THREE.DoubleSide,
      });
      envGeos.push(topPanelGeo);
      envMats.push(topPanelMat);
      const topPanel = new THREE.Mesh(topPanelGeo, topPanelMat);
      topPanel.position.set(0, 6, 1.5);
      topPanel.rotation.x = Math.PI / 2;
      envScene.add(topPanel);

      // Left cool studio fill strip (separates matte black leather from Obsidian stage)
      const leftPanelGeo = new THREE.PlaneGeometry(4.5, 9);
      const leftPanelMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.35, 1.45, 1.65),
        side: THREE.DoubleSide,
      });
      envGeos.push(leftPanelGeo);
      envMats.push(leftPanelMat);
      const leftPanel = new THREE.Mesh(leftPanelGeo, leftPanelMat);
      leftPanel.position.set(-6, 0.5, 2.5);
      leftPanel.lookAt(0, 0, 0);
      envScene.add(leftPanel);

      // Right Fight Red arena strip reflection for gunmetal chains & leather sheen
      const rightPanelGeo = new THREE.PlaneGeometry(4, 9);
      const rightPanelMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(3.2, 0.52, 0.36),
        side: THREE.DoubleSide,
      });
      envGeos.push(rightPanelGeo);
      envMats.push(rightPanelMat);
      const rightPanel = new THREE.Mesh(rightPanelGeo, rightPanelMat);
      rightPanel.position.set(5.5, 0.2, -1.2);
      rightPanel.lookAt(0, 0, 0);
      envScene.add(rightPanel);

      const envRenderTarget = pmremGenerator.fromScene(envScene, 0.04);
      scene.environment = envRenderTarget.texture;
      for (const eg of envGeos) eg.dispose();
      for (const em of envMats) em.dispose();
      pmremGenerator.dispose();

      // -----------------------------------------------------------------
      // UFC STUDIO LIGHTING
      // -----------------------------------------------------------------
      const ambientLight = new THREE.AmbientLight(
        new THREE.Color(0.72, 0.76, 0.82),
        0.48
      );
      scene.add(ambientLight);

      const hemiLight = new THREE.HemisphereLight(
        new THREE.Color(0.9, 0.94, 1.0),
        new THREE.Color(0.24, 0.05, 0.04),
        0.72
      );
      scene.add(hemiLight);

      // Cool overhead arena key spotlight + directional rim definition
      const overheadSpot = new THREE.SpotLight(
        new THREE.Color(0.94, 0.97, 1.0),
        42,
        22,
        Math.PI * 0.28,
        0.68,
        1.35
      );
      overheadSpot.position.set(-1.5, 4.9, 3.6);
      overheadSpot.target.position.set(0, -0.4, 0);
      scene.add(overheadSpot);
      scene.add(overheadSpot.target);

      const overheadKeyDir = new THREE.DirectionalLight(
        new THREE.Color(0.9, 0.94, 1.0),
        1.75
      );
      overheadKeyDir.position.set(-2.2, 3.6, 3.2);
      scene.add(overheadKeyDir);

      // Soft studio fill from left-front so matte leather silhouette stays sculpted
      const fillDir = new THREE.DirectionalLight(
        new THREE.Color(0.78, 0.82, 0.9),
        0.85
      );
      fillDir.position.set(-3.4, -0.3, 2.6);
      scene.add(fillDir);

      // Cool left-back rim light so the dark left contour pops crisply off Obsidian stage
      const leftBackRimDir = new THREE.DirectionalLight(
        new THREE.Color(0.76, 0.82, 0.92),
        1.25
      );
      leftBackRimDir.position.set(-2.8, 1.5, -2.2);
      scene.add(leftBackRimDir);

      // Intense Fight Red side/back rim light (flares on strike!)
      const FIGHT_RED_BASE_INTENSITY = 32;
      const FIGHT_RED_LOWER_BASE = 13;
      const fightRedColor = new THREE.Color(0.878, 0.169, 0.125);

      const redRimLight = new THREE.PointLight(
        fightRedColor,
        FIGHT_RED_BASE_INTENSITY,
        14,
        1.35
      );
      redRimLight.position.set(2.05, 0.28, -1.15);
      scene.add(redRimLight);

      const redRimKicker = new THREE.PointLight(
        fightRedColor,
        FIGHT_RED_LOWER_BASE,
        11,
        1.45
      );
      redRimKicker.position.set(1.75, -1.35, 1.05);
      scene.add(redRimKicker);

      // -----------------------------------------------------------------
      // PROCEDURAL MATERIALS
      // -----------------------------------------------------------------
      const leatherTextures = createProceduralLeatherTextures();
      if (leatherTextures) {
        textures.push(leatherTextures.bumpMap, leatherTextures.roughnessMap);
      }

      const bagLeatherMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0.085, 0.088, 0.096),
          metalness: 0.16,
          roughness: 0.8,
          envMapIntensity: 0.9,
          bumpMap: leatherTextures?.bumpMap ?? null,
          bumpScale: 0.022,
          roughnessMap: leatherTextures?.roughnessMap ?? null,
        })
      );

      const collarLeatherMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0.058, 0.06, 0.066),
          metalness: 0.2,
          roughness: 0.56,
          envMapIntensity: 0.95,
          bumpMap: leatherTextures?.bumpMap ?? null,
          bumpScale: 0.015,
        })
      );

      // Crisp Fight Red championship chest band
      const championshipBandMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: fightRedColor,
          emissive: new THREE.Color(0.28, 0.032, 0.02),
          emissiveIntensity: 0.36,
          metalness: 0.12,
          roughness: 0.44,
          envMapIntensity: 0.85,
          bumpMap: leatherTextures?.bumpMap ?? null,
          bumpScale: 0.016,
        })
      );

      const pipingAccentMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0.92, 0.9, 0.86),
          metalness: 0.08,
          roughness: 0.52,
        })
      );

      const gunmetalSteelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0.56, 0.59, 0.64),
          metalness: 0.8,
          roughness: 0.28,
          envMapIntensity: 1.35,
        })
      );

      // -----------------------------------------------------------------
      // TOP PIVOT GROUP (Hangs realistically from ceiling swivel)
      // -----------------------------------------------------------------
      const pivotGroup = new THREE.Group();
      pivotGroup.position.set(0, 2.04, 0);
      scene.add(pivotGroup);

      // Swivel hook stem + swivel barrel + master eye ring
      const stemMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.2, 16)),
        gunmetalSteelMat
      );
      stemMesh.position.y = -0.1;
      pivotGroup.add(stemMesh);

      const swivelHousing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.085, 0.072, 0.13, 18)),
        gunmetalSteelMat
      );
      swivelHousing.position.y = -0.22;
      pivotGroup.add(swivelHousing);

      const masterRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.105, 0.025, 12, 24)),
        gunmetalSteelMat
      );
      masterRing.position.y = -0.34;
      pivotGroup.add(masterRing);

      // 4 Taut Suspension Chains + Brushed Gunmetal D-Rings + Riveted Straps
      const chainLinkGeo = trackGeo(new THREE.TorusGeometry(0.046, 0.014, 8, 16));
      const dRingGeo = trackGeo(new THREE.TorusGeometry(0.072, 0.017, 10, 20));
      const strapGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.36, 0.056));
      const rivetGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.068, 10));
      rivetGeo.rotateX(Math.PI / 2);

      const upVec = new THREE.Vector3(0, 1, 0);
      const chainAngles = [
        Math.PI * 0.25,
        Math.PI * 0.75,
        Math.PI * 1.25,
        Math.PI * 1.75,
      ];
      const linksPerChain = 8;

      for (const angle of chainAngles) {
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        const startPt = new THREE.Vector3(cosA * 0.075, -0.39, sinA * 0.075);
        const endPt = new THREE.Vector3(cosA * 0.49, -1.12, sinA * 0.49);
        const dirVec = new THREE.Vector3().subVectors(endPt, startPt).normalize();
        const alignQuat = new THREE.Quaternion().setFromUnitVectors(upVec, dirVec);

        for (let i = 0; i < linksPerChain; i++) {
          const t = (i + 0.5) / linksPerChain;
          const linkMesh = new THREE.Mesh(chainLinkGeo, gunmetalSteelMat);
          linkMesh.position.lerpVectors(startPt, endPt, t);
          linkMesh.quaternion.copy(alignQuat);
          linkMesh.scale.set(0.72, 1.32, 1);
          if (i % 2 === 1) {
            linkMesh.rotateY(Math.PI / 2);
          }
          pivotGroup.add(linkMesh);
        }

        // Steel D-Ring on shoulder of heavy bag
        const dRing = new THREE.Mesh(dRingGeo, gunmetalSteelMat);
        dRing.position.set(cosA * 0.505, -1.14, sinA * 0.505);
        dRing.rotation.y = -angle + Math.PI / 2;
        pivotGroup.add(dRing);

        // Reinforced stitched leather anchor strap + twin steel rivets
        const strapGroup = new THREE.Group();
        strapGroup.position.set(cosA * 0.575, -1.32, sinA * 0.575);
        strapGroup.rotation.y = -angle + Math.PI / 2;

        const strapMesh = new THREE.Mesh(strapGeo, collarLeatherMat);
        strapGroup.add(strapMesh);

        const upperRivet = new THREE.Mesh(rivetGeo, gunmetalSteelMat);
        upperRivet.position.set(0, 0.06, 0.008);
        strapGroup.add(upperRivet);

        const lowerRivet = new THREE.Mesh(rivetGeo, gunmetalSteelMat);
        lowerRivet.position.set(0, -0.07, 0.008);
        strapGroup.add(lowerRivet);

        pivotGroup.add(strapGroup);
      }

      // -----------------------------------------------------------------
      // HEAVY LEATHER BAG BODY (Sculpted LatheGeometry with Domes & Collars)
      // -----------------------------------------------------------------
      const bagProfilePoints: THREE.Vector2[] = [
        new THREE.Vector2(0.0, -1.16),
        new THREE.Vector2(0.24, -1.175),
        new THREE.Vector2(0.44, -1.22),
        new THREE.Vector2(0.555, -1.29),
        new THREE.Vector2(0.588, -1.38), // Upper collar ridge
        new THREE.Vector2(0.582, -1.46),
        new THREE.Vector2(0.594, -1.78), // Upper chest start
        new THREE.Vector2(0.606, -2.35), // Mid torso
        new THREE.Vector2(0.618, -2.96), // Lower packed weight belly
        new THREE.Vector2(0.612, -3.52),
        new THREE.Vector2(0.596, -3.76), // Lower collar ridge
        new THREE.Vector2(0.562, -3.86),
        new THREE.Vector2(0.44, -3.95),
        new THREE.Vector2(0.23, -4.0),
        new THREE.Vector2(0.0, -4.02),
      ];
      const bagBodyGeo = trackGeo(new THREE.LatheGeometry(bagProfilePoints, 48));
      const bagBodyMesh = new THREE.Mesh(bagBodyGeo, bagLeatherMat);
      pivotGroup.add(bagBodyMesh);

      // Crisp Fight Red Championship Band wrapped around upper chest
      const bandProfilePoints: THREE.Vector2[] = [
        new THREE.Vector2(0.598, -1.76),
        new THREE.Vector2(0.606, -1.775),
        new THREE.Vector2(0.61, -2.04),
        new THREE.Vector2(0.614, -2.31),
        new THREE.Vector2(0.606, -2.325),
      ];
      const bandGeo = trackGeo(new THREE.LatheGeometry(bandProfilePoints, 48));
      const bandMesh = new THREE.Mesh(bandGeo, championshipBandMat);
      pivotGroup.add(bandMesh);

      // Stitched leather collar welts + Fight Red band framing piping
      const createRingWelt = (
        radius: number,
        tube: number,
        yPos: number,
        mat: THREE.Material
      ) => {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(radius, tube, 10, 48)),
          mat
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = yPos;
        pivotGroup.add(ring);
      };

      createRingWelt(0.588, 0.016, -1.39, collarLeatherMat);
      createRingWelt(0.604, 0.013, -1.76, collarLeatherMat);
      createRingWelt(0.61, 0.006, -1.805, pipingAccentMat);
      createRingWelt(0.615, 0.006, -2.28, pipingAccentMat);
      createRingWelt(0.612, 0.013, -2.325, collarLeatherMat);
      createRingWelt(0.594, 0.016, -3.77, collarLeatherMat);

      // Bottom floor-tether leather tab & D-ring
      const bottomRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.068, 0.017, 10, 20)),
        gunmetalSteelMat
      );
      bottomRing.position.y = -4.08;
      pivotGroup.add(bottomRing);

      // Initial subtle 3/4 studio rotation so chains & riveted tabs read crisply
      const BASE_ROT_Y = -0.24;
      pivotGroup.rotation.y = BASE_ROT_Y;

      // -----------------------------------------------------------------
      // RESIZE OBSERVER (Responsive Camera Z for Desktop & Compact Mobile)
      // -----------------------------------------------------------------
      const updateSize = () => {
        if (!renderer) return;
        const rect = mountEl.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        const aspect = w / h;
        camera.aspect = aspect;
        camera.position.z = aspect < 0.72 ? 8.4 : 7.65;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
      };

      updateSize();
      const resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(mountEl);

      // -----------------------------------------------------------------
      // INTERSECTION OBSERVER (0% GPU WHEN OFF-SCREEN) + RAF PHYSICS LOOP
      // -----------------------------------------------------------------
      let rafId = 0;
      let isVisible = false;
      let isTabVisible = !document.hidden;
      let lastFrameTime = performance.now();

      physicsRef.current.lastScrollY = window.scrollY;

      const stepPhysicsAndRender = (now: number) => {
        if (!isVisible || !isTabVisible || !renderer) {
          rafId = 0;
          return;
        }

        const rawDt = (now - lastFrameTime) * 0.001;
        lastFrameTime = now;
        const dt = Math.min(Math.max(rawDt, 0.001), 0.045);

        const p = physicsRef.current;
        p.elapsed += dt;

        // Passive scroll-velocity nudge (zero React state, zero scroll listener overhead)
        const currentScrollY = window.scrollY;
        const scrollDelta = Math.max(
          -55,
          Math.min(55, currentScrollY - p.lastScrollY)
        );
        p.lastScrollY = currentScrollY;

        if (Math.abs(scrollDelta) > 0.25) {
          p.velX += scrollDelta * 0.0018;
          p.velZ += scrollDelta * 0.00085;
        }

        // Gentle ambient breathing sway targets
        const idleZ = Math.sin(p.elapsed * 1.12) * 0.024;
        const idleX = Math.cos(p.elapsed * 0.84) * 0.014;
        const idleY = Math.sin(p.elapsed * 0.62) * 0.045;

        // Spring-damper pendulum equations
        const stiffnessZ = 22.0;
        const dampingZ = 3.1;
        const accZ = -stiffnessZ * (p.angleZ - idleZ) - dampingZ * p.velZ;
        p.velZ += accZ * dt;
        p.angleZ = Math.max(-0.4, Math.min(0.4, p.angleZ + p.velZ * dt));

        const stiffnessX = 24.0;
        const dampingX = 3.4;
        const accX = -stiffnessX * (p.angleX - idleX) - dampingX * p.velX;
        p.velX += accX * dt;
        p.angleX = Math.max(-0.34, Math.min(0.34, p.angleX + p.velX * dt));

        const stiffnessY = 11.5;
        const dampingY = 2.2;
        const accY = -stiffnessY * (p.twistY - idleY) - dampingY * p.velY;
        p.velY += accY * dt;
        p.twistY = Math.max(-0.85, Math.min(0.85, p.twistY + p.velY * dt));

        // Exponential decay on Fight Red strike rim-light flare
        p.rimFlash *= Math.exp(-5.4 * dt);
        if (p.rimFlash < 0.002) p.rimFlash = 0;

        pivotGroup.rotation.z = p.angleZ;
        pivotGroup.rotation.x = p.angleX;
        pivotGroup.rotation.y = BASE_ROT_Y + p.twistY;

        redRimLight.intensity = FIGHT_RED_BASE_INTENSITY + p.rimFlash * 36;
        redRimKicker.intensity = FIGHT_RED_LOWER_BASE + p.rimFlash * 18;
        championshipBandMat.emissiveIntensity = 0.36 + p.rimFlash * 0.42;

        renderer.render(scene, camera);
        rafId = window.requestAnimationFrame(stepPhysicsAndRender);
      };

      const startLoop = () => {
        if (rafId !== 0 || !isVisible || !isTabVisible) return;
        lastFrameTime = performance.now();
        physicsRef.current.lastScrollY = window.scrollY;
        rafId = window.requestAnimationFrame(stepPhysicsAndRender);
      };

      const stopLoop = () => {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isVisible = Boolean(entry?.isIntersecting);
          if (isVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        {
          threshold: 0.01,
          rootMargin: "10% 0%",
        }
      );
      intersectionObserver.observe(stageEl);

      const handleVisibilityChange = () => {
        isTabVisible = !document.hidden;
        if (isTabVisible && isVisible) {
          startLoop();
        } else {
          stopLoop();
        }
      };
      document.addEventListener("visibilitychange", handleVisibilityChange);

      const handleReducedMotionChange = (e: MediaQueryListEvent) => {
        if (e.matches) {
          stopLoop();
          webglActiveRef.current = false;
          mountEl.removeAttribute("data-webgl-active");
          canvas.style.display = "none";
        } else {
          canvas.style.display = "block";
          webglActiveRef.current = true;
          mountEl.setAttribute("data-webgl-active", "true");
          updateSize();
          startLoop();
        }
      };
      reducedMotionMql.addEventListener("change", handleReducedMotionChange);

      return () => {
        stopLoop();
        intersectionObserver.disconnect();
        resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        reducedMotionMql.removeEventListener("change", handleReducedMotionChange);

        webglActiveRef.current = false;
        mountEl.removeAttribute("data-webgl-active");

        for (const geo of geometries) {
          geo.dispose();
        }
        for (const mat of materials) {
          mat.dispose();
        }
        for (const tex of textures) {
          tex.dispose();
        }
        scene.environment = null;
        envRenderTarget.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === mountEl) {
            mountEl.removeChild(renderer.domElement);
          }
        }
      };
    }, []);

    // Non-blocking pointer tracking: lets RealityWipeStage claim horizontal drags
    // while crisp taps/clicks (sub-threshold movement) punch the 3D heavy bag!
    const handleBagPointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        pointerDownPosRef.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
        };
      },
      []
    );

    const handleBagPointerUp = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const start = pointerDownPosRef.current;
        pointerDownPosRef.current = null;
        if (!start || start.id !== e.pointerId) return;
        const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (dist < 6) {
          unlockAudio();
          playSound("bag-punch");
          triggerStrike(1.15);
        }
      },
      [triggerStrike]
    );

    const handleBagPointerCancel = useCallback(() => {
      pointerDownPosRef.current = null;
    }, []);

    return (
      <div
        ref={stageRef}
        data-heavy-bag-stage="true"
        aria-hidden="true"
        onPointerDown={handleBagPointerDown}
        onPointerUp={handleBagPointerUp}
        onPointerCancel={handleBagPointerCancel}
        className={`tape-bag-stage pointer-events-auto relative flex cursor-pointer items-center justify-center select-none ${className ?? ""}`}
      >
        {/* Restrained Fight Red Rim Ambient Glow */}
        <div ref={rimFlashRef} className="tape-bag-rim-ambient" />

        {/* Procedural Three.js WebGL Heavy Bag Mount (Graceful SVG Fallback for Reduced Motion / No WebGL) */}
        <div
          ref={bagBodyRef}
          data-heavy-bag-mount="true"
          className="tape-bag-pendulum relative z-[var(--z-base)] flex h-full w-full items-center justify-center"
        >
          <svg
            viewBox="0 0 180 280"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="tape-bag-fallback-svg h-full w-full"
          >
            <defs>
              <linearGradient
                id="guts-bag-body"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop
                  offset="0%"
                  stopColor="var(--color-obsidian-deep)"
                  stopOpacity="0.98"
                />
                <stop
                  offset="55%"
                  stopColor="var(--color-ink)"
                  stopOpacity="0.96"
                />
                <stop
                  offset="88%"
                  stopColor="var(--color-red-dark)"
                  stopOpacity="0.52"
                />
                <stop
                  offset="100%"
                  stopColor="var(--color-red)"
                  stopOpacity="0.92"
                />
              </linearGradient>
              <linearGradient
                id="guts-bag-sheen"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop
                  offset="0%"
                  stopColor="var(--color-red)"
                  stopOpacity="0.7"
                />
                <stop
                  offset="50%"
                  stopColor="var(--color-red)"
                  stopOpacity="0.18"
                />
                <stop
                  offset="100%"
                  stopColor="var(--color-red)"
                  stopOpacity="0.65"
                />
              </linearGradient>
            </defs>

            {/* Ceiling swivel & chains */}
            <g
              stroke="var(--color-border-dark-strong)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            >
              <line x1="90" y1="0" x2="90" y2="28" />
              <circle cx="90" cy="34" r="6" />
              <line x1="86" y1="39" x2="60" y2="74" />
              <line x1="94" y1="39" x2="120" y2="74" />
              <line x1="90" y1="40" x2="90" y2="74" />
            </g>

            {/* Heavy bag leather cylinder */}
            <rect
              x="46"
              y="74"
              width="88"
              height="182"
              fill="url(#guts-bag-body)"
              stroke="var(--color-border-dark-strong)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />

            {/* Fight Red right-side arena rim light stroke */}
            <line
              x1="133"
              y1="75"
              x2="133"
              y2="255"
              stroke="url(#guts-bag-sheen)"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />

            {/* Reinforced leather collar & strike-zone bands */}
            <g
              stroke="var(--color-border-dark-strong)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            >
              <line x1="46" y1="96" x2="134" y2="96" />
              <line x1="46" y1="234" x2="134" y2="234" />
              {/* Center target band */}
              <rect
                x="46"
                y="138"
                width="88"
                height="44"
                fill="var(--color-tape-stamp-bg)"
                stroke="var(--color-red)"
              />
            </g>

            {/* Minimal crosshair strike marker */}
            <g
              stroke="var(--color-red)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            >
              <line x1="78" y1="160" x2="102" y2="160" />
              <line x1="90" y1="148" x2="90" y2="172" />
            </g>

            {/* Bottom D-ring tether */}
            <line
              x1="90"
              y1="256"
              x2="90"
              y2="274"
              stroke="var(--color-border-dark-strong)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>
    );
  }
);
