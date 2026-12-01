"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { DESKTOP_MOTION_QUERY } from "@/lib/motion-policy";

/** Animate within the settled slide; native scrolling owns the gallery itself. */
export function useStoryMotion(deck: RefObject<HTMLDivElement | null>, track: RefObject<HTMLDivElement | null>, active: number) {
  useLayoutEffect(() => {
    const counter = deck.current?.querySelector(".tc-count-current");
    if (!counter) return;
    const media = gsap.matchMedia();
    media.add(DESKTOP_MOTION_QUERY, () => {
      gsap.fromTo(counter, { yPercent: 100 }, {
        yPercent: 0, duration: .4, ease: "power2.out", clearProps: "transform",
      });
    }, deck);
    return () => media.revert();
  }, [active, deck]);

  useEffect(() => {
    const host = deck.current;
    const gallery = track.current;
    const card = gallery?.children[active] as HTMLElement | undefined;
    if (!host || !gallery || !card) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion:no-preference)", () => {
      let visible = false;
      let played = false;
      let timer = 0;
      let animation: gsap.core.Timeline | undefined;
      const settle = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (!visible || played || gallery.dataset.dragging || document.hidden) return;
          const offset = card.offsetLeft - (gallery.firstElementChild as HTMLElement).offsetLeft;
          if (Math.abs(gallery.scrollLeft - offset) > 2) return;
          played = true;
          animation = gsap.timeline({ defaults: { ease: "power2.out" } });
          const image = card.querySelector(".tc-hero .img-slot");
          if (image) animation.fromTo(image, { opacity: .75 }, { opacity: 1, duration: .4, clearProps: "opacity" }, 0);
          if (matchMedia(DESKTOP_MOTION_QUERY).matches) {
            animation.fromTo(card.querySelectorAll(".tc-copy blockquote,.tc-by"), { y: 10, opacity: .35 }, {
              y: 0, opacity: 1, duration: .45, stagger: .07, clearProps: "transform,opacity",
            }, .1);
          }
        }, 130);
      };
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) settle();
      }, { threshold: .2 });
      observer.observe(gallery);
      gallery.addEventListener("scroll", settle, { passive: true });
      settle();
      return () => {
        window.clearTimeout(timer);
        observer.disconnect();
        gallery.removeEventListener("scroll", settle);
        animation?.revert();
      };
    }, host);
    return () => media.revert();
  }, [active, deck, track]);
}
