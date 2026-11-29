"use client";

import { animate } from "motion";
import Image from "next/image";
import {
  type CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { type Design, designTotal, lineTotal } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { useInView } from "../motion/use-in-view";
import { usePageVisible } from "../motion/use-page-visible";
import { usePrefersReducedMotion } from "../motion/use-reduced-motion";
import { Chip } from "../ui/chip";
import {
  ArrowUpRightIcon,
  BrandMark,
  CheckIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
} from "../ui/icons";
import {
  buildDemoScript,
  type DemoStep,
  SHOP_FIRST_ROW_MS,
  SHOP_ROW_GAP_MS,
  shopRowDelay,
} from "./demo-script";
import { hotspotsFor } from "./hotspots";
import { useDemoTimeline } from "./use-demo-timeline";

type Labels = Dictionary["demo"];

/** Replaces "{name}" in a dictionary string with a value. */
function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

function vars(values: Record<`--${string}`, string | number>): CSSProperties {
  return values as CSSProperties;
}

const noop = () => {};
const subscribeNever = () => noop;

/** False on the server and while hydrating, true afterwards. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

/** Where the budget control stands before it is set, as a share of the budget. */
const BUDGET_START = 0.45;

/**
 * The animated product demo: one looping scene in a frame that looks like
 * the workspace. A photo is uploaded, a brief is set, the room is rendered,
 * and the pieces are listed with prices.
 *
 * The markup is always the finished scene (the render and the full list);
 * the stylesheet hides and brings in parts according to `data-step`, and only
 * while `data-active` is true. Without JavaScript, with reduced motion and
 * until the frame is on screen, nothing moves and nothing is hidden.
 */
export function ProductDemo({
  design,
  locale,
  labels,
  thumbs,
}: {
  design: Design;
  locale: Locale;
  labels: Labels;
  /** A packshot per item, in the order of the items; null for none. */
  thumbs?: readonly (string | null)[];
}) {
  const script = useMemo(() => buildDemoScript(design), [design]);
  const hotspots = useMemo(() => hotspotsFor(design), [design]);
  const total = designTotal(design);

  const hydrated = useHydrated();
  const reducedMotion = usePrefersReducedMotion();
  const pageVisible = usePageVisible();
  const [frameRef, view] = useInView<HTMLDivElement>("-12% 0px -12% 0px");
  const timeline = useDemoTimeline(script.frames, {
    enabled: !reducedMotion,
    inView: view.inView && pageVisible,
    seen: view.seen,
  });
  const { step, active, running } = timeline;
  const currentIndex = script.frames.findIndex((frame) => frame.step === step);

  const price = (amount: number) => formatPrice(amount, design.currency, locale);
  const totalText = price(total.amount);
  const budgetText = price(script.budget);

  // The two figures that count: the budget in the brief and the total of the
  // list. Their final text is in the markup; while the timeline is active the
  // text is written directly, so React does not render on every frame.
  const budgetRef = useRef<HTMLSpanElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const budgetNode = budgetRef.current;
    const totalNode = totalRef.current;
    if (!budgetNode || !totalNode) {
      return;
    }
    const whole = (amount: number) =>
      formatPrice(Math.round(amount), design.currency, locale);
    const budgetStart = Math.round((script.budget * BUDGET_START) / 50) * 50;

    budgetNode.textContent = step === "upload" ? whole(budgetStart) : budgetText;
    totalNode.textContent = totalText;
    if (!active) {
      return;
    }

    const stops: (() => void)[] = [];
    const later = (delay: number, run: () => void) => {
      const timer = window.setTimeout(run, delay);
      stops.push(() => window.clearTimeout(timer));
    };
    const count = (
      node: HTMLElement,
      from: number,
      to: number,
      seconds: number,
      text: (value: number) => string,
    ) => {
      const controls = animate(from, to, {
        duration: seconds,
        ease: "easeOut",
        onUpdate: (value) => {
          node.textContent = text(value);
        },
        onComplete: () => {
          node.textContent = text(to);
        },
      });
      stops.push(() => controls.stop());
    };

    if (step === "brief") {
      budgetNode.textContent = whole(budgetStart);
      later(1300, () =>
        count(budgetNode, budgetStart, script.budget, 1.2, (value) =>
          whole(Math.round(value / 10) * 10),
        ),
      );
    }
    if (step === "shop") {
      // The total grows by one line each time a row comes in.
      totalNode.textContent = whole(0);
      let sum = 0;
      design.items.forEach((item, index) => {
        const from = sum;
        sum += lineTotal(item) ?? 0;
        const to = sum;
        const isLast = index === design.items.length - 1;
        later(shopRowDelay(index), () =>
          count(totalNode, from, to, 0.5, (value) =>
            isLast && value === to ? totalText : whole(value),
          ),
        );
      });
    }

    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [active, step, timeline.run, design, locale, script.budget, budgetText, totalText]);

  const styleOptions = useMemo(() => {
    const others = labels.styleOptions.filter((name) => name !== design.style).slice(0, 3);
    return [others[0], design.style, ...others.slice(1)].filter((name) => name !== undefined);
  }, [labels.styleOptions, design.style]);

  return (
    <figure
      className="demo"
      aria-label={labels.title}
      data-step={step}
      data-active={active}
      data-running={running}
      data-dense={design.items.length > 5}
      style={vars({
        "--rows": Math.min(design.items.length, 8),
        "--row-first": `${SHOP_FIRST_ROW_MS}ms`,
        "--row-gap": `${SHOP_ROW_GAP_MS}ms`,
      })}
    >
      <div ref={frameRef} className="demo-frame">
        <div className="demo-bar">
          <BrandMark width={20} height={20} className="shrink-0" />
          <p className="demo-bar-title">{design.title}</p>
          <p className="demo-bar-meta">
            {design.roomType} · {design.style}
          </p>
          <Chip tone="solid" className="ml-auto shrink-0">
            {labels.example}
          </Chip>
        </div>

        <div className="demo-body">
          <div className="demo-canvas">
            <div className="demo-drop" aria-hidden="true">
              <PlusIcon />
              <span>{labels.dropHint}</span>
            </div>

            <div className="demo-photo demo-before">
              <Image
                src={design.beforeImage}
                alt={`${design.title}, ${labels.beforeAlt}`}
                width={1024}
                height={768}
                sizes="(min-width: 1280px) 820px, (min-width: 900px) 62vw, 100vw"
                loading="eager"
              />
            </div>
            <div className="demo-sweep" aria-hidden="true" />
            <div className="demo-photo demo-after">
              <div className="demo-after-inner">
                <Image
                  src={design.afterImage}
                  alt={`${design.title}, ${labels.afterAlt}`}
                  width={1600}
                  height={1200}
                  sizes="(min-width: 1280px) 820px, (min-width: 900px) 62vw, 100vw"
                  priority
                />
              </div>
            </div>
            <div className="demo-edge" aria-hidden="true" />

            <span className="chip demo-tag demo-tag-photo" aria-hidden="true">
              {labels.yourPhoto}
            </span>
            <span className="chip demo-tag demo-tag-render">{labels.render}</span>
            <span className="chip demo-status demo-uploaded" aria-hidden="true">
              <CheckIcon width={14} height={14} />
              {labels.uploaded}
            </span>
            <span className="chip demo-status demo-rendering" aria-hidden="true">
              <span className="demo-dot" />
              {labels.rendering}
            </span>

            <ol className="demo-hotspots" aria-hidden="true">
              {hotspots.map((spot, index) => (
                <li
                  key={index}
                  className="demo-hotspot"
                  style={{
                    left: `${spot.x}%`,
                    top: `${spot.y}%`,
                    ...vars({ "--delay": `${shopRowDelay(index)}ms` }),
                  }}
                >
                  <span>{index + 1}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="demo-panel">
            <div className="demo-list">
              <p id={`demo-list-${design.slug}`} className="demo-panel-title">
                {labels.listTitle}
              </p>
              <ol aria-labelledby={`demo-list-${design.slug}`} className="demo-rows">
                {design.items.map((item, index) => {
                  const linePrice = lineTotal(item);
                  const thumb = thumbs?.[index] ?? null;
                  return (
                    <li
                      key={`${index}-${item.name}`}
                      className="demo-row"
                      style={vars({ "--delay": `${shopRowDelay(index)}ms` })}
                    >
                      <span className="demo-row-thumb">
                        {thumb ? (
                          <Image src={thumb} alt="" width={96} height={96} sizes="48px" />
                        ) : null}
                        <span className="demo-row-num" aria-hidden="true">
                          {index + 1}
                        </span>
                      </span>
                      <span className="demo-row-text">
                        <span className="demo-row-name">
                          {item.name}
                          {item.quantity > 1 ? (
                            <>
                              {" "}
                              <span className="demo-row-qty">
                                {fill(labels.quantity, { count: item.quantity })}
                              </span>
                            </>
                          ) : null}
                        </span>
                        <span className="demo-row-detail">
                          {labels.categories[item.category]}
                          {item.widthCm !== null
                            ? ` · ${fill(labels.width, { cm: item.widthCm })}`
                            : null}
                        </span>
                        <span className="demo-row-meta">
                          <Chip tone={item.match === "exact" ? "accent" : "outline"}>
                            {labels.match[item.match]}
                          </Chip>
                        </span>
                      </span>
                      {linePrice !== null ? (
                        <span className="demo-row-price t-figure">{price(linePrice)}</span>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              <div className="demo-total">
                <p>
                  <span className="demo-total-label">{labels.total}</span>
                  <span data-testid="demo-total" className="demo-total-figure t-figure">
                    {total.complete ? null : (
                      <span className="demo-total-from">{labels.from} </span>
                    )}
                    <span ref={totalRef}>{totalText}</span>
                  </span>
                </p>
                <span className="demo-buy" aria-hidden="true">
                  {labels.buy}
                  <ArrowUpRightIcon width={16} height={16} />
                </span>
              </div>
            </div>

            <div className="demo-brief" aria-hidden="true">
              <p className="demo-panel-title">{labels.brief}</p>
              <div className="demo-field">
                <p className="demo-field-label">{labels.room}</p>
                <p className="demo-select">{design.roomType}</p>
              </div>
              <div className="demo-field">
                <p className="demo-field-label">{labels.style}</p>
                <p className="demo-styles">
                  {styleOptions.map((name) => (
                    <span key={name} className="demo-style">
                      {name}
                      {name === design.style ? (
                        <span className="demo-style-on">{name}</span>
                      ) : null}
                    </span>
                  ))}
                </p>
              </div>
              <div className="demo-field">
                <p className="demo-field-label">
                  {labels.budget}
                  <span ref={budgetRef} className="demo-budget-figure t-figure">
                    {budgetText}
                  </span>
                </p>
                <div className="demo-budget">
                  <span className="demo-budget-fill" />
                  <span className="demo-budget-travel">
                    <span className="demo-budget-thumb" />
                  </span>
                </div>
              </div>
              <div className="demo-field">
                <p className="demo-field-label">{labels.requirements}</p>
                <p className="demo-input">
                  {Array.from(labels.requirement).map((character, index) => (
                    <span key={index} className="demo-char" style={vars({ "--c": index })}>
                      {character}
                    </span>
                  ))}
                </p>
              </div>
              <p className="demo-bubble">{fill(labels.chat, { budget: budgetText })}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="demo-controls">
        {reducedMotion ? (
          <span className="demo-pause-slot" />
        ) : (
          <button
            type="button"
            className="icon-btn"
            aria-label={labels.pause}
            aria-pressed={timeline.paused}
            onClick={timeline.togglePaused}
          >
            {timeline.paused ? <PlayIcon /> : <PauseIcon />}
          </button>
        )}
        <div role="group" aria-label={labels.stepsLabel} className="demo-rail">
          {script.frames.map((frame, index) => (
            <RailSegment
              key={frame.step}
              number={index + 1}
              step={frame.step}
              name={labels.steps[frame.step]}
              label={fill(labels.stepLabel, {
                number: index + 1,
                name: labels.steps[frame.step],
              })}
              duration={frame.duration}
              state={
                index < currentIndex ? "done" : index === currentIndex ? "current" : "ahead"
              }
              disabled={!hydrated}
              onSelect={timeline.jumpTo}
            />
          ))}
        </div>
      </div>

      <figcaption className="demo-caption">{labels.caption}</figcaption>
    </figure>
  );
}

function RailSegment({
  number,
  step,
  name,
  label,
  duration,
  state,
  disabled,
  onSelect,
}: {
  number: number;
  step: DemoStep;
  name: string;
  label: string;
  duration: number;
  state: "done" | "current" | "ahead";
  /** The rail cannot work before the page has hydrated. */
  disabled: boolean;
  onSelect: (step: DemoStep) => void;
}) {
  return (
    <button
      type="button"
      className="demo-seg"
      aria-label={label}
      aria-current={state === "current" ? "step" : undefined}
      data-state={state}
      disabled={disabled}
      style={vars({ "--dur": `${duration}ms` })}
      onClick={() => onSelect(step)}
    >
      <span className="demo-seg-track" aria-hidden="true">
        <span className="demo-seg-fill" />
      </span>
      <span className="demo-seg-text" aria-hidden="true">
        <span className="demo-seg-num">{String(number).padStart(2, "0")}</span>
        {name}
      </span>
    </button>
  );
}
