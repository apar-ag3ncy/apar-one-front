"use client";

import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { LogoPixelDissolve } from "./logo-pixel-dissolve";

// The leading letters share one baseline-aligned grid cell beside PĀR.
const CORE_SCRIPTS = [
  { char: "अ", family: "fit-devanagari-vf" },
  { char: "A", family: "fit-vf" },
  { char: "Ա", family: "fit-vf" },
  { char: "א", family: "fit-vf" },
] as const;

const SCRIPTS_WITH_TAMIL = [
  ...CORE_SCRIPTS,
  { char: "அ", family: '"fit-tamil-variable", "apar-fit-tamil-local"' },
] as const;

type FontState = "loading" | "latin" | "deva" | "both";
const DISSOLVE_MS = 2200;
const HOLD_MS = 1900;
const CYCLE_MS = DISSOLVE_MS + HOLD_MS;

const LogoCycle = createContext<{
  fontState: FontState;
  index: number;
  scripts: readonly { char: string; family: string }[];
  setVisibleCount: Dispatch<SetStateAction<number>>;
} | null>(null);

export function AparLogoProvider({ children }: { children: ReactNode }) {
  const [visibleCount, setVisibleCount] = useState(0);
  const anyVisible = visibleCount > 0;
  const [fontState, setFontState] = useState<FontState>("loading");
  const fontsReady = fontState === "both";
  const [index, setIndex] = useState(0);
  const nextSwapAt = useRef(0);
  const [hasTamil, setHasTamil] = useState(false);
  const scripts = hasTamil ? SCRIPTS_WITH_TAMIL : CORE_SCRIPTS;

  // Start the cycle once every glyph has its webfont.
  useEffect(() => {
    let alive = true;
    let detecting = false;
    const load = async (family: string, text: string) => {
      try {
        return (await document.fonts.load(`900 64px "${family}"`, text)).length > 0;
      } catch {
        return false;
      }
    };
    const detect = async () => {
      if (!alive || detecting || !document.fonts) return;
      detecting = true;
      // The optional Tamil webfont can arrive after the two bundled Fit faces.
      const tamil = Promise.all([
        load("fit-tamil-variable", "அ"),
        load("apar-fit-tamil-local", "அ"),
      ]);
      const [deva, latin] = await Promise.all([
        load("fit-devanagari-vf", "अPĀR"),
        load("fit-vf", "AԱאPĀR"),
      ]);
      if (alive) setFontState(latin ? (deva ? "both" : "latin") : (deva ? "deva" : "loading"));
      const tamilFaces = await tamil;
      if (alive) setHasTamil(tamilFaces.some(Boolean));
      detecting = false;
    };
    detect();
    document.fonts?.ready.then(detect);
    document.fonts?.addEventListener?.("loadingdone", detect);
    const t = setTimeout(detect, 1500);
    return () => {
      alive = false;
      clearTimeout(t);
      document.fonts?.removeEventListener?.("loadingdone", detect);
    };
  }, []);

  // Rotate on every screen size; pause offscreen, in background tabs and
  // whenever the visitor requests reduced motion (including live changes).
  useEffect(() => {
    if (!fontsReady || !anyVisible) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      if (document.documentElement.dataset.heroEntrance) {
        firstTick();
        return;
      }
      setIndex(current => (current + 1) % scripts.length);
      nextSwapAt.current = Date.now() + CYCLE_MS;
      timer = setTimeout(tick, CYCLE_MS);
    };
    // While the hero's load-in choreography runs (it flags itself on <html>),
    // hold the first swap so the lead glyph never hard-cuts mid-fade.
    const firstTick = () => {
      if (document.documentElement.dataset.heroEntrance) {
        timer = setTimeout(firstTick, 250);
        return;
      }
      timer = setTimeout(tick, Math.max(HOLD_MS, nextSwapAt.current - Date.now()));
    };
    const stop = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    const sync = () => {
      stop();
      if (!document.hidden && !reduced.matches) firstTick();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [fontsReady, anyVisible, scripts.length]);

  return <LogoCycle.Provider value={{ fontState, index, scripts, setVisibleCount }}>{children}</LogoCycle.Provider>;
}

export function AparLogo({ onDark = false, responsive = false }: { onDark?: boolean; responsive?: boolean }) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  const inView = useRef(false);
  const cycle = useContext(LogoCycle);
  if (!cycle) throw new Error("AparLogo requires AparLogoProvider");
  const { fontState, index, scripts, setVisibleCount } = cycle;
  const fontsReady = fontState === "both";

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = (next: boolean) => {
      if (next === inView.current) return;
      inView.current = next;
      setVisibleCount(count => count + (next ? 1 : -1));
    };
    const observer = new IntersectionObserver(([entry]) => update(entry.isIntersecting));
    observer.observe(element);
    return () => {
      observer.disconnect();
      update(false);
    };
  }, [setVisibleCount]);

  // Fit the complete wordmark uniformly inside the reserved mobile box
  // without shifting the Menu button.
  useEffect(() => {
    const container = containerRef.current;
    const wordmark = wordmarkRef.current;
    if (!responsive || !container || !wordmark) return;
    const fit = () => {
      const width = wordmark.scrollWidth;
      container.style.setProperty("--apar-logo-scale", String(width ? Math.min(1, 80 / width) : 1));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(wordmark);
    return () => observer.disconnect();
  }, [responsive]);

  const current = fontState === "latin" ? CORE_SCRIPTS[1] : fontState === "deva" ? CORE_SCRIPTS[0] : scripts[index % scripts.length];

  return (
    <span ref={containerRef} className={`apar-logo${responsive ? " apar-logo-responsive" : ""}${onDark ? " on-dark" : ""}`} data-fonts-ready={fontsReady ? "true" : undefined} data-font-state={fontState} aria-label="APAR" role="img">
      <span ref={wordmarkRef} className="apar-logo-inner" aria-hidden="true">
        <span className="apar-lead-wrap" dir="ltr">
          {scripts.map((s) => {
            const visible = s === current;
            return (
              <span
                key={s.char}
                className="apar-lead-char"
                style={{
                  fontFamily: s.family,
                  opacity: visible ? 1 : 0,
                  visibility: visible ? "visible" : "hidden",
                }}
              >
                {s.char}
              </span>
            );
          })}
          <LogoPixelDissolve char={current.char} ready={fontsReady} inView={inView} duration={DISSOLVE_MS} />
        </span>
        <span className="apar-par-text">PĀR</span>
      </span>
    </span>
  );
}
