"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { FAQ_ITEMS } from "@/data/faqAndFightCard";

export function ExcuseEliminatorFaq() {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [clearedIds, setClearedIds] = useState<string[]>([]);

  const totalCount = FAQ_ITEMS.length;
  const clearedCount = clearedIds.length;
  const allCleared = clearedCount === totalCount;
  const allExpanded = openIds.length === totalCount;
  const progressRatio = totalCount > 0 ? clearedCount / totalCount : 0;

  const handleToggleItem = useCallback((id: string) => {
    setOpenIds((prev) => {
      const isCurrentlyOpen = prev.includes(id);
      if (isCurrentlyOpen) {
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });

    setClearedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const handleToggleAll = useCallback(() => {
    if (openIds.length === totalCount) {
      setOpenIds([]);
      return;
    }
    const allIds = FAQ_ITEMS.map((item) => item.id);
    setOpenIds(allIds);
    setClearedIds(allIds);
  }, [openIds.length, totalCount]);

  useEffect(() => {
    const handleLoopReset = () => {
      setOpenIds([]);
      setClearedIds([]);
    };

    window.addEventListener("guts:dimensional-loop-reset", handleLoopReset);
    return () => {
      window.removeEventListener("guts:dimensional-loop-reset", handleLoopReset);
    };
  }, []);

  return (
    <section
      id="faq"
      data-surface="canvas"
      aria-labelledby="excuse-eliminator-heading"
      className="faq-section"
    >
      <div className="faq-section-inner">
        {/* Top Editorial Header + Live Excuse Clearance HUD Meter */}
        <header className="faq-header">
          <div className="faq-header-copy">
            <p className="eyebrow faq-eyebrow">MATCH PREP // ZERO EXCUSES</p>
            <h2 id="excuse-eliminator-heading" className="faq-heading">
              EVERY EXCUSE, ANSWERED.
            </h2>
          </div>

          <div className="faq-meter-panel" data-complete={allCleared ? "true" : "false"}>
            <div className="faq-meter-top">
              <div className="faq-meter-status-wrap" aria-live="polite">
                <span className="faq-meter-dot" aria-hidden="true" />
                <span className="faq-meter-readout hud-tabular">
                  {allCleared
                    ? "ALL 6 CLEARED · READY FOR ROUND ONE"
                    : `${clearedCount} / ${totalCount} EXCUSES CLEARED`}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleAll}
                className="faq-toggle-all-btn hud-tabular"
              >
                {allExpanded ? "COLLAPSE ALL" : "EXPAND ALL"}
              </button>
            </div>

            <div
              className="faq-meter-track"
              role="progressbar"
              aria-label="Beginner excuses cleared"
              aria-valuemin={0}
              aria-valuemax={totalCount}
              aria-valuenow={clearedCount}
            >
              <div
                className="faq-meter-fill"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>
          </div>
        </header>

        {/* Architectural Single-Column Accordion (01 - 06) */}
        <div className="faq-list" role="list">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openIds.includes(item.id);
            const isCleared = clearedIds.includes(item.id);
            const triggerId = `${item.id}-trigger`;
            const panelId = `${item.id}-panel`;

            return (
              <div
                key={item.id}
                role="listitem"
                className="faq-row"
                data-open={isOpen ? "true" : "false"}
                data-cleared={isCleared ? "true" : "false"}
              >
                <h3 className="faq-row-heading">
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => handleToggleItem(item.id)}
                    className="faq-row-trigger"
                  >
                    <span className="faq-row-num hud-tabular" aria-hidden="true">
                      {item.number}
                    </span>

                    <span className="faq-row-question-block">
                      <span className="faq-row-category hud-tabular">
                        {item.category}
                      </span>
                      <span className="faq-row-question">{item.question}</span>
                    </span>

                    <span className="faq-row-meta">
                      <span
                        className="faq-status-chip hud-tabular"
                        data-cleared={isCleared ? "true" : "false"}
                      >
                        {isCleared ? (
                          <>
                            <Check className="faq-status-icon" aria-hidden="true" />
                            <span>CLEARED</span>
                          </>
                        ) : (
                          <span>PENDING</span>
                        )}
                      </span>

                      <span className="faq-chevron-box" aria-hidden="true">
                        <ChevronDown className="faq-chevron-icon" />
                      </span>
                    </span>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className="faq-row-collapse"
                  data-open={isOpen ? "true" : "false"}
                >
                  <div className="faq-row-collapse-inner">
                    <p className="faq-row-answer">{item.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
