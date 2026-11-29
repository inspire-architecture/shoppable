import { Fragment, type ReactNode } from "react";

/**
 * The uppercase, wide-tracked label above a heading or on a tile. Several
 * `parts` are joined with arrows: "PHOTO → RENDER → LIST".
 */
export function SectionLabel({
  children,
  parts,
  className,
}: {
  children?: ReactNode;
  parts?: readonly string[];
  className?: string;
}) {
  return (
    <p className={className ? `t-label ${className}` : "t-label"}>
      {parts
        ? parts.map((part, index) => (
            <Fragment key={part}>
              {index > 0 ? (
                <span aria-hidden="true" className="mx-[0.6em] tracking-normal">
                  →
                </span>
              ) : null}
              {index > 0 ? <span className="sr-only">, then </span> : null}
              {part}
            </Fragment>
          ))
        : children}
    </p>
  );
}
