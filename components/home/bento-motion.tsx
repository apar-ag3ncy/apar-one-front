"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DESKTOP_MOTION_QUERY } from "@/lib/motion-policy";

/** The collage keeps its grid; only the photographs travel inside their crops. */
export function BentoMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(DESKTOP_MOTION_QUERY, () => {
      const grid = root.current;
      if (!grid) return;
      grid.dataset.motionReady = "true";
      const cleanups: (() => void)[] = [];
      const tiles = Array.from(grid.querySelectorAll<HTMLElement>(".home-bento-tile"));
      if (grid.getBoundingClientRect().top >= window.innerHeight) {
        const bounds = grid.getBoundingClientRect();
        const offsets = tiles.map(tile => {
          const box = tile.getBoundingClientRect();
          return { x: (bounds.left + bounds.width / 2 - box.left - box.width / 2) * .075,
            y: (bounds.top + bounds.height / 2 - box.top - box.height / 2) * .075 };
        });
        const assembly = gsap.from(tiles, {
          x: i => offsets[i].x, y: i => offsets[i].y, scale: .965, opacity: .2,
          duration: .7, stagger: { amount: .18, from: "center", grid: "auto" },
          ease: "power3.out", clearProps: "transform,opacity",
          scrollTrigger: { trigger: grid, start: "top 88%", once: true },
        });
        const show = () => assembly.progress(1);
        grid.addEventListener("focusin", show);
        cleanups.push(() => grid.removeEventListener("focusin", show));
      }
      for (const tile of grid.querySelectorAll<HTMLElement>(".home-bento-tile")) {
        const image = tile.querySelector("img");
        if (!image) continue;
        gsap.set(image, { scale: 1.1 });
        gsap.fromTo(image, { yPercent: -3 }, {
          yPercent: 3, ease: "none",
          scrollTrigger: { trigger: tile, start: "top bottom", end: "bottom top", scrub: .3 },
        });
        const zoom = gsap.quickTo(image, "scale", { duration: .9, ease: "power3.out" });
        let over = false, focused = false;
        const enter = () => { over = true; zoom(1.13); };
        const leave = () => { over = false; if (!focused) zoom(1.1); };
        const focus = () => { focused = true; zoom(1.13); };
        const blur = () => { focused = false; if (!over) zoom(1.1); };
        tile.addEventListener("pointerenter", enter); tile.addEventListener("pointerleave", leave);
        tile.addEventListener("focusin", focus); tile.addEventListener("focusout", blur);
        cleanups.push(() => {
          tile.removeEventListener("pointerenter", enter); tile.removeEventListener("pointerleave", leave);
          tile.removeEventListener("focusin", focus); tile.removeEventListener("focusout", blur);
        });
      }
      return () => { cleanups.forEach(cleanup => cleanup()); delete grid.dataset.motionReady; };
    }, root);
    media.add("(max-width:900px) and (prefers-reduced-motion:no-preference), (hover:none) and (pointer:coarse) and (prefers-reduced-motion:no-preference)", () => {
      root.current?.querySelectorAll(".home-bento-tile img").forEach(image => {
        if (image.getBoundingClientRect().top < innerHeight) return;
        gsap.from(image, { opacity: .65, duration: .35, clearProps: "opacity",
          scrollTrigger: { trigger: image, start: "top 95%", once: true } });
      });
    }, root);
    return () => media.revert();
  }, []);
  return <div ref={root} className="home-bento-grid">{children}</div>;
}
