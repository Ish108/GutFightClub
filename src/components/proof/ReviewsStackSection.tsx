"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  MEMBER_REVIEWS,
  REVIEWS_SECTION_COPY,
  type MemberReview,
} from "@/data/proofAndReviews";

gsap.registerPlugin(ScrollTrigger);

type StackOffset = -2 | -1 | 0 | 1 | 2;

const SWIPE_THRESHOLD_RATIO = 0.08;
const STAR_INDICES = [0, 1, 2, 3, 4] as const;

function getSignedOffset(index: number, activeIndex: number, total: number): StackOffset {
  let delta = (index - activeIndex + total) % total;
  if (delta > Math.floor(total / 2)) {
    delta -= total;
  }
  if (delta <= -2) return -2;
  if (delta >= 2) return 2;
  return delta as StackOffset;
}

function GeometricStar({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
    </svg>
  );
}

function renderHighlightedQuote(quote: string, pullQuote: string) {
  const startIndex = quote.indexOf(pullQuote);
  if (startIndex === -1) {
    return quote;
  }
  const before = quote.slice(0, startIndex);
  const match = quote.slice(startIndex, startIndex + pullQuote.length);
  const after = quote.slice(startIndex + pullQuote.length);

  return (
    <>
      {before}
      <mark className="review-pull-highlight">{match}</mark>
      {after}
    </>
  );
}

