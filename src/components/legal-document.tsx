import Link from "next/link";
import type { LegalDoc, LegalText } from "@/content/legal";

/**
 * The text of a paragraph. A link to a page of this site is a client-side
 * link; a web or mailto address is a plain anchor.
 */
function Text({ text }: { text: LegalText }) {
  if (typeof text === "string") {
    return text;
  }
  return text.map((part, index) => {
    if (typeof part === "string") {
      return part;
    }
    return part.href.startsWith("/") ? (
      <Link key={index} href={part.href} className="link">
        {part.text}
      </Link>
    ) : (
      <a key={index} href={part.href} className="link">
        {part.text}
      </a>
    );
  });
}

/** The body of a legal document: its sections in one card, divided by hairlines. */
export function LegalDocument({ doc }: { doc: LegalDoc }) {
  return (
    <div className="card px-6 py-2 lg:px-10 lg:py-4">
      {doc.sections.map((section) => (
        <section
          key={section.heading}
          className="border-t border-line py-8 first:border-t-0"
        >
          <h2 className="t-h3">{section.heading}</h2>
          <div className="mt-4 max-w-prose-text space-y-3 text-muted">
            {section.body.map((paragraph, index) => (
              <p key={index}>
                <Text text={paragraph} />
              </p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
