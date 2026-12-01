"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Edit3,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";
import {
  DISCIPLINE_STORAGE_KEY,
  FIGHT_CARD_DISCIPLINES,
  FIGHT_CARD_EXPERIENCE,
  FIGHT_CARD_STEPS,
  FIGHT_CARD_TIMES,
  GUTS_BRAND_META,
  SELECT_DISCIPLINE_EVENT,
  buildPlainTrialMessage,
  buildWhatsAppTrialUrl,
  normalizeDisciplineSelection,
  type FightCardBatchTime,
  type FightCardDiscipline,
  type FightCardExperience,
} from "@/data/faqAndFightCard";

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

// Geometric tactical barcode bar specs (unitless SVG viewBox coordinates)
const BARCODE_BARS: readonly { readonly x: number; readonly w: number }[] = [
  { x: 0, w: 4 },
  { x: 7, w: 2 },
  { x: 12, w: 6 },
  { x: 21, w: 2 },
  { x: 26, w: 3 },
  { x: 32, w: 5 },
  { x: 40, w: 2 },
  { x: 46, w: 4 },
  { x: 53, w: 2 },
  { x: 58, w: 7 },
  { x: 68, w: 2 },
  { x: 74, w: 3 },
  { x: 80, w: 5 },
  { x: 88, w: 2 },
  { x: 94, w: 4 },
  { x: 101, w: 2 },
  { x: 107, w: 6 },
  { x: 116, w: 3 },
  { x: 122, w: 2 },
  { x: 128, w: 5 },
  { x: 136, w: 2 },
  { x: 141, w: 4 },
  { x: 148, w: 2 },
  { x: 154, w: 6 },
  { x: 163, w: 2 },
  { x: 168, w: 3 },
  { x: 175, w: 5 },
  { x: 183, w: 2 },
  { x: 188, w: 4 },
  { x: 196, w: 2 },
  { x: 202, w: 6 },
  { x: 211, w: 3 },
  { x: 217, w: 2 },
  { x: 222, w: 5 },
  { x: 230, w: 2 },
  { x: 235, w: 5 },
] as const;

interface FieldErrors {
  name?: string;
  phone?: string;
}

interface SelectDisciplineEventDetail {
  discipline?: string;
  programId?: string;
}

function readMaxTiltDeg(): number {
  if (typeof window === "undefined") return 7;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--fight-card-ticket-tilt-max")
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 7;
}

