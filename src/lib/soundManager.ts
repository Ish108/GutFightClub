"use client";

/**
 * Zero-latency Web Audio API Sound Manager for Guts Fight Club.
 * - Preloads & decodes AudioBuffers in the background so clicks/transitions fire at 0ms.
 * - Unlocks cleanly on the first user gesture (e.g. clicking ENTER THE ARENA or Heavy Bag).
 * - Supports pitch micro-variation (for realistic rapid heavy-bag strikes) and cooldown guards.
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
}

const SOUND_MANIFEST: Record<SoundId, SoundConfig> = {
  "intro-arena": {
    src: "/audio/intro-arena-bell-crowd.wav",
    volume: 0.78,
    cooldownMs: 800,
  },
  "bag-punch": {
    src: "/audio/bag-punch-01.wav",
    volume: 0.85,
    pitchJitter: 0.07,
    cooldownMs: 65,
  },
  "t1-tunnel": {
    src: "/audio/t1-tunnel-whoosh.wav",
    volume: 0.78,
    cooldownMs: 900,
  },
  "octagon-gate": {
    src: "/audio/octagon-gate-open.wav",
    volume: 0.82,
    cooldownMs: 900,
  },
  "t4-deck-fan": {
    src: "/audio/t4-deck-fan-out.wav",
    volume: 0.8,
    cooldownMs: 900,
  },
  "main-event-spotlight": {
    src: "/audio/main-event-spotlight.wav",
    volume: 0.84,
    cooldownMs: 1200,
  },
};

type MuteListener = (muted: boolean) => void;

let audioCtx: AudioContext | null = null;
const bufferCache = new Map<SoundId, AudioBuffer>();
const pendingLoads = new Map<SoundId, Promise<AudioBuffer | null>>();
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

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Browser may require another user gesture
    });
  }
}

export function preloadSound(id: SoundId): Promise<AudioBuffer | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const existing = bufferCache.get(id);
  if (existing) return Promise.resolve(existing);

  const inFlight = pendingLoads.get(id);
  if (inFlight) return inFlight;

  const config = SOUND_MANIFEST[id];
  const ctx = getAudioContext();
  if (!config || !ctx) return Promise.resolve(null);

  const promise = fetch(config.src)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((arr) => ctx.decodeAudioData(arr))
    .then((decoded) => {
      bufferCache.set(id, decoded);
      pendingLoads.delete(id);
      return decoded;
    })
    .catch(() => {
      pendingLoads.delete(id);
      return null;
    });

  pendingLoads.set(id, promise);
  return promise;
}

export function preloadCoreSounds(): void {
  void preloadSound("intro-arena");
  void preloadSound("bag-punch");
  void preloadSound("t1-tunnel");
  void preloadSound("octagon-gate");
  void preloadSound("t4-deck-fan");
  void preloadSound("main-event-spotlight");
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

  const now = performance.now();
  const cooldown = config.cooldownMs ?? 0;
  const last = lastPlayedAt.get(id) ?? 0;
  if (cooldown > 0 && now - last < cooldown) return;
  lastPlayedAt.set(id, now);

  unlockAudio();
  const ctx = getAudioContext();
  const volumeScale = options?.volumeScale ?? 1;

  if (!ctx) {
    // Graceful HTML5 Audio fallback if Web Audio API is unavailable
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

  // Decode on demand if not yet preloaded
  void preloadSound(id).then((decoded) => {
    if (decoded && !muted) {
      playBuffer(ctx, decoded, config, volumeScale);
    }
  });
}
