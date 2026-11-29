"use client";

import { type PointerEvent, type ReactNode, useRef } from "react";
import { usePrefersReducedMotion } from "./use-reduced-motion";

/**
 * Tilts its content a few degrees towards the mouse pointer. Nothing happens
 * for touch, for the keyboard or with reduced motion.
 */
export function TiltCard({
  children,
  className,
  max = 3,
}: {
  children: ReactNode;
  className?: string;
  /** The largest tilt, in degrees. DESIGN.md allows up to 4. */
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const element = ref.current;
    if (!element || reducedMotion || event.pointerType !== "mouse") {
      return;
    }
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    element.style.transform = `perspective(900px) rotateX(${(-y * 2 * max).toFixed(2)}deg) rotateY(${(x * 2 * max).toFixed(2)}deg)`;
  }

  function onPointerLeave() {
    if (ref.current) {
      ref.current.style.transform = "";
    }
  }

  return (
    <div
      ref={ref}
      className={className ? `tilt ${className}` : "tilt"}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </div>
  );
}
