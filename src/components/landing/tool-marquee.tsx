"use client";

import Link from "next/link";
import { type FocusEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useInView } from "@/components/motion/use-in-view";
import { usePageVisible } from "@/components/motion/use-page-visible";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { Chip } from "@/components/ui/chip";
import { ArrowLeftIcon, ArrowRightIcon, PauseIcon, PlayIcon } from "@/components/ui/icons";

export type MarqueeTool = {
  slug: string;
  name: string;
  summary: string;
  /** The name of the tool's group, already translated. */
  group: string;
  /** The tool's page, when tool pages exist. */
  href: string | null;
};

/** How fast the row drifts, in pixels per second. */
const SPEED = 28;

const noop = () => {};
const subscribeNever = () => noop;

/**
 * The row of tool cards. With motion it drifts slowly to the left, without
 * end, and stops while the pointer is over it, while something in it has
 * focus, when its pause button is pressed and when it is off screen. The
 * arrow buttons move it by one card.
 *
 * Without JavaScript or with reduced motion it is a plain row that scrolls
 * sideways; the arrows then scroll it.
 */
export function ToolMarquee({
  tools,
  labels,
}: {
  tools: readonly MarqueeTool[];
  labels: { list: string; pause: string; previous: string; next: string };
}) {
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  const reducedMotion = usePrefersReducedMotion();
  const pageVisible = usePageVisible();
  const [viewRef, { inView }] = useInView<HTMLDivElement>();
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);

  const animated = !reducedMotion;
  const drifting = animated && inView && pageVisible && !paused && !held;

  // Position and pending arrow steps live outside React: one frame, one write.
  const motion = useRef({ x: 0, pending: 0, drifting: false });
  useEffect(() => {
    motion.current.drifting = drifting;
  }, [drifting]);

  useEffect(() => {
    const track = trackRef.current;
    if (!animated || !track) {
      return;
    }
    const state = motion.current;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      let dx = state.drifting ? -SPEED * seconds : 0;
      if (state.pending !== 0) {
        const step =
          Math.abs(state.pending) < 0.5 ? state.pending : state.pending * Math.min(1, seconds * 9);
        state.pending -= step;
        dx += step;
      }
      if (dx !== 0) {
        // The track holds the cards twice; half its width is one full turn.
        const turn = track.scrollWidth / 2;
        let x = state.x + dx;
        if (turn > 0) {
          x = ((x % turn) - turn) % turn;
        }
        state.x = x;
        track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      track.style.transform = "";
      state.x = 0;
      state.pending = 0;
    };
  }, [animated]);

  const move = useCallback(
    (direction: 1 | -1) => {
      const track = trackRef.current;
      const card = track?.querySelector<HTMLElement>(".tool-card");
      if (!track || !card) {
        return;
      }
      const list = card.closest<HTMLElement>(".marquee-list");
      const gap = list ? parseFloat(getComputedStyle(list).columnGap) || 0 : 0;
      const step = card.offsetWidth + gap;
      if (animated) {
        motion.current.pending -= direction * step;
      } else {
        viewRef.current?.scrollBy({ left: direction * step });
      }
    },
    [animated, viewRef],
  );

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setHeld(false);
    }
  };

  const card = (tool: MarqueeTool, index: number) => (
    <>
      <span className="flex items-start justify-between gap-3">
        <Chip>{tool.group}</Chip>
        <span aria-hidden="true" className="t-figure text-[0.8125rem] text-faint">
          {String(index + 1).padStart(2, "0")}
        </span>
      </span>
      <span className="mt-auto block">
        <span className="t-h3 block">{tool.name}</span>
        <span className="t-small mt-2 block text-muted">{tool.summary}</span>
      </span>
    </>
  );

  const list = (copy: boolean) => (
    <ul
      aria-label={copy ? undefined : labels.list}
      aria-hidden={copy ? true : undefined}
      className="marquee-list"
    >
      {tools.map((tool, index) => (
        <li key={tool.slug}>
          {tool.href ? (
            <Link href={tool.href} className="tool-card tool-card-link" tabIndex={copy ? -1 : undefined}>
              {card(tool, index)}
            </Link>
          ) : (
            <div className="tool-card">{card(tool, index)}</div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="mt-10 lg:mt-14">
      <div
        ref={viewRef}
        className="marquee"
        data-animated={animated}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={onBlur}
      >
        <div ref={trackRef} className="marquee-track">
          {list(false)}
          {animated ? list(true) : null}
        </div>
      </div>

      <div className="container-page mt-6 flex items-center justify-end gap-2">
        {animated ? (
          <button
            type="button"
            className="icon-btn mr-auto"
            aria-label={labels.pause}
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
        ) : null}
        <button
          type="button"
          className="icon-btn"
          aria-label={labels.previous}
          disabled={!hydrated}
          onClick={() => move(-1)}
        >
          <ArrowLeftIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={labels.next}
          disabled={!hydrated}
          onClick={() => move(1)}
        >
          <ArrowRightIcon />
        </button>
      </div>
    </div>
  );
}
