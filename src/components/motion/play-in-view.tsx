"use client";

import type { ReactNode } from "react";
import { useInView } from "./use-in-view";
import { usePageVisible } from "./use-page-visible";
import { usePrefersReducedMotion } from "./use-reduced-motion";

/**
 * Wraps a looping CSS illustration. The loop is written against
 * `[data-play="true"]`, which is only set while the wrapper is on screen, the
 * tab is visible and motion is allowed. Otherwise the illustration is its
 * still, finished picture.
 */
export function PlayInView({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const pageVisible = usePageVisible();
  const [ref, { inView }] = useInView<HTMLDivElement>("-5% 0px");

  return (
    <div ref={ref} className={className} data-play={!reducedMotion && pageVisible && inView}>
      {children}
    </div>
  );
}
