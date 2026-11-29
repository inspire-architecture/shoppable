"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

function observerMissing(): boolean {
  return typeof window !== "undefined" && typeof IntersectionObserver === "undefined";
}

/**
 * Whether the element is in the viewport (`inView`) and whether it has ever
 * been (`seen`). `margin` shrinks or grows the viewport the way the
 * IntersectionObserver `rootMargin` does. Where the observer does not exist
 * the element counts as in view.
 */
export function useInView<T extends Element>(
  margin = "0px",
): [RefObject<T | null>, { inView: boolean; seen: boolean }] {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(observerMissing);
  const [seen, setSeen] = useState(observerMissing);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) {
          return;
        }
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          setSeen(true);
        }
      },
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [margin]);

  return [ref, { inView, seen }];
}
