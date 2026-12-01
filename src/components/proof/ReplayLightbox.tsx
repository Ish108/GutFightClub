"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ProofMediaItem } from "@/data/proofAndReviews";

export interface ReplayLightboxProps {
  items: readonly ProofMediaItem[];
  activeIndex: number | null;
  onClose: () => void;
  onSelectIndex: (nextIndex: number) => void;
}

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ReplayLightbox({
  items,
  activeIndex,
  onClose,
  onSelectIndex,
}: ReplayLightboxProps) {
  const isOpen = activeIndex !== null && items.length > 0;
  const resolvedIndex =
    activeIndex !== null && items.length > 0
      ? ((activeIndex % items.length) + items.length) % items.length
      : 0;
  const activeItem: ProofMediaItem | null = isOpen ? items[resolvedIndex] ?? null : null;

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressFillRef = useRef<HTMLSpanElement | null>(null);
  const scrubberInputRef = useRef<HTMLInputElement | null>(null);
  const timecodeElRef = useRef<HTMLSpanElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const slowMoRef = useRef<boolean>(false);
  const isMutedRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSlowMo, setIsSlowMo] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [durationSec, setDurationSec] = useState<number>(0);

  slowMoRef.current = isSlowMo;
  isMutedRef.current = isMuted;

  const applyVideoSpeed = useCallback((video: HTMLVideoElement | null, slow: boolean) => {
    if (!video) return;
    const rate = slow ? 0.5 : 1.0;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
  }, []);

  const handlePrev = useCallback(() => {
    if (items.length === 0) return;
    onSelectIndex((resolvedIndex - 1 + items.length) % items.length);
  }, [items.length, onSelectIndex, resolvedIndex]);

  const handleNext = useCallback(() => {
    if (items.length === 0) return;
    onSelectIndex((resolvedIndex + 1) % items.length);
  }, [items.length, onSelectIndex, resolvedIndex]);

  // Reset per-item playback states cleanly when switching active item
  useEffect(() => {
    slowMoRef.current = false;
    setIsSlowMo(false);
    setIsZoomed(false);
    setDurationSec(0);
    setIsPlaying(true);
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = "scaleX(0)";
    }
    if (scrubberInputRef.current) {
      scrubberInputRef.current.value = "0";
    }
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = "00:00 / 00:00";
    }
  }, [resolvedIndex, isOpen]);

  // Lock page scroll, pause Lenis, and mark documentElement attribute while open
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.documentElement.dataset.replayLightboxOpen = "true";
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      delete document.documentElement.dataset.replayLightboxOpen;
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.dispatchEvent(new CustomEvent("guts:lenis-start"));
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  // Autoplay video cleanly on open / item switch (fallback to muted if browser blocks unmuted autoplay)
  useEffect(() => {
    if (!isOpen || !activeItem || activeItem.type !== "video") return;
    const video = videoRef.current;
    if (!video) return;

    applyVideoSpeed(video, slowMoRef.current);
    video.muted = isMutedRef.current;

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          applyVideoSpeed(video, slowMoRef.current);
          setIsPlaying(true);
        })
        .catch(() => {
          // Retry muted if unmuted autoplay was blocked by browser policy
          video.muted = true;
          isMutedRef.current = true;
          setIsMuted(true);
          video
            .play()
            .then(() => {
              applyVideoSpeed(video, slowMoRef.current);
              setIsPlaying(true);
            })
            .catch(() => setIsPlaying(false));
        });
    }
  }, [isOpen, activeItem, applyVideoSpeed]);

  // Sync mute state cleanly without restarting playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
  }, [isMuted]);

  // Sync playbackRate whenever slow-mo toggles
  useEffect(() => {
    applyVideoSpeed(videoRef.current, isSlowMo);
  }, [isSlowMo, applyVideoSpeed]);

  // Keyboard shortcuts (Escape, ArrowLeft, ArrowRight, Space)
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleNext();
      } else if (event.key === " " && activeItem?.type === "video") {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === "BUTTON" || tag === "INPUT") return;
        event.preventDefault();
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
          void video.play();
          setIsPlaying(true);
        } else {
          video.pause();
          setIsPlaying(false);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [isOpen, onClose, handlePrev, handleNext, activeItem]);

  const handleTogglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      applyVideoSpeed(video, slowMoRef.current);
      void video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [applyVideoSpeed]);

  const handleToggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const handleSetSpeed = useCallback(
    (slow: boolean) => {
      slowMoRef.current = slow;
      setIsSlowMo(slow);
      applyVideoSpeed(videoRef.current, slow);
    },
    [applyVideoSpeed]
  );

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const dur = video.duration || 0;
    const cur = video.currentTime || 0;
    const ratio = dur > 0 ? Math.min(1, Math.max(0, cur / dur)) : 0;
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${ratio})`;
    }
    if (scrubberInputRef.current) {
      scrubberInputRef.current.value = String(ratio);
    }
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = `${formatTimecode(cur)} / ${formatTimecode(dur)}`;
    }
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    applyVideoSpeed(video, slowMoRef.current);
    const dur = video.duration || 0;
    setDurationSec(dur);
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = `00:00 / ${formatTimecode(dur)}`;
    }
  }, [applyVideoSpeed]);

  const handleEnforceSpeed = useCallback(() => {
    applyVideoSpeed(videoRef.current, slowMoRef.current);
  }, [applyVideoSpeed]);

  const handleScrub = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const ratio = Number.parseFloat(event.target.value);
    if (!Number.isFinite(ratio)) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    video.currentTime = clamped * video.duration;
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${clamped})`;
    }
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = `${formatTimecode(video.currentTime)} / ${formatTimecode(video.duration)}`;
    }
  }, []);

  if (!isOpen || !activeItem || typeof document === "undefined") {
    return null;
  }

  const indexLabel = `${String(resolvedIndex + 1).padStart(2, "0")} / ${String(
    items.length
  ).padStart(2, "0")}`;

  return createPortal(
    <div
      className="replay-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`UFC Replay Deck — ${activeItem.title}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="replay-lightbox-dialog">
        {/* Top Broadcast HUD Bar */}
        <header className="replay-lightbox-topbar">
          <div className="replay-lightbox-top-left">
            <span className="replay-lightbox-rec-pill">
              <span className="replay-rec-dot" aria-hidden="true" />
              <span>REC // UFC REPLAY DECK</span>
            </span>
            <span className="replay-lightbox-hud-label">
              {activeItem.code} · {activeItem.discipline}
            </span>
          </div>

          <div className="replay-lightbox-top-right">
            <span className="replay-lightbox-index hud-tabular">{indexLabel}</span>

            <div className="replay-lightbox-nav-pair">
              <button
                type="button"
                onClick={handlePrev}
                className="replay-lightbox-icon-btn"
                aria-label="Previous media item"
              >
                <ChevronLeft className="replay-lightbox-btn-icon" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="replay-lightbox-icon-btn"
                aria-label="Next media item"
              >
                <ChevronRight className="replay-lightbox-btn-icon" aria-hidden="true" />
              </button>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="replay-lightbox-close-btn"
              aria-label="Close replay lightbox"
            >
              <span>ESC</span>
              <X className="replay-lightbox-btn-icon" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Main Cinema Stage */}
        <div className="replay-lightbox-stage">
          <span className="replay-stage-bracket replay-stage-bracket-tl" aria-hidden="true" />
          <span className="replay-stage-bracket replay-stage-bracket-tr" aria-hidden="true" />
          <span className="replay-stage-bracket replay-stage-bracket-bl" aria-hidden="true" />
          <span className="replay-stage-bracket replay-stage-bracket-br" aria-hidden="true" />

          {activeItem.type === "video" && activeItem.videoSrc ? (
            <div className="replay-lightbox-media-box">
              <video
                key={activeItem.id}
                ref={videoRef}
                src={activeItem.videoSrc}
                poster={activeItem.posterSrc}
                playsInline
                loop
                autoPlay
                muted={isMuted}
                onClick={handleTogglePlay}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onLoadedData={handleEnforceSpeed}
                onCanPlay={handleEnforceSpeed}
                onPlay={() => {
                  handleEnforceSpeed();
                  setIsPlaying(true);
                }}
                onPause={() => setIsPlaying(false)}
                className="replay-lightbox-video"
              />

              <div className="replay-lightbox-frame-badges">
                <span className="replay-frame-cam-badge">
                  {activeItem.code} // {activeItem.discipline}
                </span>
                {isSlowMo && (
                  <span className="replay-frame-slowmo-badge">
                    REPLAY // 0.5× SLOW-MO
                  </span>
                )}
              </div>
            </div>
          ) : activeItem.type === "photo" ? (
            <div
              className="replay-lightbox-media-box replay-lightbox-photo-box"
              onClick={() => setIsZoomed((prev) => !prev)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeItem.posterSrc}
                alt={activeItem.alt}
                className="replay-lightbox-photo"
                data-zoomed={isZoomed ? "true" : "false"}
              />
              <div className="replay-lightbox-frame-badges">
                <span className="replay-frame-cam-badge">
                  {activeItem.code} // {activeItem.discipline}
                </span>
                <span className="replay-frame-zoom-badge hud-tabular">
                  {isZoomed ? "1.4× INSPECT" : "1.0× FRAME"}
                </span>
              </div>
            </div>
          ) : (
            <div className="replay-lightbox-upcoming-box">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeItem.posterSrc}
                alt={activeItem.alt}
                className="replay-lightbox-upcoming-bg"
                aria-hidden="true"
              />
              <div className="replay-lightbox-upcoming-overlay" aria-hidden="true" />
              <div className="replay-lightbox-upcoming-card">
                <span className="replay-frame-cam-badge">
                  {activeItem.code} // {activeItem.discipline}
                </span>
                <h3 className="replay-lightbox-upcoming-title">{activeItem.title}</h3>
                <p className="replay-lightbox-upcoming-caption">{activeItem.caption}</p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom UFC Broadcast Control Bar */}
        <footer className="replay-lightbox-footer">
          {activeItem.type === "video" && activeItem.videoSrc ? (
            <div className="replay-lightbox-video-hud">
              <div className="replay-video-controls-row">
                <div className="replay-video-controls-left">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="replay-hud-btn"
                    aria-label={isPlaying ? "Pause replay video" : "Play replay video"}
                  >
                    {isPlaying ? (
                      <Pause className="replay-lightbox-btn-icon" aria-hidden="true" />
                    ) : (
                      <Play className="replay-lightbox-btn-icon" aria-hidden="true" />
                    )}
                    <span>{isPlaying ? "PAUSE" : "PLAY"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="replay-hud-btn"
                    aria-label={isMuted ? "Unmute replay video" : "Mute replay video"}
                  >
                    {isMuted ? (
                      <VolumeX className="replay-lightbox-btn-icon" aria-hidden="true" />
                    ) : (
                      <Volume2 className="replay-lightbox-btn-icon" aria-hidden="true" />
                    )}
                    <span>{isMuted ? "MUTED" : "AUDIO"}</span>
                  </button>

                  <span
                    ref={timecodeElRef}
                    className="replay-timecode hud-tabular"
                    aria-label="Replay timecode"
                  >
                    00:00 / {formatTimecode(durationSec)}
                  </span>
                </div>

                {/* Signature UFC Replay Speed Toggle: 1.0x LIVE vs 0.5x SLOW-MO */}
                <div
                  className="replay-speed-toggle"
                  role="group"
                  aria-label="Replay playback speed"
                >
                  <button
                    type="button"
                    onClick={() => handleSetSpeed(false)}
                    data-active={!isSlowMo ? "true" : "false"}
                    aria-pressed={!isSlowMo}
                    className="replay-speed-btn"
                  >
                    1.0× LIVE
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetSpeed(true)}
                    data-active={isSlowMo ? "true" : "false"}
                    aria-pressed={isSlowMo}
                    className="replay-speed-btn"
                  >
                    0.5× SLOW-MO
                  </button>
                </div>
              </div>

              {/* Interactive Seekable Scrubber Bar */}
              <div className="replay-scrubber-wrap">
                <div className="replay-scrubber-track" aria-hidden="true">
                  <span ref={progressFillRef} className="replay-scrubber-fill" />
                </div>
                <input
                  key={`scrubber-${activeItem.id}`}
                  ref={scrubberInputRef}
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  defaultValue={0}
                  onChange={handleScrub}
                  aria-label="Seek video timeline"
                  className="replay-scrubber-input"
                />
              </div>

              <div className="replay-caption-strip">
                <strong className="replay-caption-title">{activeItem.title}</strong>
                <span className="replay-caption-text">{activeItem.caption}</span>
              </div>
            </div>
          ) : (
            <div className="replay-lightbox-photo-hud">
              <div className="replay-caption-strip">
                <strong className="replay-caption-title">{activeItem.title}</strong>
                <span className="replay-caption-text">{activeItem.caption}</span>
              </div>

              <div className="replay-photo-actions">
                {activeItem.type === "photo" && (
                  <button
                    type="button"
                    onClick={() => setIsZoomed((prev) => !prev)}
                    data-active={isZoomed ? "true" : "false"}
                    aria-pressed={isZoomed}
                    className="replay-hud-btn"
                  >
                    {isZoomed ? (
                      <ZoomOut className="replay-lightbox-btn-icon" aria-hidden="true" />
                    ) : (
                      <ZoomIn className="replay-lightbox-btn-icon" aria-hidden="true" />
                    )}
                    <span>{isZoomed ? "1.0× RESET" : "1.4× ZOOM"}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handlePrev}
                  className="replay-hud-btn"
                >
                  <ChevronLeft className="replay-lightbox-btn-icon" aria-hidden="true" />
                  <span>PREV</span>
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="replay-hud-btn"
                >
                  <span>NEXT</span>
                  <ChevronRight className="replay-lightbox-btn-icon" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
}
