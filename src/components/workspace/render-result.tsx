"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useId, useState } from "react";
import type { PhotoSize } from "@/agent/events";
import { Chip } from "@/components/ui/chip";
import { ArrowUpRightIcon, CheckIcon } from "@/components/ui/icons";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { mediaSrc } from "@/lib/media";
import { productThumb } from "@/lib/product-thumbs";
import { fill, type RenderEvent, type WorkspaceLabels } from "./types";

/**
 * A rendered picture with its shopping list. The picture is loaded through
 * this site's image proxy. With the photo it was made from, a toggle switches
 * between before and after. The products are the demo catalogue's and are
 * labelled illustrative; they have no retailer and no link. When the design
 * was kept in the user's history, a link under the picture leads to it.
 */
/** The pieces' total against the budget, both in minor units. */
function budgetStanding(totalMajor: number, budgetMajor: number): { over: boolean; differenceMinor: number } {
  const total = Math.round(totalMajor * 100);
  const budget = Math.round(budgetMajor * 100);
  return { over: total > budget, differenceMinor: Math.abs(budget - total) };
}

export function RenderResult({
  render,
  budget = null,
  onVariation = null,
  before,
  aspect,
  toolName,
  locale,
  labels,
}: {
  render: RenderEvent;
  /** The budget the message was sent with, in major units; null for none. */
  budget?: number | null;
  /** Asks for another take on the same room; null when the chat cannot send now. */
  onVariation?: (() => void) | null;
  /** The photo the render was made from, as an address this site can show. */
  before: string | null;
  /** The size of that photo. The render has the same proportions. */
  aspect: PhotoSize | null;
  toolName: string;
  locale: Locale;
  labels: WorkspaceLabels["result"];
}) {
  const id = useId();
  const [view, setView] = useState<"before" | "after">("after");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const after = mediaSrc(render.imageUrl);
  const showing = view === "before" && before !== null ? "before" : "after";
  const src = showing === "before" ? before : after;
  const price = (amount: number) => formatPrice(amount, render.currency, locale);
  const pieces = render.items.reduce((sum, item) => sum + item.quantity, 0);
  const size = aspect ?? { width: 4, height: 3 };

  return (
    <div className="ws-result" data-has-list={render.items.length > 0}>
      <figure className="ws-result-figure">
        <div
          className="ws-result-frame"
          style={
            {
              aspectRatio: `${size.width} / ${size.height}`,
              "--ratio": size.width / size.height,
            } as CSSProperties
          }
        >
          {src === null ? (
            <p className="ws-result-missing">{labels.blocked}</p>
          ) : failed ? (
            <div className="ws-result-missing">
              <p>{labels.failed}</p>
              <button
                type="button"
                className="pill pill-ghost pill-sm"
                onClick={() => {
                  setFailed(false);
                  setAttempt((value) => value + 1);
                }}
              >
                {labels.reload}
              </button>
            </div>
          ) : (
            // The proxy serves the picture as it is; there is nothing for the
            // image optimiser to do, and it does not take addresses with a query.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${showing}-${attempt}`}
              src={src}
              alt={showing === "before" ? labels.beforeAlt : fill(labels.alt, { tool: toolName })}
              width={size.width}
              height={size.height}
              decoding="async"
              onError={() => setFailed(true)}
            />
          )}
          {before !== null && after !== null ? (
            <div role="group" aria-label={labels.view} className="ws-result-toggle">
              {(["before", "after"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className="chip chip-select"
                  aria-pressed={showing === option}
                  onClick={() => {
                    setFailed(false);
                    setView(option);
                  }}
                >
                  {labels[option]}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {(after !== null && !render.preview) || render.designId ? (
          <figcaption className="ws-result-caption">
            {render.designId ? (
              <Link href={`/${locale}/account/designs/${render.designId}`} className="link" data-saved>
                <CheckIcon width={14} height={14} className="mr-1 inline align-[-2px]" />
                {labels.saved}
              </Link>
            ) : null}
            {after !== null && !render.preview ? (
              <a href={after} target="_blank" rel="noopener noreferrer" className="link">
                {labels.open}
                <ArrowUpRightIcon width={14} height={14} className="ml-1 inline align-[-2px]" />
              </a>
            ) : null}
          </figcaption>
        ) : null}
      </figure>

      {render.items.length > 0 ? (
        <section aria-labelledby={`${id}-list`} className="ws-list">
          <div className="ws-list-head">
            <h3 id={`${id}-list`} className="ws-list-title">
              {labels.listTitle}
            </h3>
            <p className="ws-list-count">
              {pieces === 1 ? labels.onePiece : fill(labels.pieces, { count: pieces })}
            </p>
          </div>
          <ul aria-labelledby={`${id}-list`}>
            {render.items.map((item) => {
              const thumb = productThumb(item.name);
              return (
                <li key={item.productId} className="ws-list-row">
                  <span className="ws-list-thumb">
                    {thumb ? <Image src={thumb} alt="" width={96} height={96} sizes="48px" /> : null}
                  </span>
                  <span className="ws-list-text">
                    <span className="ws-list-name">
                      {item.name}
                      {item.quantity > 1 ? (
                        <>
                          {" "}
                          <span className="ws-list-qty">
                            {fill(labels.quantity, { count: item.quantity })}
                          </span>
                        </>
                      ) : null}
                    </span>
                    <span className="ws-list-meta">
                      {item.illustrative ? <Chip>{labels.illustrative}</Chip> : null}
                      {item.quantity > 1 ? (
                        <span>{fill(labels.each, { price: price(item.price) })}</span>
                      ) : null}
                    </span>
                  </span>
                  <span className="ws-list-price t-figure">
                    {price(Math.round(item.price * 100 * item.quantity) / 100)}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="ws-list-total">
            <span>{labels.total}</span>
            <span data-testid="render-total" className="t-figure">
              {price(render.total)}
            </span>
          </div>
          {budget !== null ? (() => {
            const standing = budgetStanding(render.total, budget);
            const difference = price(standing.differenceMinor / 100);
            return (
              <p className="ws-list-budget" data-testid="render-budget" data-over={standing.over}>
                <span>
                  {standing.over
                    ? fill(labels.budgetOver, { over: difference, budget: price(budget) })
                    : fill(labels.budgetWithin, { left: difference, budget: price(budget) })}
                </span>{" "}
                <span className="ws-field-hint">{labels.budgetNote}</span>
              </p>
            );
          })() : null}
          {render.items.some((item) => item.illustrative) ? (
            <p className="ws-list-note">{labels.note}</p>
          ) : null}
        </section>
      ) : null}
      {onVariation !== null ? (
        <div className="ws-result-actions">
          <button type="button" className="pill pill-ghost pill-sm" onClick={onVariation}>
            {labels.variation}
          </button>
        </div>
      ) : null}
    </div>
  );
}
