"use client";

import { animate } from "motion";
import { useEffect, useRef } from "react";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { usePrefersReducedMotion } from "./use-reduced-motion";

/**
 * A price that counts up from zero, once, when it scrolls into view. The
 * markup holds the final figure; without JavaScript and with reduced motion
 * that is what is shown.
 */
export function CountUp({
  value,
  currency,
  locale,
  className,
  seconds = 1.2,
  delay = 0,
}: {
  value: number;
  currency: "GBP" | "EUR";
  locale: Locale;
  className?: string;
  seconds?: number;
  /** Seconds to wait once in view. */
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const final = formatPrice(value, currency, locale);

  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion || typeof IntersectionObserver === "undefined") {
      return;
    }
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        observer.disconnect();
        const controls = animate(0, value, {
          duration: seconds,
          delay,
          ease: "easeOut",
          onUpdate: (current) => {
            element.textContent = formatPrice(Math.round(current), currency, locale);
          },
          onComplete: () => {
            element.textContent = final;
          },
        });
        stop = () => controls.stop();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      stop?.();
      element.textContent = final;
    };
  }, [reducedMotion, value, currency, locale, final, seconds, delay]);

  return (
    <span ref={ref} className={className}>
      {final}
    </span>
  );
}
