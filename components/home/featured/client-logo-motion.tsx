"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DESKTOP_MOTION_QUERY } from "@/lib/motion-policy";

export function ClientLogoMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(DESKTOP_MOTION_QUERY, () => {
      const host = root.current;
      if (!host) return;
      let visible = false;
      const rows = Array.from(host.querySelectorAll<HTMLElement>(".flow-logo-track")).map((track, index) => {
        const row = track.parentElement!;
        const tween = gsap.fromTo(track, { xPercent: index === 1 ? -100 / 3 : 0 }, {
          xPercent: index === 1 ? 0 : -100 / 3, duration: [42, 48, 38][index],
          repeat: -1, ease: "none", paused: true,
        });
        gsap.set(track, { animation: "none" });
        let hovered = false;
        const sync = () => tween.paused(!visible || document.hidden || hovered || row.contains(document.activeElement));
        const enter = () => { hovered = true; sync(); };
        const leave = () => { hovered = false; sync(); };
        row.addEventListener("pointerenter", enter);
        row.addEventListener("pointerleave", leave);
        row.addEventListener("focusin", sync);
        row.addEventListener("focusout", sync);
        document.addEventListener("visibilitychange", sync);
        const speed = gsap.quickTo(tween, "timeScale", { duration: .65, ease: "power2.out" });
        return { sync, speed, cleanup: () => {
          row.removeEventListener("pointerenter", enter);
          row.removeEventListener("pointerleave", leave);
          row.removeEventListener("focusin", sync);
          row.removeEventListener("focusout", sync);
          document.removeEventListener("visibilitychange", sync);
        } };
      });
      const settle = gsap.delayedCall(.16, () => rows.forEach(row => row.speed(1))).pause();
      ScrollTrigger.create({
        trigger: host, start: "top bottom", end: "bottom top",
        onUpdate: self => {
          if (!self.isActive) return;
          const speed = 1 + Math.min(1.8, Math.abs(self.getVelocity()) / 1800);
          rows.forEach(row => row.speed(speed));
          settle.restart(true);
        },
      });
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        rows.forEach(row => row.sync());
      });
      observer.observe(host);
      return () => { observer.disconnect(); rows.forEach(row => row.cleanup()); };
    }, root);
    return () => media.revert();
  }, []);
  return <div ref={root} className="flow-logo-rows">{children}</div>;
}
