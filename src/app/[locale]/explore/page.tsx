import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignCard } from "@/components/design-card";
import { Reveal } from "@/components/motion/reveal";
import { EmphasisText } from "@/components/ui/emphasis";
import { SectionLabel } from "@/components/ui/section-label";
import { getAllDesigns, localizeDesign } from "@/content/designs";
import { pageAlternates } from "@/i18n/alternates";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { explore } = getDictionary(locale);
  return {
    title: explore.title,
    description: explore.description,
    alternates: pageAlternates(locale, "/explore"),
  };
}

export default async function ExplorePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { explore } = getDictionary(locale);
  const designs = getAllDesigns().map((design) => localizeDesign(design, locale));

  return (
    <div className="container-page pt-12 pb-20 lg:pt-20 lg:pb-32">
      <div className="max-w-[50rem]">
        <SectionLabel>{explore.label}</SectionLabel>
        <h1 className="t-title mt-5">
          <EmphasisText text={explore.heading} />
        </h1>
        <p className="t-lead mt-6 max-w-prose-text">{explore.intro}</p>
      </div>
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-16 lg:gap-6">
        {designs.map((design, index) => (
          <Reveal as="li" key={design.slug} delay={(index % 2) * 0.08}>
            <DesignCard
              design={design}
              locale={locale}
              sizes="(min-width: 640px) 50vw, 100vw"
            />
          </Reveal>
        ))}
      </ul>
    </div>
  );
}