export function ReviewsStackSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scoreRef = useRef<HTMLSpanElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const hoverCooldownRef = useRef<number>(0);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const totalReviews = MEMBER_REVIEWS.length;

  const selectIndex = useCallback(
    (nextIndex: number) => {
      const normalized = ((nextIndex % totalReviews) + totalReviews) % totalReviews;
      hoverCooldownRef.current = performance.now();
      setActiveIndex(normalized);
    },
    [totalReviews]
  );

  const handlePrev = useCallback(() => {
    selectIndex(activeIndex - 1);
  }, [activeIndex, selectIndex]);

  const handleNext = useCallback(() => {
    selectIndex(activeIndex + 1);
  }, [activeIndex, selectIndex]);

  const handleCardPointerEnter = useCallback(
    (event: React.PointerEvent<HTMLElement>, index: number, offset: StackOffset) => {
      if (event.pointerType !== "mouse" || offset === 0) return;
      const now = performance.now();
      if (now - hoverCooldownRef.current < 320) return;
      selectIndex(index);
    },
    [selectIndex]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleNext();
      } else if (event.key === "Home") {
        event.preventDefault();
        selectIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        selectIndex(totalReviews - 1);
      }
    },
    [handleNext, handlePrev, selectIndex, totalReviews]
  );

  const handleTouchStart = useCallback((event: React.TouchEvent<HTMLDivElement>) => {
    const firstTouch = event.touches[0];
    if (!firstTouch) return;
    touchStartXRef.current = firstTouch.clientX;
    touchStartYRef.current = firstTouch.clientY;
  }, []);

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (touchStartXRef.current === null || touchStartYRef.current === null) return;
      const lastTouch = event.changedTouches[0];
      if (!lastTouch) return;

      const deltaX = lastTouch.clientX - touchStartXRef.current;
      const deltaY = lastTouch.clientY - touchStartYRef.current;
      touchStartXRef.current = null;
      touchStartYRef.current = null;

      const stageWidth = stageRef.current?.clientWidth ?? 390;
      const threshold = Math.max(32, stageWidth * SWIPE_THRESHOLD_RATIO);

      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) >= threshold) {
        if (deltaX < 0) {
          handleNext();
        } else {
          handlePrev();
        }
      }
    },
    [handleNext, handlePrev]
  );

  useEffect(() => {
    const sectionEl = sectionRef.current;
    const scoreEl = scoreRef.current;
    if (!sectionEl || !scoreEl) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      scoreEl.textContent = REVIEWS_SECTION_COPY.plaqueScore;
      return;
    }

    const ctx = gsap.context(() => {
      const counter = { value: 0 };
      scoreEl.textContent = "0.0";

      gsap.to(counter, {
        value: 5,
        duration: 1.15,
        ease: "power3.out",
        scrollTrigger: {
          trigger: sectionEl,
          start: "top 80%",
          once: true,
        },
        onUpdate: () => {
          if (scoreRef.current) {
            scoreRef.current.textContent = counter.value.toFixed(1);
          }
        },
        onComplete: () => {
          if (scoreRef.current) {
            scoreRef.current.textContent = REVIEWS_SECTION_COPY.plaqueScore;
          }
        },
      });
    }, sectionEl);

    return () => {
      ctx.revert();
    };
  }, []);

  const activeReview: MemberReview = MEMBER_REVIEWS[activeIndex] ?? MEMBER_REVIEWS[0];
  const readoutIndex = String(activeIndex + 1).padStart(2, "0");
  const readoutTotal = String(totalReviews).padStart(2, "0");

  return (
    <section
      ref={sectionRef}
      id="reviews"
      data-surface="canvas"
      aria-labelledby="reviews-section-heading"
      className="reviews-band"
    >
      <div className="reviews-inner">
        <header className="reviews-header">
          <div className="reviews-heading-col">
            <p className="eyebrow">{REVIEWS_SECTION_COPY.eyebrow}</p>
            <h2 id="reviews-section-heading" className="reviews-heading">
              {REVIEWS_SECTION_COPY.heading}
            </h2>
          </div>

          <div
            className="reviews-plaque"
            aria-label={`Rated ${REVIEWS_SECTION_COPY.plaqueScore} out of 5 stars by our members`}
          >
            <div className="reviews-plaque-score-row">
              <span ref={scoreRef} className="reviews-plaque-score hud-tabular">
                {REVIEWS_SECTION_COPY.plaqueScore}
              </span>
              <div className="reviews-plaque-stars" aria-hidden="true">
                {STAR_INDICES.map((starIdx) => (
                  <GeometricStar key={starIdx} className="reviews-plaque-star" />
                ))}
              </div>
            </div>
            <p className="reviews-plaque-label">{REVIEWS_SECTION_COPY.plaqueLabel}</p>
          </div>
        </header>

        <div
          ref={stageRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Verified member reviews stack"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="reviews-stack-stage"
        >
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            Review {readoutIndex} of {readoutTotal}: {activeReview.name} — {activeReview.pullQuote}
          </p>

          <div className="reviews-stack-track">
            {MEMBER_REVIEWS.map((review, index) => {
              const offset = getSignedOffset(index, activeIndex, totalReviews);
              const isActive = offset === 0;

              return (
                <article
                  key={review.id}
                  data-offset={String(offset)}
                  data-active={isActive ? "true" : "false"}
                  aria-current={isActive ? "true" : undefined}
                  aria-label={`Review ${review.index} by ${review.name}`}
                  onClick={() => {
                    if (!isActive) selectIndex(index);
                  }}
                  onPointerEnter={(e) => handleCardPointerEnter(e, index, offset)}
                  className="review-card"
                >
                  <div className="review-card-cap" aria-hidden="true" />

                  <div className="review-card-top">
                    <div className="review-card-stars" aria-label="5 out of 5 stars">
                      {STAR_INDICES.map((starIdx) => (
                        <GeometricStar key={starIdx} className="review-card-star" />
                      ))}
                      <span className="review-card-score-tag hud-tabular">5.0</span>
                    </div>

                    <span className="review-card-index hud-tabular">
                      {review.index} / {readoutTotal}
                    </span>
                  </div>

                  <p className="review-card-discipline">{review.disciplineTag}</p>

                  <blockquote className="review-card-quote">
                    &ldquo;{renderHighlightedQuote(review.quote, review.pullQuote)}&rdquo;
                  </blockquote>

                  <footer className="review-card-footer">
                    <div className="review-card-author">
                      <span className="review-card-avatar" aria-hidden="true">
                        {review.initial}
                      </span>
                      <div className="review-card-author-meta">
                        <span className="review-card-name">{review.name}</span>
                        <span className="review-card-role">
                          {REVIEWS_SECTION_COPY.verifiedLabel}
                        </span>
                      </div>
                    </div>

                    {!isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectIndex(index);
                        }}
                        className="review-card-focus-btn"
                        aria-label={`Bring ${review.name}'s review to center`}
                      >
                        READ →
                      </button>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        </div>

        <div className="reviews-controls" aria-label="Review stack navigation">
          <div className="reviews-nav-group">
            <button
              type="button"
              onClick={handlePrev}
              className="reviews-nav-btn"
              aria-label="Previous member review"
            >
              <ChevronLeft className="reviews-nav-icon" aria-hidden="true" />
              <span>{REVIEWS_SECTION_COPY.prevLabel}</span>
            </button>

            <span className="reviews-readout hud-tabular" aria-hidden="true">
              <strong className="reviews-readout-active">{readoutIndex}</strong>
              <span className="reviews-readout-sep">/</span>
              <span>{readoutTotal}</span>
            </span>

            <button
              type="button"
              onClick={handleNext}
              className="reviews-nav-btn"
              aria-label="Next member review"
            >
              <span>{REVIEWS_SECTION_COPY.nextLabel}</span>
              <ChevronRight className="reviews-nav-icon" aria-hidden="true" />
            </button>
          </div>

          <div className="reviews-dots" role="tablist" aria-label="Select a member review">
            {MEMBER_REVIEWS.map((review, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={review.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Show review ${review.index} by ${review.name}`}
                  data-active={isSelected ? "true" : "false"}
                  onClick={() => selectIndex(index)}
                  className="reviews-dot-btn"
                >
                  <span className="reviews-dot-bar" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