export function YourFightCardStage() {
  const stageRef = useRef<HTMLElement | null>(null);
  const stepsRailRef = useRef<HTMLOListElement | null>(null);
  const ticketRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const maxTiltDegRef = useRef<number>(7);
  const copyTimerRef = useRef<number | null>(null);

  const [name, setName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [honeypot, setHoneypot] = useState<string>("");
  const [discipline, setDiscipline] = useState<FightCardDiscipline>("Boxing");
  const [preferredTime, setPreferredTime] =
    useState<FightCardBatchTime>("Evening");
  const [experience, setExperience] = useState<FightCardExperience>(
    "Never trained — total beginner"
  );
  const [preselectedFromSection3, setPreselectedFromSection3] =
    useState<boolean>(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [copiedMessage, setCopiedMessage] = useState<boolean>(false);
  const [stepsDrawn, setStepsDrawn] = useState<boolean>(false);

  // Read max tilt token + check sessionStorage for Section 3 discipline selection
  useEffect(() => {
    maxTiltDegRef.current = readMaxTiltDeg();

    try {
      const saved = window.sessionStorage.getItem(DISCIPLINE_STORAGE_KEY);
      const normalized = normalizeDisciplineSelection(saved);
      if (normalized) {
        setDiscipline(normalized);
        setPreselectedFromSection3(true);
      }
    } catch {
      // sessionStorage unavailable; continue with default
    }

    const handleDisciplineEvent = (event: Event) => {
      const detail = (
        event as CustomEvent<SelectDisciplineEventDetail | undefined>
      ).detail;
      const candidate = detail?.discipline ?? detail?.programId;
      const normalized = normalizeDisciplineSelection(candidate);
      if (normalized) {
        setDiscipline(normalized);
        setPreselectedFromSection3(true);
      }
    };

    const handleLoopReset = () => {
      setIsSubmitted(false);
      setCopiedMessage(false);
      setStepsDrawn(false);
    };

    window.addEventListener(SELECT_DISCIPLINE_EVENT, handleDisciplineEvent);
    window.addEventListener("guts:dimensional-loop-reset", handleLoopReset);

    return () => {
      window.removeEventListener(SELECT_DISCIPLINE_EVENT, handleDisciplineEvent);
      window.removeEventListener("guts:dimensional-loop-reset", handleLoopReset);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Scroll-drawn 3-step combat rail connector
  useEffect(() => {
    const railEl = stepsRailRef.current;
    if (!railEl || typeof IntersectionObserver === "undefined") {
      setStepsDrawn(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStepsDrawn(true);
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(railEl);
    return () => observer.disconnect();
  }, []);

  // GPU-only 3D holographic pointer tilt (ZERO React setState on move!)
  const handleTicketPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const el = ticketRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const relX = (event.clientX - rect.left) / rect.width;
      const relY = (event.clientY - rect.top) / rect.height;
      const clampedX = Math.max(0, Math.min(1, relX));
      const clampedY = Math.max(0, Math.min(1, relY));

      const maxTilt = maxTiltDegRef.current;
      const rotateY = (clampedX - 0.5) * 2 * maxTilt;
      const rotateX = (0.5 - clampedY) * 2 * maxTilt;

      el.style.setProperty("--ticket-rx", `${rotateX.toFixed(2)}deg`);
      el.style.setProperty("--ticket-ry", `${rotateY.toFixed(2)}deg`);
      el.style.setProperty("--foil-x", `${(clampedX * 100).toFixed(1)}%`);
      el.style.setProperty("--foil-y", `${(clampedY * 100).toFixed(1)}%`);
      el.setAttribute("data-tilting", "true");
    },
    []
  );

  const handleTicketPointerLeave = useCallback(() => {
    const el = ticketRef.current;
    if (!el) return;
    el.style.setProperty("--ticket-rx", "0deg");
    el.style.setProperty("--ticket-ry", "0deg");
    el.style.setProperty("--foil-x", "50%");
    el.style.setProperty("--foil-y", "50%");
    el.setAttribute("data-tilting", "false");
  }, []);

  const submissionPayload = useMemo(
    () => ({
      name: name.trim(),
      phone: phone.trim(),
      discipline,
      preferredTime,
      experience,
    }),
    [discipline, experience, name, phone, preferredTime]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppTrialUrl(submissionPayload),
    [submissionPayload]
  );

  const plainMessage = useMemo(
    () => buildPlainTrialMessage(submissionPayload),
    [submissionPayload]
  );

  const handleNameChange = useCallback((value: string) => {
    setName(value);
    setErrors((prev) =>
      prev.name && value.trim().length >= 2
        ? { ...prev, name: undefined }
        : prev
    );
  }, []);

  const handlePhoneChange = useCallback((rawValue: string) => {
    const digits = rawValue.replace(/\D/g, "").slice(0, 10);
    setPhone(digits);
    setErrors((prev) =>
      prev.phone && INDIAN_MOBILE_REGEX.test(digits)
        ? { ...prev, phone: undefined }
        : prev
    );
  }, []);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      // Silent bot trap — never trigger WhatsApp if hidden honeypot has text
      if (honeypot.trim().length > 0) {
        setIsSubmitted(true);
        return;
      }

      const trimmedName = name.trim();
      const trimmedPhone = phone.trim();
      const nextErrors: FieldErrors = {};

      if (trimmedName.length < 2) {
        nextErrors.name = "Enter your full name (at least 2 characters).";
      }

      if (!INDIAN_MOBILE_REGEX.test(trimmedPhone)) {
        nextErrors.phone =
          "Enter a valid 10-digit Indian mobile number starting with 6–9.";
      }

      if (nextErrors.name || nextErrors.phone) {
        setErrors(nextErrors);
        if (nextErrors.name) {
          nameInputRef.current?.focus();
        } else if (nextErrors.phone) {
          phoneInputRef.current?.focus();
        }
        return;
      }

      setErrors({});
      setIsSubmitted(true);
      setCopiedMessage(false);

      const url = buildWhatsAppTrialUrl({
        name: trimmedName,
        phone: trimmedPhone,
        discipline,
        preferredTime,
        experience,
      });

      window.open(url, "_blank", "noopener,noreferrer");
    },
    [discipline, experience, honeypot, name, phone, preferredTime]
  );

  const handleCopyMessage = useCallback(async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(plainMessage);
      } else {
        const helper = document.createElement("textarea");
        helper.value = plainMessage;
        helper.setAttribute("readonly", "true");
        helper.className = "sr-only";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      setCopiedMessage(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedMessage(false);
      }, 2200);
    } catch {
      setCopiedMessage(false);
    }
  }, [plainMessage]);

  const handleEditCard = useCallback(() => {
    setIsSubmitted(false);
    setCopiedMessage(false);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  }, []);

  const displayChallengerName =
    name.trim().length > 0 ? name.trim().toUpperCase() : "YOUR NAME HERE";

  return (
    <section
      ref={stageRef}
      id="fight-card"
      data-surface="obsidian"
      aria-labelledby="your-fight-card-heading"
      className="fight-card-section"
    >
      {/* Dramatic Crimson Arena Spotlight Atmosphere */}
      <div className="fight-card-spotlight" aria-hidden="true" />
      <div className="fight-card-grid-bg" aria-hidden="true" />

      <div className="fight-card-inner">
        {/* Main Event Header */}
        <header className="fight-card-header">
          <p className="eyebrow fight-card-eyebrow">
            FINAL ROUND // DIRECT HUMAN BOOKING — ZERO BOTS
          </p>
          <h2 id="your-fight-card-heading" className="fight-card-heading">
            ROUND ONE.{" "}
            <span className="fight-card-heading-accent">ON US.</span>
          </h2>
          <p className="fight-card-subcopy">
            One full 60-minute coached class in Champa Gali. Gloves &amp; wraps
            provided. Zero credit card, zero spam.
          </p>

          {/* 3-Step Scroll-Drawn Combat Rail */}
          <ol
            ref={stepsRailRef}
            className="fight-card-steps"
            data-drawn={stepsDrawn ? "true" : "false"}
            aria-label="Three steps to claim Round One"
          >
            <span className="fight-card-steps-track" aria-hidden="true">
              <span className="fight-card-steps-fill" />
            </span>

            {FIGHT_CARD_STEPS.map((step) => (
              <li key={step.number} className="fight-card-step">
                <span className="fight-card-step-node hud-tabular" aria-hidden="true">
                  {step.number}
                </span>
                <div className="fight-card-step-copy">
                  <span className="fight-card-step-title hud-tabular">
                    {step.title}
                  </span>
                  <span className="fight-card-step-detail">{step.detail}</span>
                </div>
              </li>
            ))}
          </ol>
        </header>

        {/* 2-Column Asymmetric Main-Event Grid */}
        <div className="fight-card-grid">
          {/* LEFT COLUMN: Live 3D-Tilting Holographic Main-Event Fight Card */}
          <div className="fight-ticket-stage">
            <div
              ref={ticketRef}
              className="fight-ticket"
              data-stamped={isSubmitted ? "true" : "false"}
              data-tilting="false"
              onPointerMove={handleTicketPointerMove}
              onPointerLeave={handleTicketPointerLeave}
              aria-label="Live preview of your Round One Fight Card pass"
            >
              {/* Crimson & Warm-Canvas Holographic Foil Sheen */}
              <div className="fight-ticket-foil" aria-hidden="true" />

              {/* Top Telemetry Header Strip */}
              <div className="fight-ticket-header">
                <span className="fight-ticket-brand hud-tabular">
                  GUTS FIGHT CLUB · CHAMPA GALI
                </span>
                <span className="fight-ticket-bout hud-tabular">
                  BOUT #001 // FREE TRIAL
                </span>
              </div>

              {/* Center Main-Event Matchup Hero */}
              <div className="fight-ticket-hero">
                <span className="fight-ticket-role hud-tabular">CHALLENGER</span>
                <p
                  className="fight-ticket-challenger"
                  data-filled={name.trim().length > 0 ? "true" : "false"}
                  aria-live="polite"
                >
                  {displayChallengerName}
                </p>

                <div className="fight-ticket-vs-row" aria-hidden="true">
                  <span className="fight-ticket-vs-line" />
                  <span className="fight-ticket-vs-badge hud-tabular">VS</span>
                  <span className="fight-ticket-vs-line" />
                </div>

                <p className="fight-ticket-opponent hud-tabular">
                  ROUND ONE · 60 MIN COACHED
                </p>
              </div>

              {/* Live Mirror Spec Grid */}
              <dl className="fight-ticket-specs">
                <div className="fight-ticket-spec-cell">
                  <dt className="fight-ticket-spec-label hud-tabular">
                    DISCIPLINE
                  </dt>
                  <dd className="fight-ticket-spec-value hud-tabular">
                    {discipline.toUpperCase()}
                  </dd>
                </div>

                <div className="fight-ticket-spec-cell">
                  <dt className="fight-ticket-spec-label hud-tabular">BATCH</dt>
                  <dd className="fight-ticket-spec-value hud-tabular">
                    {preferredTime.toUpperCase()}
                  </dd>
                </div>

                <div className="fight-ticket-spec-cell fight-ticket-spec-wide">
                  <dt className="fight-ticket-spec-label hud-tabular">
                    EXPERIENCE
                  </dt>
                  <dd className="fight-ticket-spec-value hud-tabular">
                    {experience.toUpperCase()}
                  </dd>
                </div>

                <div className="fight-ticket-spec-cell">
                  <dt className="fight-ticket-spec-label hud-tabular">
                    LOADOUT
                  </dt>
                  <dd className="fight-ticket-spec-value hud-tabular">
                    GLOVES &amp; WRAPS INCLUDED
                  </dd>
                </div>

                <div className="fight-ticket-spec-cell">
                  <dt className="fight-ticket-spec-label hud-tabular">
                    ENTRY FEE
                  </dt>
                  <dd className="fight-ticket-spec-value fight-ticket-spec-free hud-tabular">
                    ₹0 · ON US
                  </dd>
                </div>

                <div className="fight-ticket-spec-cell fight-ticket-spec-wide">
                  <dt className="fight-ticket-spec-label hud-tabular">VENUE</dt>
                  <dd className="fight-ticket-spec-value hud-tabular">
                    {GUTS_BRAND_META.shortVenue}
                  </dd>
                </div>
              </dl>

              {/* Decorative Tactical Barcode + Motto Stamp */}
              <div className="fight-ticket-footer">
                <svg
                  viewBox="0 0 240 40"
                  preserveAspectRatio="none"
                  className="fight-ticket-barcode"
                  aria-hidden="true"
                >
                  {BARCODE_BARS.map((bar) => (
                    <rect
                      key={bar.x}
                      x={bar.x}
                      y={0}
                      width={bar.w}
                      height={40}
                      fill="currentColor"
                    />
                  ))}
                </svg>

                <div className="fight-ticket-footer-meta hud-tabular">
                  <span>{GUTS_BRAND_META.ticketCode}</span>
                  <span>{GUTS_BRAND_META.tagline}</span>
                </div>
              </div>

              {/* Post-Submit Official Championship Stamp */}
              <div
                className="fight-ticket-stamp"
                data-visible={isSubmitted ? "true" : "false"}
                aria-hidden={!isSubmitted}
              >
                <span className="fight-ticket-stamp-kicker hud-tabular">
                  GUTS FIGHT CLUB // VERIFIED
                </span>
                <span className="fight-ticket-stamp-text">
                  CHALLENGE ACCEPTED
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Zero-Friction Direct Human Fight Card Builder */}
          <div className="fight-form-panel">
            <div className="fight-form-head">
              <span className="fight-form-kicker hud-tabular">
                YOUR FIGHT CARD // DIRECT WHATSAPP HANDOFF
              </span>
              {preselectedFromSection3 && (
                <span className="fight-form-locked-tag hud-tabular">
                  LOCKED FROM PROGRAMS
                </span>
              )}
            </div>

            {!isSubmitted ? (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="fight-form"
                aria-label="Claim your free Round One trial class on WhatsApp"
              >
                {/* Hidden Anti-Spam Honeypot */}
                <div className="fight-card-honeypot" aria-hidden="true">
                  <label htmlFor="fWebsite">Website</label>
                  <input
                    id="fWebsite"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {/* Name + Mobile Row */}
                <div className="fight-form-row">
                  <div className="fight-field">
                    <label htmlFor="fName" className="fight-label hud-tabular">
                      FULL NAME
                    </label>
                    <input
                      ref={nameInputRef}
                      id="fName"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="e.g. Rahul Sharma"
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? "fName-error" : undefined}
                      className="fight-input"
                    />
                    {errors.name && (
                      <p
                        id="fName-error"
                        role="alert"
                        className="fight-field-error"
                      >
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div className="fight-field">
                    <label htmlFor="fPhone" className="fight-label hud-tabular">
                      MOBILE NUMBER (WHATSAPP)
                    </label>
                    <div
                      className="fight-phone-wrap"
                      data-invalid={Boolean(errors.phone) ? "true" : "false"}
                    >
                      <span
                        className="fight-phone-prefix hud-tabular"
                        aria-hidden="true"
                      >
                        +91
                      </span>
                      <input
                        ref={phoneInputRef}
                        id="fPhone"
                        name="phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        required
                        placeholder="9876543210"
                        value={phone}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={
                          errors.phone ? "fPhone-error" : undefined
                        }
                        className="fight-input fight-phone-input hud-tabular"
                      />
                    </div>
                    {errors.phone && (
                      <p
                        id="fPhone-error"
                        role="alert"
                        className="fight-field-error"
                      >
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                {/* Discipline Quick-Select Pills */}
                <fieldset className="fight-fieldset">
                  <legend className="fight-label hud-tabular">
                    I WANT TO TRY
                  </legend>
                  <div
                    className="fight-pill-grid fight-pill-grid-discipline"
                    role="radiogroup"
                    aria-label="Choose fight discipline"
                  >
                    {FIGHT_CARD_DISCIPLINES.map((item) => {
                      const active = discipline === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-active={active ? "true" : "false"}
                          onClick={() => {
                            setDiscipline(item);
                            setPreselectedFromSection3(false);
                          }}
                          className="fight-pill hud-tabular"
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Preferred Batch Pills */}
                <fieldset className="fight-fieldset">
                  <legend className="fight-label hud-tabular">
                    PREFERRED BATCH
                  </legend>
                  <div
                    className="fight-pill-grid fight-pill-grid-two"
                    role="radiogroup"
                    aria-label="Choose preferred training batch"
                  >
                    {FIGHT_CARD_TIMES.map((slot) => {
                      const active = preferredTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-active={active ? "true" : "false"}
                          onClick={() => setPreferredTime(slot)}
                          className="fight-pill hud-tabular"
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Experience Level Pills */}
                <fieldset className="fight-fieldset">
                  <legend className="fight-label hud-tabular">
                    EXPERIENCE LEVEL
                  </legend>
                  <div
                    className="fight-pill-grid fight-pill-grid-experience"
                    role="radiogroup"
                    aria-label="Choose your current experience level"
                  >
                    {FIGHT_CARD_EXPERIENCE.map((level) => {
                      const active = experience === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-active={active ? "true" : "false"}
                          onClick={() => setExperience(level)}
                          className="fight-pill fight-pill-experience"
                        >
                          {level}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Primary Skewed Fight Red CTA */}
                <div className="fight-submit-block">
                  <button
                    type="submit"
                    className="cta-primary fight-submit-btn"
                  >
                    <MessageCircle
                      className="fight-btn-icon"
                      aria-hidden="true"
                    />
                    <span>CLAIM ROUND ONE ON WHATSAPP →</span>
                  </button>

                  <div className="fight-trust-strip hud-tabular">
                    <ShieldCheck
                      className="fight-trust-icon"
                      aria-hidden="true"
                    />
                    <span>
                      NO CREDIT CARD · GLOVES &amp; WRAPS PROVIDED · DIRECT TO
                      COACHES
                    </span>
                  </div>

                  <div className="fight-direct-call-row">
                    <span className="fight-direct-call-label">
                      Prefer talking right now?
                    </span>
                    <a
                      href={GUTS_BRAND_META.phoneHref}
                      className="fight-direct-call-link hud-tabular"
                    >
                      <Phone className="fight-trust-icon" aria-hidden="true" />
                      <span>CALL {GUTS_BRAND_META.phoneDisplay}</span>
                    </a>
                  </div>
                </div>
              </form>
            ) : (
              /* Crisp Post-Submit Direct Human Handoff Confirmation Tray */
              <div className="fight-confirm-tray" role="status" aria-live="polite">
                <div className="fight-confirm-banner">
                  <span className="fight-confirm-badge hud-tabular">
                    <Check className="fight-btn-icon" aria-hidden="true" />
                    <span>ROUND ONE LOCKED · WHATSAPP READY</span>
                  </span>
                  <h3 className="fight-confirm-title">
                    TAP SEND IN WHATSAPP TO CONFIRM WITH THE COACHES.
                  </h3>
                  <p className="fight-confirm-copy">
                    Your Fight Card message is pre-filled directly for the Guts
                    Fight Club desk ({GUTS_BRAND_META.phoneDisplay}). Our team
                    confirms exact Morning or Evening batch timings within 24
                    hours.
                  </p>
                </div>

                <pre className="fight-confirm-preview">{plainMessage}</pre>

                <div className="fight-confirm-actions">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cta-primary fight-submit-btn"
                  >
                    <span>OPEN WHATSAPP AGAIN →</span>
                    <ArrowUpRight
                      className="fight-btn-icon"
                      aria-hidden="true"
                    />
                  </a>

                  <div className="fight-confirm-secondary-grid">
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="hero-btn-secondary fight-confirm-util-btn"
                    >
                      {copiedMessage ? (
                        <>
                          <Check
                            className="fight-btn-icon"
                            aria-hidden="true"
                          />
                          <span>COPIED ✓</span>
                        </>
                      ) : (
                        <>
                          <Copy
                            className="fight-btn-icon"
                            aria-hidden="true"
                          />
                          <span>COPY MESSAGE</span>
                        </>
                      )}
                    </button>

                    <a
                      href={GUTS_BRAND_META.phoneHref}
                      className="hero-btn-secondary fight-confirm-util-btn hud-tabular"
                    >
                      <Phone className="fight-btn-icon" aria-hidden="true" />
                      <span>CALL {GUTS_BRAND_META.phoneDisplay}</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={handleEditCard}
                    className="fight-edit-btn hud-tabular"
                  >
                    <Edit3 className="fight-trust-icon" aria-hidden="true" />
                    <span>EDIT FIGHT CARD</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
