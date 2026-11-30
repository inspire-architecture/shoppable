"use client";

import Image from "next/image";
import { type CSSProperties, useState } from "react";

// Without JavaScript the slider cannot move, so the two pictures are shown
// one under the other and the slider controls are hidden.
const NO_SCRIPT_CSS = `
.ba { aspect-ratio: auto; display: grid; gap: 0.75rem; overflow: visible; background: none; }
.ba > noscript { display: none; }
.ba-pane { position: relative; inset: auto; aspect-ratio: 4 / 3; }
.ba-after { clip-path: none; }
.ba-range, .ba-handle { display: none; }
.ba-tag-before { right: auto; left: 0.75rem; }
`;

/**
 * Before/after comparison. The "after" picture lies over the "before" picture
 * and is clipped at the slider position, so moving the slider to the right
 * reveals more of the furnished room. Both pictures are 4:3.
 */
export function BeforeAfter({
  before,
  after,
  alt,
  labels,
  initial = 70,
  priority = false,
  sizes = "100vw",
  unoptimized = false,
}: {
  before: string;
  after: string;
  alt: { before: string; after: string };
  labels: { before: string; after: string; slider: string };
  /** Share of the picture that shows the "after" state at first, 0 to 100. */
  initial?: number;
  priority?: boolean;
  sizes?: string;
  /**
   * Load the pictures from their own address instead of through the image
   * optimiser. Needed for a user's own pictures, which only their session
   * may read.
   */
  unoptimized?: boolean;
}) {
  const [position, setPosition] = useState(initial);

  return (
    <div
      className="ba"
      style={{ "--ba-pos": `${position}%` } as CSSProperties}
    >
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>
      <div className="ba-pane">
        <Image
          src={before}
          alt={alt.before}
          width={1600}
          height={1200}
          sizes={sizes}
          priority={priority}
          unoptimized={unoptimized}
        />
        <span className="chip ba-tag ba-tag-before">
          {labels.before}
        </span>
      </div>
      <div className="ba-pane ba-after">
        <Image
          src={after}
          alt={alt.after}
          width={1600}
          height={1200}
          sizes={sizes}
          priority={priority}
          unoptimized={unoptimized}
        />
        <span className="chip ba-tag ba-tag-after">
          {labels.after}
        </span>
      </div>
      <input
        type="range"
        className="ba-range"
        min={0}
        max={100}
        step={1}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label={labels.slider}
        aria-valuetext={`${position}%`}
      />
      <div className="ba-handle" aria-hidden="true">
        <span className="ba-knob">
          <svg viewBox="0 0 20 20" width="20" height="20" fill="none">
            <path
              d="M7.5 5.5 3 10l4.5 4.5M12.5 5.5 17 10l-4.5 4.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    </div>
  );
}
