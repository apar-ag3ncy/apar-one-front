"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { TILE_CELL, tilePitch } from "@/lib/comet";

const WAVES = 12;

// Each path fades a group of cells clipped to the live font. Start at both
// edges and vary the timing of nearby cells as the dissolve moves inward.
function tileGroups(width: number, height: number, stepX: number, stepY: number, dx: number, dy: number) {
  const paths = Array<string>(WAVES).fill("");
  for (let row = 0, y = -dy; y < height; row++, y += stepY) {
    for (let col = 0, x = -dx; x < width; col++, x += stepX) {
      const u = Math.max(0, Math.min(1, (x + stepX / 2) / width));
      const depth = 1 - Math.abs(2 * u - 1);
      const noise = ((col * 73 + row * 31 + row * col * 13) % 97) / 97;
      const wave = Math.min(WAVES - 1, Math.floor((depth * .58 + noise * .42) * WAVES));
      paths[wave] += `M${x.toFixed(3)} ${y.toFixed(3)}h${stepX}v${stepY}h-${stepX}Z`;
    }
  }
  return paths.filter(Boolean);
}

export function LogoPixelDissolve({ char, ready, inView, duration }: {
  char: string;
  ready: boolean;
  inView: RefObject<boolean>;
  duration: number;
}) {
  const overlayRef = useRef<HTMLSpanElement>(null);
  const previous = useRef(char);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = char;
    const overlay = overlayRef.current;
    const slot = overlay?.parentElement;
    if (from === char || !overlay || !slot || !ready || !inView.current || document.hidden ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !CSS.supports("clip-path", 'path("M0 0h1v1Z")') || !overlay.animate) return;

    const letters = Array.from(slot.querySelectorAll<HTMLElement>(".apar-lead-char"));
    const outgoing = letters.find(letter => letter.textContent === from);
    const incoming = letters.find(letter => letter.textContent === char);
    if (!outgoing || !incoming || !slot.offsetWidth) return;

    const canvas = slot.closest(".hero-beam")?.querySelector<HTMLCanvasElement>(".pixel-dome");
    const surface = canvas?.getBoundingClientRect();
    const ratio = canvas && surface?.width ? Math.max(1, canvas.width / surface.width) : 1;
    const grid = tilePitch(ratio);
    const compactPitch = Math.min(TILE_CELL, Math.max(2, Math.round(parseFloat(getComputedStyle(slot).fontSize) / 16)));
    const slotBox = slot.getBoundingClientRect();
    const fragment = document.createDocumentFragment();
    const motions: { slice: HTMLElement; rank: number; entering: boolean }[] = [];
    for (const letter of [outgoing, incoming]) {
      const style = getComputedStyle(letter);
      const box = letter.getBoundingClientRect();
      const width = parseFloat(style.width), height = parseFloat(style.height);
      if (!width || !height || !box.width || !box.height) return;
      const scaleX = box.width / width, scaleY = box.height / height;
      const stepX = surface ? grid.cellX / ratio / scaleX : compactPitch * 1.5;
      const stepY = surface ? grid.cellY / ratio / scaleY : compactPitch;
      const dx = surface ? ((box.left - surface.left) / scaleX) % stepX : 0;
      const dy = surface ? ((box.top - surface.top) / scaleY) % stepY : 0;
      const paths = tileGroups(width, height, stepX, stepY, dx, dy);
      const originX = (box.left - slotBox.left) / scaleX, originY = (box.top - slotBox.top) / scaleY;
      for (const [i, path] of paths.entries()) {
        const slice = document.createElement("span");
        slice.className = "apar-pixel-slice";
        slice.textContent = letter.textContent;
        Object.assign(slice.style, {
          left: originX + "px", top: originY + "px", width: style.width,
          fontFamily: style.fontFamily, fontVariationSettings: style.fontVariationSettings,
          clipPath: `path("${path}")`,
        });
        fragment.append(slice);
        motions.push({ slice, rank: i / Math.max(1, paths.length - 1), entering: letter === incoming });
      }
    }
    overlay.replaceChildren(fragment);
    slot.dataset.dissolving = "";
    // The stationary tiles reveal the actual backdrop. Leave its grid fully
    // visible between the two letters, even when the pointer lights it up.
    const fade = duration * .27;
    const spread = duration * .21;
    const animations = motions.map(({ slice, rank, entering }) =>
      slice.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: fade,
        delay: entering ? duration - fade - rank * spread : rank * spread,
        easing: "ease-in-out", direction: entering ? "reverse" : "normal", fill: "both",
      })
    );
    const clear = () => {
      overlay.replaceChildren();
      delete slot.dataset.dissolving;
    };
    let active = true;
    Promise.all(animations.map(animation => animation.finished)).then(() => { if (active) clear(); }, () => {});
    return () => {
      active = false;
      animations.forEach(animation => animation.cancel());
      clear();
    };
  }, [char, ready, inView, duration]);

  return <span ref={overlayRef} className="apar-pixel-dissolve" aria-hidden="true" />;
}
