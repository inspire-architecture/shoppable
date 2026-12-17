import Image from "next/image";
import type { ReactNode } from "react";
import { Chip } from "@/components/ui/chip";
import { EmphasisText } from "@/components/ui/emphasis";
import { CheckIcon } from "@/components/ui/icons";
import { SectionLabel } from "@/components/ui/section-label";
import { getDesign, localizeDesign } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { Notice } from "./notice";

/** The example design whose render is shown beside the forms. */
const EXAMPLE_SLUG = "dining-room-makeover";

/**
 * The frame of the sign-in pages: the heading, a lead and what an account
 * holds on the left, the form in a card on the right (under the heading on a
 * narrow screen), and an example render below the text from 1024px. While
 * sign-in is not configured the card opens with a notice that says so.
 */
export function AuthShell({
  locale,
  heading,
  lead,
  configured,
  children,
  below,
}: {
  locale: Locale;
  /** May mark one phrase for emphasis with asterisks. */
  heading: string;
  lead: string;
  configured: boolean;
  /** The contents of the card. */
  children: ReactNode;
  /** A line under the card, such as the link to the other form. */
  below?: ReactNode;
}) {
  const { auth: t, design: designText } = getDictionary(locale);
  const found = getDesign(EXAMPLE_SLUG);
  const example = found ? localizeDesign(found, locale) : undefined;

  return (
    <div className="container-page pt-12 pb-20 lg:pt-20 lg:pb-32">
      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start">
        <header className="lg:col-span-6">
          <SectionLabel>{t.label}</SectionLabel>
          <h1 className="t-title mt-5">
            <EmphasisText text={heading} />
          </h1>
          <p className="t-lead mt-6 max-w-prose-text">{lead}</p>
        </header>

        <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
          <div className="card grid gap-6 p-6 sm:p-8">
            {configured ? null : (
              <Notice title={t.notConfigured.title}>{t.notConfigured.body}</Notice>
            )}
            {children}
          </div>
          {below ? <div className="t-small mt-5 px-1 text-muted">{below}</div> : null}
        </div>

        <div className="lg:col-span-6 lg:col-start-1 lg:row-start-2">
          <ul className="auth-points">
            {t.points.map((point) => (
              <li key={point}>
                <CheckIcon />
                {point}
              </li>
            ))}
          </ul>
          {example ? (
            <figure className="relative mt-10 hidden aspect-[16/10] overflow-hidden rounded-card border border-line bg-surface lg:block">
              <Image
                src={example.afterImage}
                alt={`${example.title}, ${designText.afterAlt}`}
                width={1600}
                height={1200}
                sizes="(min-width: 1024px) 44vw, 100vw"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <Chip tone="solid" className="absolute top-4 left-4">
                {designText.exampleShort}
              </Chip>
              <figcaption className="photo-shade t-small absolute inset-x-0 bottom-0 px-5 pt-16 pb-4 text-ink/80">
                {t.example}: {example.title}
              </figcaption>
            </figure>
          ) : null}
        </div>
      </div>
    </div>
  );
}
