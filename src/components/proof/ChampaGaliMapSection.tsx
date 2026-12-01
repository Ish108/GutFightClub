"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  ArrowUpRight,
  Crosshair,
  MapPin,
  Minus,
  Phone,
  Plus,
  RotateCcw,
} from "lucide-react";
import { CHAMPA_GALI_LOCATION, MAP_SECTION_COPY } from "@/data/proofAndReviews";

type MapPhase = "overview" | "flying" | "locked";

const ESRI_DARK_CANVAS_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    "esri-dark-base": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors",
    },
    "esri-dark-labels": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    {
      id: "esri-dark-base-layer",
      type: "raster",
      source: "esri-dark-base",
      minzoom: 0,
      maxzoom: 20,
      paint: {
        "raster-contrast": 0.14,
        "raster-brightness-min": 0.04,
      },
    },
    {
      id: "esri-dark-labels-layer",
      type: "raster",
      source: "esri-dark-labels",
      minzoom: 0,
      maxzoom: 20,
      paint: {
        "raster-opacity": 0.92,
      },
    },
  ],
};

const DELHI_OVERVIEW_CENTER: readonly [number, number] = [77.209, 28.6139];
const DELHI_OVERVIEW_ZOOM = 10.2;
const LOCKED_ZOOM = 15.8;
const LOCKED_PITCH = 48;
const LOCKED_BEARING = -12;
const MIN_MAP_ZOOM = 9.2;
const MAX_MAP_ZOOM = 18.6;
const ZOOM_STEP = 0.85;
const OVERVIEW_STATUS_TITLE = "NEW DELHI // ZOOMING TO CHAMPA GALI";

const WALKING_ROUTE_COORDS: readonly [number, number][] = [
  [77.2015, 28.5206], // Saket Metro Station
  [77.1994, 28.5197], // Westend Marg
  [77.1981, 28.5189], // Champa Gali Lane
  [77.1972, 28.5186], // Guts Fight Club
];

const CUBIC_EASE_IN_OUT = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const QUARTIC_EASE_OUT = (t: number): number => 1 - Math.pow(1 - t, 4);

function readTokenDuration(tokenName: string, fallbackValue: number): number {
  if (typeof window === "undefined") return fallbackValue;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallbackValue;
  const endsWithSecOnly = raw.endsWith("s") && raw.charCodeAt(raw.length - 2) !== 109;
  return endsWithSecOnly ? parsed * 1000 : parsed;
}

