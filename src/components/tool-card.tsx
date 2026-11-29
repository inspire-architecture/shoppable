import Link from "next/link";
import type { ControlId, ToolDefinition } from "@/tools/types";
import { Chip } from "./ui/chip";
import { ArrowUpRightIcon } from "./ui/icons";

export type ToolCardLabels = {
  planned: string;
  controls: Record<ControlId, string>;
};

/**
 * A tool in the directory: its number, name and one-line summary. A tool
 * with an agent is a link to its page and names the controls it offers; a
 * planned tool is dimmed, carries the "Planned" label and links nowhere.
 */
export function ToolCard({
  tool,
  number,
  href,
  labels,
}: {
  tool: ToolDefinition;
  /** The tool's place in the directory, from 1. */
  number: number;
  /** The tool's page, or null for a tool that has none. */
  href: string | null;
  labels: ToolCardLabels;
}) {
  const content = (
    <>
      <span className="flex min-h-[1.625rem] items-center justify-between gap-3">
        <span aria-hidden="true" className="t-figure text-[0.8125rem] text-faint">
          {String(number).padStart(2, "0")}
        </span>
        {href === null ? (
          <Chip>{labels.planned}</Chip>
        ) : (
          <ArrowUpRightIcon className="dir-card-arrow" />
        )}
      </span>
      <span className="dir-card-text">
        <h3 className="t-h3">{tool.name}</h3>
        <span className="t-small dir-card-summary">{tool.summary}</span>
      </span>
      {href !== null && tool.controls.length > 0 ? (
        <span className="dir-card-meta">
          {tool.controls.map((control) => labels.controls[control]).join(" · ")}
        </span>
      ) : null}
    </>
  );

  if (href === null) {
    return (
      <div className="dir-card" data-state="planned">
        {content}
      </div>
    );
  }
  return (
    <Link href={href} className="dir-card" data-state="active">
      {content}
    </Link>
  );
}
