import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/reveal";
import { EmphasisText } from "@/components/ui/emphasis";
import { SectionLabel } from "@/components/ui/section-label";

/**
 * How every section of the landing page opens: label, heading with one
 * emphasised phrase, optional lead, and an optional action on the right.
 */
export function SectionHeading({
  id,
  label,
  labelParts,
  title,
  intro,
  action,
}: {
  /** The id of the heading, for `aria-labelledby` on the section. */
  id: string;
  label?: string;
  labelParts?: readonly string[];
  title: string;
  intro?: string;
  action?: ReactNode;
}) {
  return (
    <Reveal className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
      <div className="max-w-[50rem]">
        <SectionLabel parts={labelParts}>{label}</SectionLabel>
        <h2 id={id} className="t-h2 mt-5">
          <EmphasisText text={title} />
        </h2>
        {intro ? <p className="t-lead mt-5 max-w-prose-text">{intro}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </Reveal>
  );
}
