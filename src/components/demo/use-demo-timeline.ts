"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DemoFrame, DemoStep } from "./demo-script";

export type DemoTimeline = {
  /** The step on show. */
  step: DemoStep;
  /**
   * False while the timeline is off (reduced motion, before hydration, before
   * the demo has been on screen). The demo then shows a still: the last step,
   * or the one picked with `jumpTo`.
   */
  active: boolean;
  /** Whether the visitor has paused the loop. */
  paused: boolean;
  /** Whether time is passing: active, on screen and not paused. */
  running: boolean;
  /** Goes up with every change of step; a key for effects that restart with a step. */
  run: number;
  togglePaused: () => void;
  jumpTo: (step: DemoStep) => void;
};

/**
 * Plays the frames of the demo one after the other and starts over after the
 * last. It only runs while `enabled` and `inView` are true, and does not
 * start before the demo has been `seen`. Pausing keeps the time already
 * spent in the current step.
 */
export function useDemoTimeline(
  frames: readonly DemoFrame[],
  { enabled, inView, seen }: { enabled: boolean; inView: boolean; seen: boolean },
): DemoTimeline {
  const last = frames.length - 1;
  // `index` is only read while active, so the loop starts at the first step.
  const [position, setPosition] = useState({ index: 0, run: 0 });
  // The still shown while the timeline is off.
  const [still, setStill] = useState(last);
  const [paused, setPaused] = useState(false);
  // Time already spent in the step of run `run`, kept across a pause.
  const spent = useRef({ run: 0, ms: 0 });

  const active = enabled && seen;
  const running = active && inView && !paused;
  const index = active ? position.index : still;

  useEffect(() => {
    if (!running) {
      return;
    }
    const frame = frames[position.index];
    const already = spent.current.run === position.run ? spent.current.ms : 0;
    const startedAt = Date.now() - already;
    const timer = window.setTimeout(
      () => {
        setPosition((current) => ({
          index: (current.index + 1) % frames.length,
          run: current.run + 1,
        }));
      },
      Math.max(0, frame.duration - already),
    );
    return () => {
      window.clearTimeout(timer);
      spent.current = {
        run: position.run,
        ms: Math.min(frame.duration, Date.now() - startedAt),
      };
    };
  }, [running, position, frames]);

  const togglePaused = useCallback(() => setPaused((value) => !value), []);

  const jumpTo = useCallback(
    (step: DemoStep) => {
      const target = frames.findIndex((frame) => frame.step === step);
      if (target === -1) {
        return;
      }
      setStill(target);
      // The step that is playing keeps playing: its animations cannot be
      // started again, so its clock is not either.
      setPosition((current) =>
        active && current.index === target ? current : { index: target, run: current.run + 1 },
      );
    },
    [frames, active],
  );

  return {
    step: frames[index].step,
    active,
    paused,
    running,
    run: position.run,
    togglePaused,
    jumpTo,
  };
}
