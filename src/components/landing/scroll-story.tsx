"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";

export type StoryStep = {
  title: string;
  body: string;
  /** The picture of the step, rendered on the server. */
  visual: ReactNode;
};

/**
 * "How it works" as a scroll story: an ordered list of steps, each with its
 * own picture.
 *
 * Narrow screens: stacked cards. Wide screens without JavaScript or with
 * reduced motion: the pictures stick at the top and each is covered by the
 * next as its step scrolls up (CSS only). Wide screens with motion: one
 * sticky stage on which the picture of the current step fades in.
 */
export function ScrollStory({
  steps,
  label,
  stepNumber,
}: {
  steps: readonly StoryStep[];
  /** The accessible name of the list. */
  label: string;
  /** For example "Step {number}". */
  stepNumber: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [current, setCurrent] = useState(0);
  const texts = useRef<(HTMLDivElement | null)[]>([]);
  const enhanced = !reducedMotion;

  useEffect(() => {
    if (!enhanced || typeof IntersectionObserver === "undefined") {
      return;
    }
    // The step whose text crosses the middle of the viewport is the current one.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const index = texts.current.indexOf(entry.target as HTMLDivElement);
            if (index !== -1) {
              setCurrent(index);
            }
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const text of texts.current) {
      if (text) {
        observer.observe(text);
      }
    }
    return () => observer.disconnect();
  }, [enhanced]);

  return (
    <ol aria-label={label} className="story" data-enhanced={enhanced}>
      {steps.map((step, index) => (
        <li key={step.title} className="story-step" data-current={index === current}>
          <div
            ref={(node) => {
              texts.current[index] = node;
            }}
            className="story-text"
          >
            <p className="story-number">
              <span className="sr-only">{stepNumber.replace("{number}", String(index + 1))}</span>
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            </p>
            <h3 className="story-title">{step.title}</h3>
            <p className="t-lead mt-4 max-w-[30rem]">{step.body}</p>
          </div>
          <div className="story-visual">{step.visual}</div>
        </li>
      ))}
    </ol>
  );
}
