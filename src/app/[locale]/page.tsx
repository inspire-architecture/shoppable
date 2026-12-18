import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignCard } from "@/components/design-card";
import { paymentsEnabled } from "@/billing/config";
import { ClosingCta } from "@/components/landing/closing-cta";
import { Faq } from "@/components/landing/faq";
import { FeatureTiles } from "@/components/landing/feature-tiles";
import { Hero } from "@/components/landing/hero";
import { PackagesTeaser } from "@/components/landing/packages-teaser";
import { ScrollStory } from "@/components/landing/scroll-story";
import { SectionHeading } from "@/components/landing/section-heading";
import { storyVisuals } from "@/components/landing/story-visuals";
import { type MarqueeTool, ToolMarquee } from "@/components/landing/tool-marquee";
import { Reveal } from "@/components/motion/reveal";
import { TiltCard } from "@/components/motion/tilt-card";
import { PillButton } from "@/components/ui/pill-button";
import { type Design, getAllDesigns, localizeDesign } from "@/content/designs";
import { pageAlternates } from "@/i18n/alternates";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { hasToolPageRoute } from "@/lib/routes";
import { localizeTool } from "@/tools/localize";
import { getActiveTools } from "@/tools/registry";

// The example designs the page is built from. Each falls back to whatever
// design exists, so the page still renders if one of them is removed.
const DEMO_DESIGN = "empty-flat-living-room";
const STORY_DESIGN = "dining-room-makeover";
const CLOSING_DESIGN = "dated-apartment-refresh";

function pick(designs: readonly Design[], slug: string): Design | undefined {
  return designs.find((design) => design.slug === slug) ?? designs.at(0);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // The title and the description are the layout's defaults.
  return isLocale(locale) ? { alternates: pageAlternates(locale, "") } : {};
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dictionary = getDictionary(locale);
  const { landing } = dictionary;
  const designs = getAllDesigns().map((design) => localizeDesign(design, locale));
  const demoDesign = pick(designs, DEMO_DESIGN);
  const storyDesign = pick(designs, STORY_DESIGN);
  const explore = `/${locale}/explore`;

  const linkTools = hasToolPageRoute();
  const tools: MarqueeTool[] = getActiveTools()
    .map((tool) => localizeTool(tool, locale))
    .map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    summary: tool.summary,
    group: landing.tools.groups[tool.group],
    href: linkTools ? `/${locale}/tools/${tool.slug}` : null,
  }));

  const visuals = storyDesign
    ? storyVisuals({ design: storyDesign, locale, dictionary })
    : [];
  // The demo design first, so the illustrations match the hero.
  const featureDesigns = [
    ...(demoDesign ? [demoDesign] : []),
    ...(storyDesign ? [storyDesign] : []),
    ...designs,
  ];

  return (
    <>
      <Hero locale={locale} dictionary={dictionary} design={demoDesign} />

      {/* How it works */}
      <section id="how-it-works" aria-labelledby="how-it-works-title" className="container-page section">
        <SectionHeading
          id="how-it-works-title"
          labelParts={landing.howItWorks.labelParts}
          title={landing.howItWorks.title}
          intro={landing.howItWorks.intro}
        />
        <div className="mt-12 lg:mt-10">
          <ScrollStory
            label={landing.howItWorks.stepsLabel}
            stepNumber={landing.howItWorks.stepNumber}
            steps={landing.howItWorks.steps.map((step, index) => ({
              ...step,
              visual: visuals[index] ?? null,
            }))}
          />
        </div>
      </section>

      {/* What the shopping list will tell you */}
      <section aria-labelledby="features-title" className="container-page section">
        <SectionHeading
          id="features-title"
          label={landing.features.label}
          title={landing.features.title}
          intro={landing.features.intro}
        />
        <FeatureTiles locale={locale} dictionary={dictionary} designs={featureDesigns} />
      </section>

      {/* Tools */}
      {tools.length > 0 ? (
        <section aria-labelledby="tools-title" className="section overflow-x-clip">
          <div className="container-page">
            <SectionHeading
              id="tools-title"
              label={landing.tools.label}
              title={landing.tools.title}
              intro={landing.tools.intro}
            />
          </div>
          <ToolMarquee
            tools={tools}
            labels={{
              list: landing.tools.listLabel,
              pause: landing.tools.pause,
              previous: landing.tools.previous,
              next: landing.tools.next,
            }}
          />
        </section>
      ) : null}

      {/* Example designs */}
      <section aria-labelledby="examples-title" className="container-page section">
        <SectionHeading
          id="examples-title"
          label={landing.examples.label}
          title={landing.examples.title}
          intro={landing.examples.intro}
          action={
            <PillButton href={explore} variant="ghost" arrow>
              {landing.examples.all}
            </PillButton>
          }
        />
        <ul className="bento mt-12 lg:mt-16">
          {designs.map((design, index) => (
            <Reveal as="li" key={design.slug} delay={(index % 3) * 0.08}>
              <TiltCard className="h-full" max={index === 0 ? 1.5 : 3}>
                <DesignCard
                  design={design}
                  locale={locale}
                  fill
                  sizes={
                    index === 0
                      ? "(min-width: 1024px) 66vw, 100vw"
                      : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  }
                />
              </TiltCard>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* The paid packages: only while payments are on, so the page is unchanged until then. */}
      {paymentsEnabled() ? <PackagesTeaser locale={locale} /> : null}

      <Faq locale={locale} dictionary={dictionary} />

      <ClosingCta
        locale={locale}
        dictionary={dictionary}
        design={pick(designs, CLOSING_DESIGN)}
      />
    </>
  );
}
