"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DESKTOP_MOTION_QUERY } from "@/lib/motion-policy";

export function ServicePillarsMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(DESKTOP_MOTION_QUERY, () => {
      const host = root.current;
      if (!host) return;
      host.dataset.sequenced = "true";
      const cleanups: (() => void)[] = [];
      host.querySelectorAll<HTMLElement>(".service-pillar").forEach(row => {
        if (row.getBoundingClientRect().top < innerHeight) return;
        const timeline = gsap.timeline({
          defaults: { duration: .65, ease: "power3.out" },
          scrollTrigger: { trigger: row, start: "top 88%", once: true },
        });
        timeline.from(row.querySelector(".service-number"), { y: 12, opacity: .25, clearProps: "transform,opacity" }, 0)
          .from(row.querySelector("h3"), { y: 18, opacity: .25, clearProps: "transform,opacity" }, .06)
          .from(row.querySelector("p"), { y: 12, opacity: .25, clearProps: "transform,opacity" }, .14)
          .from(row.querySelectorAll("li"), { y: 8, opacity: .25, stagger: .07, clearProps: "transform,opacity" }, .2)
          .from(row.querySelectorAll("li"), { "--rule-scale": 0, stagger: .07, clearProps: "--rule-scale" }, .22);
        const show = () => timeline.progress(1);
        row.addEventListener("focusin", show);
        cleanups.push(() => row.removeEventListener("focusin", show));
      });
      return () => { cleanups.forEach(cleanup => cleanup()); delete host.dataset.sequenced; };
    }, root);
    return () => media.revert();
  }, []);
  return <div ref={root} className="service-pillars">{children}</div>;
}
