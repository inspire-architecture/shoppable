"use client";

import { animate } from "motion";
import { type ElementType, type ReactNode, useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./use-reduced-motion";

/**
 * Section entrance: a fade and a 12px rise, once, when the element scrolls
 * into view.
 *
 * The element is rendered visible. Only after hydration, and only if it is
 * still below the fold, is it held back until it scrolls in; so it is there
 * without JavaScript, with reduced motion, and for whatever the visitor is
 * already looking at.
 */
export function Reveal({
  children,
  as: Tag = "div",
  className,
  delay = 0,
}: {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Seconds to wait once in view, to stagger neighbours. */
  delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion || typeof IntersectionObserver === "undefined") {
      return;
    }
    if (element.getBoundingClientRect().top < window.innerHeight * 0.92) {
      return;
    }

    let stop: (() => void) | undefined;
    const restore = () => {
      element.style.opacity = "";
      element.style.transform = "";
    };
    element.style.opacity = "0";
    element.style.transform = "translateY(12px)";

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        observer.disconnect();
        const controls = animate(
          element,
          { opacity: [0, 1], transform: ["translateY(12px)", "translateY(0px)"] },
          { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
        );
        stop = () => controls.stop();
        controls.then(restore, restore);
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      stop?.();
      restore();
    };
  }, [reducedMotion, delay]);

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}
