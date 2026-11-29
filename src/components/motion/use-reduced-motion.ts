"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") {
    return () => {};
  }
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  // Where the preference cannot be read, do not animate.
  return typeof window.matchMedia === "function" ? window.matchMedia(QUERY).matches : true;
}

function getServerSnapshot(): boolean {
  return true;
}

/**
 * Whether motion should be left out. True on the server and until the page
 * has hydrated, so server-rendered markup is always the static final state,
 * and true afterwards when the visitor asks for reduced motion.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
