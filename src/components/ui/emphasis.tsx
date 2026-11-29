import type { ReactNode } from "react";

/**
 * The serif-italic phrase inside a heading. DESIGN.md allows at most one per
 * heading; everything else in the heading stays in the sans.
 */
export function Emphasis({ children }: { children: ReactNode }) {
  return <em className="t-em">{children}</em>;
}

/**
 * Renders a string in which one phrase is marked with asterisks, for example
 * "Your room, *furnished*", with that phrase as `Emphasis`. Only the first
 * marked phrase is emphasised; any further asterisks are dropped.
 */
export function EmphasisText({ text }: { text: string }) {
  const match = /^([^*]*)\*([^*]+)\*([\s\S]*)$/.exec(text);
  if (!match) {
    return <>{text.replaceAll("*", "")}</>;
  }
  const [, before, phrase, after] = match;
  return (
    <>
      {before}
      <Emphasis>{phrase}</Emphasis>
      {after.replaceAll("*", "")}
    </>
  );
}

/** The plain text of a string marked for `EmphasisText`. */
export function plainText(text: string): string {
  return text.replaceAll("*", "");
}
