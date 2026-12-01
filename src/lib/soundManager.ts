"use client";

/**
 * Zero-latency Web Audio API Sound Manager for Guts Fight Club.
 * - Pre-fetches & decodes all AudioBuffers immediately on mount so transitions fire at 0ms.
 * - Auto-unlocks AudioContext on the very first user gesture anywhere on the page.
 * - Enforces a strict stale-playback guard (180ms) so a slow network fetch NEVER fires
 *   a sound late after a transition has already finished.
 */

export type SoundId =
  | "intro-arena"
  | "bag-punch"
  | "t1-tunnel"
  | "octagon-gate"
  | "t4-deck-fan"
  | "main-event-spotlight";

interface SoundConfig {
  readonly src: string;
  readonly volume: number;
  readonly pitchJitter?: number;
  readonly cooldownMs?: number;
  readonly maxDelayMs?: number;
}

const SOUND_MANIFEST: Record<SoundId, SoundConfig> = {
  "intro-arena": {
    src: "/audio/intro-arena-bell-crowd.wav",
    volume: 0.78,
    cooldownMs: 800,
    maxDelayMs: 350,
  },
  "bag-punch": {
    src: "/audio/bag-punch-01.wav",
    volume: 0.85,
    pitchJitter: 0.07,
    cooldownMs: 65,
    maxDelayMs: 140,
  },
  "t1-tunnel": {
    src: "/audio/t1-tunnel-whoosh.wav",
    volume: 0.78,
    cooldownMs: 900,
    maxDelayMs: 180,
  },
  "octagon-gate": {
    src: "/audio/octagon-gate-open.wav",
    volume: 0.82,
    cooldownMs: 900,
    maxDelayMs: 180,
  },
  "t4-deck-fan": {
    src: "/audio/t4-deck-fan-out.wav",
    volume: 0.8,
    cooldownMs: 900,
    maxDelayMs: 180,
  },
  "main-event-spotlight": {
    src: "/audio/main-event-spotlight.wav",
    volume: 0.84,
    cooldownMs: 1200,
    maxDelayMs: 180,
  },
};

type MuteListener = (muted: boolean) => void;

let audioCtx: AudioContext | null = null;
let gestureHooked = false;
const rawBytesCache = new Map<SoundId, ArrayBuffer>();
const rawFetchPromises = new Map<SoundId, Promise<ArrayBuffer | null>>();
const bufferCache = new Map<SoundId, AudioBuffer>();
const pendingDecodes = new Map<SoundId, Promise<AudioBuffer | null>>();
const lastPlayedAt = new Map<SoundId, number>();
const muteListeners = new Set<MuteListener>();
let muted = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (audioCtx) return audioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
    return audioCtx;
  } catch {
    return null;
  }
}

function attachGlobalGestureUnlock(): void {
  if (typeof window === "undefined" || gestureHooked) return;
  gestureHooked = true;

  const onFirstGesture = () => {
    unlockAudio();
    preloadCoreSounds();
    if (audioCtx && audioCtx.state === "running") {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
      window.removeEventListener("touchstart", onFirstGesture);
    }
  };

  window.addEventListener("pointerdown", onFirstGesture, { passive: true });
  window.addEventListener("keydown", onFirstGesture, { passive: true });
  window.addEventListener("touchstart", onFirstGesture, { passive: true });
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Browser may require another user gesture
    });
  }
}

function fetchRawBytes(id: SoundId): Promise<ArrayBuffer | null> {
  const cached = rawBytesCache.get(id);
  if (cached) return Promise.resolve(cached);

  const inFlight = rawFetchPromises.get(id);
  if (inFlight) return inFlight;

  const config = SOUND_MANIFEST[id];
  if (!config) return Promise.resolve(null);

  const promise = fetch(config.src, { cache: "force-cache" })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((bytes) => {
      rawBytesCache.set(id, bytes);
      rawFetchPromises.delete(id);
      return bytes;
    })
    .catch(() => {
      rawFetchPromises.delete(id);
      return null;
    });

  rawFetchPromises.set(id, promise);
  return promise;
}

export function preloadSound(id: SoundId): Promise<AudioBuffer | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const existing = bufferCache.get(id);
  if (existing) return Promise.resolve(existing);

  const inFlight = pendingDecodes.get(id);
  if (inFlight) return inFlight;

  const ctx = getAudioContext();
  const promise = fetchRawBytes(id)
    .then((bytes) => {
      if (!bytes || !ctx) return null;
      // Slice a copy because decodeAudioData detaches the passed ArrayBuffer
      return ctx.decodeAudioData(bytes.slice(0));
    })
    .then((decoded) => {
      if (decoded) {
        bufferCache.set(id, decoded);
      }
      pendingDecodes.delete(id);
      return decoded;
    })
    .catch(() => {
      pendingDecodes.delete(id);
      return null;
    });

  pendingDecodes.set(id, promise);
  return promise;
}

export function preloadCoreSounds(): void {
  attachGlobalGestureUnlock();
  (Object.keys(SOUND_MANIFEST) as SoundId[]).forEach((id) => {
    void preloadSound(id);
  });
}

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(nextMuted: boolean): void {
  if (muted === nextMuted) return;
  muted = nextMuted;
  muteListeners.forEach((cb) => cb(muted));
}

export function toggleSoundMuted(): boolean {
  unlockAudio();
  setSoundMuted(!muted);
  return muted;
}

export function subscribeSoundMute(listener: MuteListener): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

function playBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  config: SoundConfig,
  volumeScale = 1
): void {
  try {
    const startNow = () => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      if (config.pitchJitter && config.pitchJitter > 0) {
        const jitter = (Math.random() * 2 - 1) * config.pitchJitter;
        source.playbackRate.value = Math.max(0.75, Math.min(1.25, 1 + jitter));
      }

      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, Math.min(1, config.volume * volumeScale));

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
    };

    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          if (!muted) startNow();
        })
        .catch(() => {});
      return;
    }

    startNow();
  } catch {
    // Never break UI interactions if audio fails
  }
}

export function playSound(
  id: SoundId,
  options?: { volumeScale?: number }
): void {
  if (typeof window === "undefined" || muted) return;

  const config = SOUND_MANIFEST[id];
  if (!config) return;

  const triggeredAt = performance.now();
  const cooldown = config.cooldownMs ?? 0;
  const last = lastPlayedAt.get(id) ?? 0;
  if (cooldown > 0 && triggeredAt - last < cooldown) return;
  lastPlayedAt.set(id, triggeredAt);

  unlockAudio();
  const ctx = getAudioContext();
  const volumeScale = options?.volumeScale ?? 1;

  if (!ctx) {
    try {
      const el = new Audio(config.src);
      el.volume = Math.max(0, Math.min(1, config.volume * volumeScale));
      void el.play().catch(() => {});
    } catch {
      // ignore
    }
    return;
  }

  const cached = bufferCache.get(id);
  if (cached) {
    playBuffer(ctx, cached, config, volumeScale);
    return;
  }

  // Decode on demand, but drop if it took too long so it NEVER plays late after a transition
  const maxDelay = config.maxDelayMs ?? 180;
  void preloadSound(id).then((decoded) => {
    if (!decoded || muted) return;
    if (performance.now() - triggeredAt > maxDelay) return;
    playBuffer(ctx, decoded, config, volumeScale);
  });
}
