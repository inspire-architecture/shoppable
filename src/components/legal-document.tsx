import Link from "next/link";
import type { LegalBlock, LegalDoc, LegalText } from "@/content/legal";

/**
 * The anchor of a section, made from its heading: "Your rights" →
 * "your-rights", "Übermittlung in andere Länder" →
 * "uebermittlung-in-andere-laender".
 */
export function sectionId(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The text of a paragraph or a cell. A link to a page of this site is a
 * client-side link; a web or mailto address is a plain anchor.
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

function isText(block: LegalBlock): block is LegalText {
  return typeof block === "string" || Array.isArray(block);
}

function Block({ block }: { block: LegalBlock }) {
  if (isText(block)) {
    return (
      <p>
        <Text text={block} />
      </p>
    );
  }

  switch (block.type) {
    case "list":
      return (
        <ul className="legal-list">
          {block.items.map((item, index) => (
            <li key={index}>
              <Text text={item} />
            </li>
          ))}
        </ul>
      );
    case "facts":
      return (
        <dl className="legal-facts">
          {block.rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>
                <Text text={row.value} />
              </dd>
            </div>
          ))}
        </dl>
      );
    case "table":
      // The roles are spelled out because, on a narrow screen, the stylesheet
      // lays each row out as a block, which would otherwise cost the table
      // its meaning for a screen reader.
      return (
        <table role="table" className="legal-table">
          <caption className="sr-only">{block.caption}</caption>
          <thead role="rowgroup">
            <tr role="row">
              {block.columns.map((column) => (
                <th key={column} role="columnheader" scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex} role="row">
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th key={index} role="rowheader" scope="row" data-label={block.columns[index]}>
                      <Text text={cell} />
                    </th>
                  ) : (
                    <td key={index} role="cell" data-label={block.columns[index]}>
                      <Text text={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}

/**
 * The body of a legal document: its sections in one card, divided by
 * hairlines. Every section carries an anchor made from its heading.
 */
export function LegalDocument({ doc }: { doc: LegalDoc }) {
  return (
    <div className="card px-6 py-2 lg:px-10 lg:py-4">
      {doc.sections.map((section) => {
        const id = sectionId(section.heading);
        return (
          <section
            key={id}
            aria-labelledby={id}
            className="border-t border-line py-8 first:border-t-0"
          >
            <h2 id={id} className="t-h3">
              {section.heading}
            </h2>
            <div className="legal-body mt-4">
              {section.body.map((block, index) => (
                <Block key={index} block={block} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
