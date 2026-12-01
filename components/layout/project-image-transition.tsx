"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { getLenis } from "@/lib/scroll-state";

export interface ProjectImage {
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  position: string;
  radius: string;
}

export function ProjectImageTransition({ image, reveal, onCovered, onComplete }: {
  image: ProjectImage; reveal: boolean; onCovered: () => void; onComplete: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const destination = useRef<HTMLImageElement>(null);
  const callbacks = useRef({ onCovered, onComplete });
  const covered = useRef(false);
  useEffect(() => { callbacks.current = { onCovered, onComplete }; }, [onCovered, onComplete]);

  useEffect(() => {
    gsap.registerPlugin(Flip);
    const html = document.documentElement;
    const overflow = html.style.overflow;
    const gutter = html.style.scrollbarGutter;
    const lenis = getLenis();
    const wasStopped = lenis?.isStopped;
    html.style.scrollbarGutter = "stable";
    html.style.overflow = "hidden";
    lenis?.stop();
    const resize = () => {
      if (!covered.current) callbacks.current.onCovered();
      callbacks.current.onComplete();
    };
    window.addEventListener("resize", resize);
    const ctx = gsap.context(() => {
      gsap.to(".project-transition-backdrop", {
        opacity: 1, duration: .24, ease: "power2.out",
        onComplete: () => { covered.current = true; callbacks.current.onCovered(); },
      });
    }, root);
    return () => {
      ctx.revert();
      window.removeEventListener("resize", resize);
      html.style.overflow = overflow;
      html.style.scrollbarGutter = gutter;
      if (!wasStopped) getLenis()?.start();
    };
  }, []);

  useEffect(() => {
    if (!reveal) return;
    const host = root.current;
    const panel = frame.current;
    const targetImage = destination.current;
    if (!host || !panel || !targetImage) return;
    let disposed = false;
    let animation: gsap.core.Timeline | undefined;
    let arrival: gsap.core.Timeline | undefined;
    let raf = 0;
    const complete = () => {
      delete document.documentElement.dataset.projectTransition;
      callbacks.current.onComplete();
    };
    const arrive = async () => {
      const figure = document.querySelector<HTMLElement>(".case-hero-fig .img-slot");
      const photo = figure?.querySelector<HTMLImageElement>(".photo-slot-img");
      if (!figure || !photo) { complete(); return; }
      targetImage.src = photo.currentSrc || photo.src;
      targetImage.style.objectPosition = getComputedStyle(photo).objectPosition;
      // Decode underneath the selected photograph, with a finite wait for slow assets.
      await Promise.race([targetImage.decode().catch(() => {}), new Promise(resolve => {
        const timeout = window.setTimeout(resolve, 900);
        cancelDecode = () => { window.clearTimeout(timeout); resolve(undefined); };
      })]);
      if (disposed) return;
      cancelDecode();
      raf = requestAnimationFrame(() => {
        if (disposed) return;
        const rect = figure.getBoundingClientRect();
        const state = Flip.getState(panel);
        gsap.set(panel, { left: rect.left, top: rect.top, width: rect.width, height: rect.height, borderRadius: getComputedStyle(figure).borderRadius });
        animation = gsap.timeline();
        animation.add(Flip.from(state, { duration: .68, ease: "power3.inOut" }), 0);
        if (targetImage.naturalWidth) {
          animation.to(targetImage, { opacity: 1, duration: .3, ease: "power2.out" }, .28);
        }
        animation.to(host.querySelector(".project-transition-backdrop"), { opacity: 0, duration: .28 }, .45);
        animation.call(() => {
          const copy = document.querySelector<HTMLElement>(".case-hero-copy");
          delete document.documentElement.dataset.projectTransition;
          if (copy) arrival = gsap.timeline().fromTo(copy, { opacity: 0, y: 16 }, {
            opacity: 1, y: 0, duration: .55, ease: "power3.out", clearProps: "opacity,transform",
          });
        }, [], .68);
        animation.to(panel, { opacity: 0, duration: .16 }, .68);
        animation.call(complete, [], 1.24);
      });
    };
    let cancelDecode = () => {};
    void arrive();
    return () => {
      disposed = true;
      cancelDecode();
      cancelAnimationFrame(raf);
      animation?.kill();
      // Arrival belongs to the case page after the temporary layer is removed.
      arrival?.progress(1).kill();
    };
  }, [reveal]);

  return <div ref={root} className="project-transition" aria-hidden="true">
    <div className="project-transition-backdrop" />
    <div ref={frame} className="project-transition-frame" style={{
      left: image.x, top: image.y, width: image.width, height: image.height, borderRadius: image.radius,
    }}>
      {/* The selected artwork stays decoded while the destination route loads. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.src} alt="" style={{ objectPosition: image.position }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={destination} className="project-transition-destination" alt="" />
    </div>
  </div>;
}