function readTokenNumber(tokenName: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readTokenColor(tokenName: string): string {
  if (typeof window === "undefined") return "";
  return getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
}

function hasWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

function formatLiveTelemetry(
  lat: number,
  lng: number,
  zoom: number,
  pitch: number
): string {
  return `${lat.toFixed(4)}° N · ${lng.toFixed(4)}° E · Z ${zoom.toFixed(1)} · P ${Math.round(pitch)}°`;
}

function buildClubMarkerElement(): HTMLDivElement {
  const root = document.createElement("div");
  root.className = "map-club-marker";
  root.setAttribute("data-visible", "false");
  root.setAttribute("role", "img");
  root.setAttribute("aria-label", MAP_SECTION_COPY.markerCallout);

  const pulse = document.createElement("span");
  pulse.className = "map-club-marker-pulse";

  const core = document.createElement("span");
  core.className = "map-club-marker-core";

  const callout = document.createElement("span");
  callout.className = "map-club-marker-callout";
  callout.textContent = MAP_SECTION_COPY.markerCallout;

  root.appendChild(pulse);
  root.appendChild(core);
  root.appendChild(callout);
  return root;
}

function buildLandmarkMarkerElement(name: string, code: string): HTMLDivElement {
  const root = document.createElement("div");
  root.className = "map-landmark-marker";
  root.setAttribute("data-visible", "false");

  const tick = document.createElement("span");
  tick.className = "map-landmark-tick";

  const labelWrap = document.createElement("span");
  labelWrap.className = "map-landmark-label";

  const title = document.createElement("span");
  title.className = "map-landmark-name";
  title.textContent = name;

  const meta = document.createElement("span");
  meta.className = "map-landmark-code";
  meta.textContent = code;

  labelWrap.appendChild(title);
  labelWrap.appendChild(meta);
  root.appendChild(tick);
  root.appendChild(labelWrap);
  return root;
}

export function ChampaGaliMapSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<MapLibreMap | null>(null);
  const telemetryReadoutRef = useRef<HTMLSpanElement | null>(null);
  const markerElsRef = useRef<HTMLDivElement[]>([]);
  const markersRef = useRef<MapLibreMarker[]>([]);

  const styleLoadedRef = useRef<boolean>(false);
  const phaseRef = useRef<MapPhase>("overview");
  const isInViewRef = useRef<boolean>(false);
  const hasAutoDivedRef = useRef<boolean>(false);
  const pendingAutoDiveRef = useRef<boolean>(false);
  const userInteractedRef = useRef<boolean>(false);
  const orbitRafRef = useRef<number | null>(null);
  const orbitLastTimeRef = useRef<number>(0);

  const autoDiveTimerRef = useRef<number | null>(null);
  const replayTimerRef = useRef<number | null>(null);
  const diveFallbackTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<MapPhase>("overview");
  const [is3D, setIs3D] = useState<boolean>(true);
  const [fallbackMode, setFallbackMode] = useState<boolean>(false);

  const fallbackModeRef = useRef<boolean>(false);
  fallbackModeRef.current = fallbackMode;
  const is3DRef = useRef<boolean>(true);
  is3DRef.current = is3D;

  const updateTelemetryText = useCallback(
    (lat: number, lng: number, zoom: number, pitch: number) => {
      if (!telemetryReadoutRef.current) return;
      telemetryReadoutRef.current.textContent = formatLiveTelemetry(
        lat,
        lng,
        zoom,
        pitch
      );
    },
    []
  );

  const syncPhase = useCallback((nextPhase: MapPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  }, []);

  const setMarkersVisibility = useCallback((visible: boolean) => {
    const value = visible ? "true" : "false";
    markerElsRef.current.forEach((el) => {
      el.setAttribute("data-visible", value);
    });
  }, []);

  const stopAmbientOrbit = useCallback(() => {
    if (orbitRafRef.current !== null) {
      window.cancelAnimationFrame(orbitRafRef.current);
      orbitRafRef.current = null;
    }
    orbitLastTimeRef.current = 0;
  }, []);

  const startAmbientOrbit = useCallback(() => {
    stopAmbientOrbit();
    if (typeof window === "undefined") return;
    if (fallbackModeRef.current || userInteractedRef.current) return;
    if (phaseRef.current !== "locked" || !isInViewRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const map = mapInstanceRef.current;
    if (!map) return;

    const degPerSec = readTokenNumber("--map-orbit-deg-per-sec", 2.4);

    const tick = (now: number) => {
      if (
        phaseRef.current !== "locked" ||
        !isInViewRef.current ||
        userInteractedRef.current ||
        !mapInstanceRef.current
      ) {
        stopAmbientOrbit();
        return;
      }

      if (orbitLastTimeRef.current === 0) {
        orbitLastTimeRef.current = now;
      }
      const deltaSec = Math.min((now - orbitLastTimeRef.current) / 1000, 0.08);
      orbitLastTimeRef.current = now;

      if (deltaSec > 0) {
        const nextBearing =
          mapInstanceRef.current.getBearing() + degPerSec * deltaSec;
        mapInstanceRef.current.setBearing(nextBearing);
      }

      orbitRafRef.current = window.requestAnimationFrame(tick);
    };

    orbitRafRef.current = window.requestAnimationFrame(tick);
  }, [stopAmbientOrbit]);

  const clearPendingTimers = useCallback(() => {
    if (autoDiveTimerRef.current !== null) {
      window.clearTimeout(autoDiveTimerRef.current);
      autoDiveTimerRef.current = null;
    }
    if (replayTimerRef.current !== null) {
      window.clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    if (diveFallbackTimerRef.current !== null) {
      window.clearTimeout(diveFallbackTimerRef.current);
      diveFallbackTimerRef.current = null;
    }
  }, []);

  const executeDiveToClub = useCallback(() => {
    clearPendingTimers();
    stopAmbientOrbit();
    hasAutoDivedRef.current = true;
    pendingAutoDiveRef.current = false;
    userInteractedRef.current = false;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const smoothFlyDuration = prefersReduced
      ? 0
      : readTokenDuration("--dur-map-smooth-fly", 3200);
    const targetPitch = is3DRef.current ? LOCKED_PITCH : 0;

    const map = mapInstanceRef.current;

    if (fallbackModeRef.current || !map) {
      if (prefersReduced) {
        syncPhase("locked");
        updateTelemetryText(
          CHAMPA_GALI_LOCATION.clubCenter[1],
          CHAMPA_GALI_LOCATION.clubCenter[0],
          LOCKED_ZOOM,
          targetPitch
        );
        return;
      }
      syncPhase("flying");
      diveFallbackTimerRef.current = window.setTimeout(() => {
        syncPhase("locked");
        updateTelemetryText(
          CHAMPA_GALI_LOCATION.clubCenter[1],
          CHAMPA_GALI_LOCATION.clubCenter[0],
          LOCKED_ZOOM,
          targetPitch
        );
      }, readTokenDuration("--dur-reveal", 720));
      return;
    }

    if (prefersReduced) {
      map.stop();
      map.jumpTo({
        center: [...CHAMPA_GALI_LOCATION.clubCenter],
        zoom: LOCKED_ZOOM,
        pitch: targetPitch,
        bearing: LOCKED_BEARING,
      });
      setMarkersVisibility(true);
      syncPhase("locked");
      updateTelemetryText(
        CHAMPA_GALI_LOCATION.clubCenter[1],
        CHAMPA_GALI_LOCATION.clubCenter[0],
        LOCKED_ZOOM,
        targetPitch
      );
      return;
    }

    map.stop();
    syncPhase("flying");
    setMarkersVisibility(false);

    const finalizeLock = () => {
      if (phaseRef.current !== "flying") return;
      if (diveFallbackTimerRef.current !== null) {
        window.clearTimeout(diveFallbackTimerRef.current);
        diveFallbackTimerRef.current = null;
      }
      setMarkersVisibility(true);
      syncPhase("locked");
      startAmbientOrbit();
    };

    map.once("moveend", finalizeLock);
    map.easeTo({
      center: [...CHAMPA_GALI_LOCATION.clubCenter],
      zoom: LOCKED_ZOOM,
      pitch: targetPitch,
      bearing: LOCKED_BEARING,
      duration: smoothFlyDuration,
      easing: CUBIC_EASE_IN_OUT,
      essential: true,
    });

    diveFallbackTimerRef.current = window.setTimeout(() => {
      finalizeLock();
    }, smoothFlyDuration + readTokenDuration("--dur-base", 260));
  }, [
    clearPendingTimers,
    setMarkersVisibility,
    startAmbientOrbit,
    stopAmbientOrbit,
    syncPhase,
    updateTelemetryText,
  ]);

  const scheduleAutoDive = useCallback(() => {
    if (autoDiveTimerRef.current !== null) return;
    hasAutoDivedRef.current = true;
    autoDiveTimerRef.current = window.setTimeout(() => {
      autoDiveTimerRef.current = null;
      if (phaseRef.current === "overview" && isInViewRef.current) {
        executeDiveToClub();
      }
    }, readTokenDuration("--dur-return-guard", 220));
  }, [executeDiveToClub]);

  const handleLocateClick = useCallback(() => {
    if (phaseRef.current === "flying") return;
    executeDiveToClub();
  }, [executeDiveToClub]);

  const handleReplayFlyIn = useCallback(() => {
    clearPendingTimers();
    stopAmbientOrbit();
    userInteractedRef.current = false;
    setIs3D(true);
    is3DRef.current = true;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const map = mapInstanceRef.current;

    if (fallbackModeRef.current || !map) {
      setMarkersVisibility(false);
      syncPhase("overview");
      updateTelemetryText(
        DELHI_OVERVIEW_CENTER[1],
        DELHI_OVERVIEW_CENTER[0],
        DELHI_OVERVIEW_ZOOM,
        0
      );
      if (prefersReduced) {
        syncPhase("locked");
        return;
      }
      replayTimerRef.current = window.setTimeout(() => {
        executeDiveToClub();
      }, readTokenDuration("--dur-slow", 480));
      return;
    }

    map.stop();
    setMarkersVisibility(false);
    syncPhase("overview");

    if (prefersReduced) {
      map.jumpTo({
        center: [...DELHI_OVERVIEW_CENTER],
        zoom: DELHI_OVERVIEW_ZOOM,
        pitch: 0,
        bearing: 0,
      });
      replayTimerRef.current = window.setTimeout(() => {
        executeDiveToClub();
      }, readTokenDuration("--dur-instant", 80));
      return;
    }

    // Smoothly ease out to New Delhi, hold briefly so Delhi is unmistakable, then glide into Champa Gali
    const pullOutDuration = Math.round(
      readTokenDuration("--dur-reveal", 720) * 1.25
    );
    const delhiHoldDuration = readTokenDuration("--dur-return-guard", 220);

    map.easeTo({
      center: [...DELHI_OVERVIEW_CENTER],
      zoom: DELHI_OVERVIEW_ZOOM,
      pitch: 0,
      bearing: 0,
      duration: pullOutDuration,
      easing: CUBIC_EASE_IN_OUT,
      essential: true,
    });

    replayTimerRef.current = window.setTimeout(() => {
      replayTimerRef.current = null;
      executeDiveToClub();
    }, pullOutDuration + delhiHoldDuration);
  }, [
    clearPendingTimers,
    executeDiveToClub,
    setMarkersVisibility,
    stopAmbientOrbit,
    syncPhase,
    updateTelemetryText,
  ]);

  const handleZoomAdjust = useCallback(
    (direction: 1 | -1) => {
      const map = mapInstanceRef.current;
      if (!map || fallbackModeRef.current) return;
      userInteractedRef.current = true;
      stopAmbientOrbit();

      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const nextZoom = Math.max(
        MIN_MAP_ZOOM,
        Math.min(MAX_MAP_ZOOM, map.getZoom() + direction * ZOOM_STEP)
      );

      if (prefersReduced) {
        map.jumpTo({ zoom: nextZoom });
      } else {
        map.easeTo({
          zoom: nextZoom,
          duration: readTokenDuration("--dur-slow", 480),
          easing: QUARTIC_EASE_OUT,
          essential: true,
        });
      }
    },
    [stopAmbientOrbit]
  );

  const handleTogglePitch = useCallback(() => {
    const nextIs3D = !is3DRef.current;
    is3DRef.current = nextIs3D;
    setIs3D(nextIs3D);

    const map = mapInstanceRef.current;
    if (!map || fallbackModeRef.current) return;
    userInteractedRef.current = true;
    stopAmbientOrbit();

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const nextPitch = nextIs3D ? LOCKED_PITCH : 0;

    if (prefersReduced) {
      map.jumpTo({ pitch: nextPitch });
    } else {
      map.easeTo({
        pitch: nextPitch,
        duration: readTokenDuration("--dur-slow", 480),
        easing: QUARTIC_EASE_OUT,
        essential: true,
      });
    }
  }, [stopAmbientOrbit]);

  const handleRecenterClub = useCallback(() => {
    if (phaseRef.current === "overview") {
      executeDiveToClub();
      return;
    }

    const map = mapInstanceRef.current;
    if (!map || fallbackModeRef.current) {
      handleReplayFlyIn();
      return;
    }

    stopAmbientOrbit();
    userInteractedRef.current = false;
    const targetPitch = is3DRef.current ? LOCKED_PITCH : 0;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      map.stop();
      map.jumpTo({
        center: [...CHAMPA_GALI_LOCATION.clubCenter],
        zoom: LOCKED_ZOOM,
        pitch: targetPitch,
        bearing: LOCKED_BEARING,
      });
      setMarkersVisibility(true);
      syncPhase("locked");
      return;
    }

    map.stop();
    map.once("moveend", () => {
      if (phaseRef.current === "locked") {
        startAmbientOrbit();
      }
    });
    map.easeTo({
      center: [...CHAMPA_GALI_LOCATION.clubCenter],
      zoom: LOCKED_ZOOM,
      pitch: targetPitch,
      bearing: LOCKED_BEARING,
      duration: readTokenDuration("--dur-reveal", 720),
      easing: CUBIC_EASE_IN_OUT,
      essential: true,
    });
  }, [
    executeDiveToClub,
    handleReplayFlyIn,
    setMarkersVisibility,
    startAmbientOrbit,
    stopAmbientOrbit,
    syncPhase,
  ]);

  // Reset cleanly on Transition 6 Dimensional Rift infinite loop
  useEffect(() => {
    const handleDimensionalReset = () => {
      clearPendingTimers();
      stopAmbientOrbit();
      hasAutoDivedRef.current = false;
      pendingAutoDiveRef.current = false;
      userInteractedRef.current = false;
      setIs3D(true);
      is3DRef.current = true;
      setMarkersVisibility(false);
      syncPhase("overview");
      updateTelemetryText(
        DELHI_OVERVIEW_CENTER[1],
        DELHI_OVERVIEW_CENTER[0],
        DELHI_OVERVIEW_ZOOM,
        0
      );

      const map = mapInstanceRef.current;
      if (map && !fallbackModeRef.current) {
        map.stop();
        map.jumpTo({
          center: [...DELHI_OVERVIEW_CENTER],
          zoom: DELHI_OVERVIEW_ZOOM,
          pitch: 0,
          bearing: 0,
        });
      }
    };

    window.addEventListener("guts:dimensional-loop-reset", handleDimensionalReset);
    return () => {
      window.removeEventListener(
        "guts:dimensional-loop-reset",
        handleDimensionalReset
      );
    };
  }, [
    clearPendingTimers,
    setMarkersVisibility,
    stopAmbientOrbit,
    syncPhase,
    updateTelemetryText,
  ]);

  // Viewport IntersectionObserver: auto-dive smoothly at 35% visibility + pause orbit off-screen
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting;
        isInViewRef.current = visible;

        if (!visible) {
          stopAmbientOrbit();
          return;
        }

        if (phaseRef.current === "locked" && !userInteractedRef.current) {
          startAmbientOrbit();
        }

        const prefersReduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

        if (
          entry.intersectionRatio >= 0.35 &&
          !hasAutoDivedRef.current &&
          phaseRef.current === "overview" &&
          !prefersReduced
        ) {
          if (styleLoadedRef.current || fallbackModeRef.current) {
            scheduleAutoDive();
          } else {
            pendingAutoDiveRef.current = true;
          }
        }
      },
      { threshold: [0, 0.15, 0.35, 0.65] }
    );

    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, [scheduleAutoDive, startAmbientOrbit, stopAmbientOrbit]);

  // MapLibre initialization (only when WebGL is supported — never overlaps static SVG fallback)
  useEffect(() => {
    const containerEl = mapContainerRef.current;
    if (!containerEl) return;

    updateTelemetryText(
      DELHI_OVERVIEW_CENTER[1],
      DELHI_OVERVIEW_CENTER[0],
      DELHI_OVERVIEW_ZOOM,
      0
    );

    if (!hasWebGLSupport()) {
      setFallbackMode(true);
      return;
    }

    let isCancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    const pauseOrbitOnUserControl = () => {
      if (phaseRef.current === "locked") {
        userInteractedRef.current = true;
        stopAmbientOrbit();
      }
    };

    const initMap = async () => {
      try {
        const maplibregl = await import("maplibre-gl");
        if (isCancelled || !mapContainerRef.current) return;

        // Next.js webpack breaks MapLibre v6's relative ESM worker URL; serve the bundled worker from /public
        maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

        const map = new maplibregl.Map({
          container: mapContainerRef.current,
          style: ESRI_DARK_CANVAS_STYLE,
          center: [...DELHI_OVERVIEW_CENTER],
          zoom: DELHI_OVERVIEW_ZOOM,
          pitch: 0,
          bearing: 0,
          fadeDuration: 0,
          maxTileCacheSize: 160,
          canvasContextAttributes: { antialias: true },
          renderWorldCopies: false,
          scrollZoom: false,
          attributionControl: false,
        });

        mapInstanceRef.current = map;

        map.addControl(
          new maplibregl.AttributionControl({ compact: true }),
          "bottom-right"
        );

        // Zero-re-render live coordinate / zoom / pitch telemetry update on move
        map.on("move", () => {
          const center = map.getCenter();
          updateTelemetryText(
            center.lat,
            center.lng,
            map.getZoom(),
            map.getPitch()
          );
        });

        map.on("mousedown", pauseOrbitOnUserControl);
        map.on("touchstart", pauseOrbitOnUserControl);
        map.on("dragstart", pauseOrbitOnUserControl);

        const setupLayersAndMarkers = () => {
          if (isCancelled || styleLoadedRef.current) return;
          styleLoadedRef.current = true;

          // Fight Red Walking Route GeoJSON Layer: Saket Metro -> Westend Marg -> Champa Gali -> Guts Fight Club
          try {
            if (!map.getSource("guts-walking-route")) {
              map.addSource("guts-walking-route", {
                type: "geojson",
                data: {
                  type: "FeatureCollection",
                  features: [
                    {
                      type: "Feature",
                      properties: { role: "route" },
                      geometry: {
                        type: "LineString",
                        coordinates: WALKING_ROUTE_COORDS.map((c) => [c[0], c[1]]),
                      },
                    },
                    {
                      type: "Feature",
                      properties: { role: "origin" },
                      geometry: {
                        type: "Point",
                        coordinates: [
                          WALKING_ROUTE_COORDS[0][0],
                          WALKING_ROUTE_COORDS[0][1],
                        ],
                      },
                    },
                  ],
                },
              });

              const routeColor = readTokenColor("--color-map-route");
              const routeGlowColor = readTokenColor("--color-map-route-glow");
              const routeNodeColor = readTokenColor("--color-map-route-node");
              const routeWidth = readTokenNumber("--map-route-width", 3);
              const routeGlowWidth = readTokenNumber("--map-route-glow-width", 9);

              map.addLayer({
                id: "guts-route-glow",
                type: "line",
                source: "guts-walking-route",
                filter: ["==", ["get", "role"], "route"],
                layout: {
                  "line-join": "round",
                  "line-cap": "round",
                },
                paint: {
                  "line-color": routeGlowColor,
                  "line-width": routeGlowWidth,
                  "line-blur": 4,
                  "line-opacity": 0.9,
                },
              });

              map.addLayer({
                id: "guts-route-line",
                type: "line",
                source: "guts-walking-route",
                filter: ["==", ["get", "role"], "route"],
                layout: {
                  "line-join": "round",
                  "line-cap": "round",
                },
                paint: {
                  "line-color": routeColor,
                  "line-width": routeWidth,
                  "line-dasharray": [2.2, 1.4],
                  "line-opacity": 1,
                },
              });

              map.addLayer({
                id: "guts-route-origin",
                type: "circle",
                source: "guts-walking-route",
                filter: ["==", ["get", "role"], "origin"],
                paint: {
                  "circle-radius": 5,
                  "circle-color": routeNodeColor,
                  "circle-stroke-color": routeColor,
                  "circle-stroke-width": 2,
                },
              });
            }
          } catch {
            // Continue cleanly if GeoJSON layers cannot be appended
          }

          // Primary Pulsing Fight Red Guts Fight Club Marker
          const clubEl = buildClubMarkerElement();
          const clubMarker = new maplibregl.Marker({
            element: clubEl,
            anchor: "center",
          })
            .setLngLat([...CHAMPA_GALI_LOCATION.clubCenter])
            .addTo(map);

          const createdEls: HTMLDivElement[] = [clubEl];
          const createdMarkers: MapLibreMarker[] = [clubMarker];

          // Single Clean Landmark Pin: Saket Metro Station (zero label overlap with Champa Gali destination pin)
          const saketMetro =
            CHAMPA_GALI_LOCATION.landmarks.find((l) => l.id === "saket-metro") ??
            CHAMPA_GALI_LOCATION.landmarks[0];

          if (saketMetro) {
            const landmarkEl = buildLandmarkMarkerElement(
              saketMetro.name,
              saketMetro.code
            );
            const landmarkMarker = new maplibregl.Marker({
              element: landmarkEl,
              anchor: "left",
            })
              .setLngLat([...saketMetro.coords])
              .addTo(map);
            createdEls.push(landmarkEl);
            createdMarkers.push(landmarkMarker);
          }

          markerElsRef.current = createdEls;
          markersRef.current = createdMarkers;

          if (phaseRef.current === "locked") {
            setMarkersVisibility(true);
            startAmbientOrbit();
          } else if (
            pendingAutoDiveRef.current &&
            isInViewRef.current &&
            !hasAutoDivedRef.current &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ) {
            scheduleAutoDive();
          }
        };

        map.on("style.load", setupLayersAndMarkers);
        map.on("load", setupLayersAndMarkers);

        map.on("click", () => {
          if (phaseRef.current === "overview") {
            executeDiveToClub();
          } else if (phaseRef.current === "locked") {
            pauseOrbitOnUserControl();
          }
        });

        if (typeof ResizeObserver !== "undefined" && mapContainerRef.current) {
          resizeObserver = new ResizeObserver(() => {
            if (!isCancelled && mapInstanceRef.current) {
              mapInstanceRef.current.resize();
            }
          });
          resizeObserver.observe(mapContainerRef.current);
        }
      } catch {
        if (!isCancelled) {
          setFallbackMode(true);
        }
      }
    };

    void initMap();

    return () => {
      isCancelled = true;
      clearPendingTimers();
      stopAmbientOrbit();
      resizeObserver?.disconnect();
      resizeObserver = null;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      markerElsRef.current = [];
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      styleLoadedRef.current = false;
    };
  }, [
    clearPendingTimers,
    executeDiveToClub,
    scheduleAutoDive,
    setMarkersVisibility,
    startAmbientOrbit,
    stopAmbientOrbit,
    updateTelemetryText,
  ]);

  const isOverview = phase === "overview";
  const isFlying = phase === "flying";
  const isLocked = phase === "locked";

  const statusHeadline = isLocked
    ? MAP_SECTION_COPY.lockedHudTitle
    : isFlying
      ? MAP_SECTION_COPY.flyingHudTitle
      : OVERVIEW_STATUS_TITLE;

  return (
    <section
      ref={sectionRef}
      id="location-map"
      aria-labelledby="champa-gali-map-heading"
      className="map-section"
    >
      <div className="map-section-inner">
        <header className="map-section-header">
          <div className="map-header-copy">
            <p className="eyebrow">{MAP_SECTION_COPY.eyebrow}</p>
            <h2 id="champa-gali-map-heading" className="map-heading">
              {MAP_SECTION_COPY.heading}
            </h2>
            <p className="map-subcopy">{MAP_SECTION_COPY.subcopy}</p>
          </div>

          <div className="map-header-telemetry" aria-live="polite">
            <span
              className="map-telemetry-dot"
              data-locked={isLocked ? "true" : "false"}
              aria-hidden="true"
            />
            <span
              ref={telemetryReadoutRef}
              className="map-telemetry-coords hud-tabular"
            >
              {formatLiveTelemetry(
                DELHI_OVERVIEW_CENTER[1],
                DELHI_OVERVIEW_CENTER[0],
                DELHI_OVERVIEW_ZOOM,
                0
              )}
            </span>
          </div>
        </header>

        <div
          className="map-viewport-frame map-stage-frame"
          data-phase={phase}
          data-fallback={fallbackMode ? "true" : "false"}
        >
          {/* 4 Tactical Fight Red Corner Targeting Brackets */}
          <span className="map-bracket map-bracket-tl" aria-hidden="true" />
          <span className="map-bracket map-bracket-tr" aria-hidden="true" />
          <span className="map-bracket map-bracket-bl" aria-hidden="true" />
          <span className="map-bracket map-bracket-br" aria-hidden="true" />

          {/* Live MapLibre OpenFreeMap Dark Vector Map OR WebGL-Unavailable Static SVG Fallback (Mutually Exclusive) */}
          {!fallbackMode ? (
            <div
              ref={mapContainerRef}
              className="map-canvas-host"
              role="application"
              aria-label="Interactive dark map of New Delhi smoothly zooming to Guts Fight Club in Champa Gali"
            />
          ) : (
            <div
              className="map-fallback-stage"
              data-phase={phase}
              onClick={() => {
                if (isOverview) handleLocateClick();
              }}
              role="region"
              aria-label="Tactical map of South Delhi and Champa Gali showing Guts Fight Club"
            >
              <div className="map-fallback-plane" data-phase={phase}>
                <svg
                  viewBox="0 0 1200 640"
                  preserveAspectRatio="xMidYMid slice"
                  className="map-fallback-svg"
                  aria-hidden="true"
                >
                  <g className="map-svg-grid">
                    <line x1="0" y1="128" x2="1200" y2="128" />
                    <line x1="0" y1="256" x2="1200" y2="256" />
                    <line x1="0" y1="384" x2="1200" y2="384" />
                    <line x1="0" y1="512" x2="1200" y2="512" />
                    <line x1="200" y1="0" x2="200" y2="640" />
                    <line x1="400" y1="0" x2="400" y2="640" />
                    <line x1="600" y1="0" x2="600" y2="640" />
                    <line x1="800" y1="0" x2="800" y2="640" />
                    <line x1="1000" y1="0" x2="1000" y2="640" />
                  </g>

                  <g className="map-svg-arterials">
                    <path d="M 40 165 L 490 218 L 910 248 L 1180 278" />
                    <path d="M 540 40 L 585 224 L 610 412 L 642 620" />
                    <path d="M 290 540 L 602 365 L 945 318" />
                  </g>

                  <g className="map-svg-blocks">
                    <rect x="488" y="266" width="84" height="58" />
                    <rect x="628" y="256" width="96" height="62" />
                    <rect x="506" y="346" width="76" height="68" />
                    <rect x="634" y="340" width="92" height="70" />
                    <rect x="748" y="272" width="110" height="52" />
                  </g>

                  <path
                    d="M 1180 148 L 830 226 L 610 230 L 310 185"
                    className="map-svg-metro"
                  />

                  <path
                    d="M 768 232 L 690 276 L 635 304 L 600 320"
                    className="map-svg-route-glow"
                  />
                  <path
                    d="M 768 232 L 690 276 L 635 304 L 600 320"
                    className="map-svg-route-line"
                  />

                  <g className="map-svg-crosshair">
                    <line x1="600" y1="240" x2="600" y2="400" />
                    <line x1="520" y1="320" x2="680" y2="320" />
                    <circle cx="600" cy="320" r="68" />
                  </g>
                </svg>

                <div
                  className="map-fallback-pin map-fallback-pin-club"
                  data-visible={isLocked ? "true" : "false"}
                >
                  <span className="map-club-marker-pulse" aria-hidden="true" />
                  <span className="map-club-marker-core" aria-hidden="true" />
                  <span className="map-club-marker-callout">
                    {MAP_SECTION_COPY.markerCallout}
                  </span>
                </div>

                <div
                  className="map-fallback-pin map-fallback-pin-metro"
                  data-visible={isLocked ? "true" : "false"}
                >
                  <span className="map-landmark-tick" aria-hidden="true" />
                  <span className="map-landmark-label">
                    <span className="map-landmark-name">
                      {CHAMPA_GALI_LOCATION.landmarks[0]?.name}
                    </span>
                    <span className="map-landmark-code">
                      {CHAMPA_GALI_LOCATION.landmarks[0]?.code}
                    </span>
                  </span>
                </div>
              </div>

              <span className="map-fallback-badge">
                {MAP_SECTION_COPY.fallbackBadge}
              </span>
            </div>
          )}

          {/* Initial Overview Pulsing South Delhi Radar Ring */}
          {isOverview && (
            <button
              type="button"
              onClick={handleLocateClick}
              className="map-radar-trigger"
              aria-label="Zoom smoothly from New Delhi into Champa Gali to locate Guts Fight Club"
            >
              <span className="map-radar-ring" aria-hidden="true" />
              <span className="map-radar-pulse" aria-hidden="true" />
              <span className="map-radar-center-dot" aria-hidden="true" />
              <span className="map-radar-caption">
                {MAP_SECTION_COPY.radarLabel}
              </span>
            </button>
          )}

          {/* Top Broadcast Status Strip */}
          <div className="map-top-hud" aria-live="polite">
            <Crosshair className="map-hud-icon" aria-hidden="true" />
            <span className="map-top-hud-text hud-tabular">{statusHeadline}</span>
          </div>

          {/* Tactical Corner Controls: Zoom +/-, 3D/2D Pitch Toggle, Recenter */}
          {!fallbackMode && (
            <div
              className="map-ctrl-rail"
              role="group"
              aria-label="Tactical map camera controls"
            >
              <button
                type="button"
                onClick={() => handleZoomAdjust(1)}
                className="map-ctrl-btn"
                aria-label="Zoom in map"
                title="Zoom in"
              >
                <Plus className="map-ctrl-icon" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleZoomAdjust(-1)}
                className="map-ctrl-btn"
                aria-label="Zoom out map"
                title="Zoom out"
              >
                <Minus className="map-ctrl-icon" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleTogglePitch}
                data-active={is3D ? "true" : "false"}
                className="map-ctrl-btn map-ctrl-btn-text hud-tabular"
                aria-label={
                  is3D ? "Switch to 2D top-down view" : "Switch to 3D tilted view"
                }
                aria-pressed={is3D}
                title={is3D ? "3D Tilt Active (48°)" : "2D Top-Down View (0°)"}
              >
                {is3D ? "3D" : "2D"}
              </button>
              <button
                type="button"
                onClick={handleRecenterClub}
                className="map-ctrl-btn"
                aria-label="Recenter camera on Guts Fight Club Champa Gali"
                title="Recenter on Champa Gali"
              >
                <RotateCcw className="map-ctrl-icon" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Desktop Overlay HUD Dock (Overview Prompt OR Locked Address Card) */}
          <div className="map-hud-dock map-hud-dock-desktop" data-phase={phase}>
            {!isLocked ? (
              <div className="map-overview-bar">
                <div className="map-overview-bar-copy">
                  <span className="map-hud-kicker">
                    {CHAMPA_GALI_LOCATION.shortName} · {CHAMPA_GALI_LOCATION.sector}
                  </span>
                  <p className="map-overview-prompt">{OVERVIEW_STATUS_TITLE}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLocateClick}
                  disabled={isFlying}
                  className="cta-primary map-locate-btn"
                >
                  <MapPin className="map-btn-icon" aria-hidden="true" />
                  <span>{MAP_SECTION_COPY.overviewCta}</span>
                </button>
              </div>
            ) : (
              <div className="map-locked-card">
                <div className="map-locked-head">
                  <span className="map-locked-status">
                    {MAP_SECTION_COPY.lockedHudTitle}
                  </span>
                  <span className="map-route-pill hud-tabular">
                    <span className="map-route-pill-swatch" aria-hidden="true" />
                    <span>SAKET METRO → CHAMPA GALI WALKING ROUTE</span>
                  </span>
                </div>

                <address className="map-locked-address">
                  <strong className="map-locked-club-name">
                    {CHAMPA_GALI_LOCATION.name}
                  </strong>
                  <span>{CHAMPA_GALI_LOCATION.address}</span>
                </address>

                <div className="map-locked-meta">
                  <a
                    href={CHAMPA_GALI_LOCATION.phoneHref}
                    className="map-meta-link hud-tabular"
                  >
                    <Phone className="map-meta-icon" aria-hidden="true" />
                    <span>{CHAMPA_GALI_LOCATION.phone}</span>
                  </a>
                  <a
                    href={CHAMPA_GALI_LOCATION.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="map-meta-link"
                  >
                    <span>{CHAMPA_GALI_LOCATION.instagram}</span>
                    <ArrowUpRight className="map-meta-icon" aria-hidden="true" />
                  </a>
                </div>

                <div className="map-locked-actions">
                  <button
                    type="button"
                    onClick={handleReplayFlyIn}
                    className="hero-btn-secondary map-replay-btn"
                  >
                    <RotateCcw className="map-btn-icon" aria-hidden="true" />
                    <span>{MAP_SECTION_COPY.replayLabel}</span>
                  </button>

                  <a
                    href={CHAMPA_GALI_LOCATION.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cta-primary map-gmaps-btn"
                  >
                    <span>{MAP_SECTION_COPY.openMapsLabel}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Stacked Address & Control Dock (never covers mobile touch viewport) */}
        <div className="map-hud-dock-mobile" data-phase={phase}>
          {!isLocked ? (
            <div className="map-overview-bar">
              <div className="map-overview-bar-copy">
                <span className="map-hud-kicker">
                  {CHAMPA_GALI_LOCATION.shortName} · {CHAMPA_GALI_LOCATION.sector}
                </span>
                <p className="map-overview-prompt">{OVERVIEW_STATUS_TITLE}</p>
              </div>
              <button
                type="button"
                onClick={handleLocateClick}
                disabled={isFlying}
                className="cta-primary map-locate-btn"
              >
                <MapPin className="map-btn-icon" aria-hidden="true" />
                <span>{MAP_SECTION_COPY.overviewCta}</span>
              </button>
            </div>
          ) : (
            <div className="map-locked-card">
              <div className="map-locked-head">
                <span className="map-locked-status">
                  {MAP_SECTION_COPY.lockedHudTitle}
                </span>
                <span className="map-route-pill hud-tabular">
                  <span className="map-route-pill-swatch" aria-hidden="true" />
                  <span>SAKET METRO → CHAMPA GALI WALKING ROUTE</span>
                </span>
              </div>

              <address className="map-locked-address">
                <strong className="map-locked-club-name">
                  {CHAMPA_GALI_LOCATION.name}
                </strong>
                <span>{CHAMPA_GALI_LOCATION.address}</span>
              </address>

              <div className="map-locked-meta">
                <a
                  href={CHAMPA_GALI_LOCATION.phoneHref}
                  className="map-meta-link hud-tabular"
                >
                  <Phone className="map-meta-icon" aria-hidden="true" />
                  <span>{CHAMPA_GALI_LOCATION.phone}</span>
                </a>
                <a
                  href={CHAMPA_GALI_LOCATION.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="map-meta-link"
                >
                  <span>{CHAMPA_GALI_LOCATION.instagram}</span>
                  <ArrowUpRight className="map-meta-icon" aria-hidden="true" />
                </a>
              </div>

              <div className="map-locked-actions">
                <button
                  type="button"
                  onClick={handleReplayFlyIn}
                  className="hero-btn-secondary map-replay-btn"
                >
                  <RotateCcw className="map-btn-icon" aria-hidden="true" />
                  <span>{MAP_SECTION_COPY.replayLabel}</span>
                </button>

                <a
                  href={CHAMPA_GALI_LOCATION.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cta-primary map-gmaps-btn"
                >
                  <span>{MAP_SECTION_COPY.openMapsLabel}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
