import type { ReactNode } from "react";

export type ChipTone = "outline" | "solid" | "accent" | "quiet";

const toneClass: Record<ChipTone, string> = {
  outline: "chip",
  solid: "chip chip-solid",
  accent: "chip chip-accent",
  quiet: "chip chip-quiet",
};

/**
 * A small pill label. "outline" for categories and groups, "solid" for the
 * "Example" label, "accent" only for "Exact", "quiet" for a label with no
 * frame. A chip is a label, not a button.
 */
export function Chip({
  children,
  tone = "outline",
  className,
}: {
  children: ReactNode;
  tone?: ChipTone;
  className?: string;
}) {
  return (
    <span className={className ? `${toneClass[tone]} ${className}` : toneClass[tone]}>
      {children}
    </span>
  );
}
