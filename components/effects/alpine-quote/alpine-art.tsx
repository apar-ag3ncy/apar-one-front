'use client';

import { scroll } from 'motion';
import { useEffect, useRef } from 'react';
import type { createAlpineScene } from './scene';

const clamp = (p: number) => Math.max(0, Math.min(1, p));

export function AlpineArt() {
  const artwork = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = artwork.current!;
    const stage = el.parentElement!, section = stage.parentElement!;
    const canvas = el.querySelector('canvas')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let scene: Awaited<ReturnType<typeof createAlpineScene>> | undefined;
    let loading = false, disposed = false, intersecting = false, lost = false, failed = false;
    let frame = 0, last = 0, elapsed = 0, progress = 0, target = 0, tail = 0;
    let inset = 0, scrollLength = 1, previousPaint = NaN;
    const active = () => intersecting && !document.hidden && !reduced.matches && !lost && !disposed && !failed;
    function measure() {
      target = clamp((inset - section.getBoundingClientRect().top) / scrollLength);
    }
    function resize() {
      inset = parseFloat(getComputedStyle(stage).top) || 0;
      scrollLength = Math.max(1, section.offsetHeight - stage.offsetHeight);
      measure();
      scene?.resize(el.clientWidth, el.clientHeight);
    }
    function draw(now: number) {
      frame = 0;
      if (!scene || !active()) return;
      const delta = (now - last) / 1000;
      if (!last || delta >= .032) {
        const dt = last ? Math.min(delta, .10) : 0;
        const lag = target - progress;
        const gust = Math.min(1, Math.abs(lag) * 8);
        progress = Math.abs(lag) < .00005 ? target : progress + lag * (1 - Math.exp(-dt * 8));
        elapsed += dt * (1 + 1.8 * gust);
        // Scroll scrubs the shot; on the last stretch the walker can keep going.
        if (progress > .94) tail += dt * clamp((progress - .94) / .06);
        if (progress <= .82) tail = 0;
        scene.draw(elapsed, progress, gust, tail * clamp((progress - .82) / .12));
        if (progress !== previousPaint) {
          const title = clamp(1 - (progress - .03) / .18);
          stage.style.setProperty('--quote-visibility', String(title * title * (3 - 2 * title)));
          stage.style.setProperty('--quote-drift', String((title - 1) * 3.5) + 'vw');
          stage.style.setProperty('--ascent-edge', String(Math.max(title, clamp((progress - .91) / .09))));
          previousPaint = progress;
        }
        if (!el.hasAttribute('data-painted')) el.dataset.painted = '';
        last = now;
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame); last = 0;
      section.toggleAttribute('data-ascent-static', failed || lost || reduced.matches);
      if (!active()) {
        if (failed || lost || reduced.matches) {
          delete el.dataset.painted;
          stage.style.removeProperty('--quote-visibility'); stage.style.removeProperty('--quote-drift');
          stage.style.removeProperty('--ascent-edge'); previousPaint = NaN;
        }
        return;
      }
      measure(); progress = target;
      if (scene) { frame = requestAnimationFrame(draw); return; }
      if (loading) return;
      loading = true;
      import('./scene').then(async mod => {
        if (disposed || reduced.matches) return;
        const loaded = await mod.createAlpineScene(canvas);
        if (disposed) { loaded.dispose(); return; }
        scene = loaded; resize(); sync();
      }).catch(() => { if (!disposed) { failed = true; sync(); } }).finally(() => { loading = false; });
    }
    function lose(e: Event) { e.preventDefault(); lost = true; sync(); }
    function restore() { lost = false; sync(); resize(); }
    const visible = new IntersectionObserver(([entry]) => { intersecting = entry.isIntersecting; sync(); });
    const bounds = new ResizeObserver(resize);
    bounds.observe(el); bounds.observe(section); visible.observe(stage);
    const stopScroll = scroll(measure, { target: section, offset: ['start end', 'end start'] });
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    canvas.addEventListener('webglcontextlost', lose);
    canvas.addEventListener('webglcontextrestored', restore);
    return () => {
      disposed = true; cancelAnimationFrame(frame);
      stopScroll(); bounds.disconnect(); visible.disconnect();
      reduced.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', lose); canvas.removeEventListener('webglcontextrestored', restore);
      scene?.dispose(); delete el.dataset.painted;
      section.removeAttribute('data-ascent-static');
      stage.style.removeProperty('--quote-visibility'); stage.style.removeProperty('--quote-drift');
      stage.style.removeProperty('--ascent-edge');
    };
  }, []);
  return <div className="alpine-art" ref={artwork} aria-hidden="true"><canvas /></div>;
}
