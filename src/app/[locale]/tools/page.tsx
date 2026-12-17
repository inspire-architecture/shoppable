import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/motion/reveal";
import { ToolCard } from "@/components/tool-card";
import { EmphasisText } from "@/components/ui/emphasis";
import { SectionLabel } from "@/components/ui/section-label";
import { pageAlternates } from "@/i18n/alternates";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { localizeTool } from "@/tools/localize";
import { getAllTools, toolGroups } from "@/tools/registry";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { tools } = getDictionary(locale);
  return {
    title: tools.title,
    description: tools.description,
    alternates: pageAlternates(locale, "/tools"),
  };
}

/**
 * The tools directory: every tool, grouped. A tool with an agent links to
 * its page; a planned tool is listed, dimmed, and links nowhere.
 */
export default async function ToolsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { tools: t, landing } = getDictionary(locale);
  const all = getAllTools().map((tool) => localizeTool(tool, locale));
  const activeCount = all.filter((tool) => tool.pipeline !== "planned").length;
  const plannedCount = all.length - activeCount;

  // Numbered in the order they are shown: group by group.
  const ordered = toolGroups.flatMap((group) => all.filter((tool) => tool.group === group));
  const numberOf = new Map(ordered.map((tool, index) => [tool.slug, index + 1]));
  const sections = toolGroups
    .map((group) => ({
      group,
      tools: ordered
        .filter((tool) => tool.group === group)
        .map((tool) => ({ tool, number: numberOf.get(tool.slug) ?? 0 })),
    }))
    .filter((section) => section.tools.length > 0);

  return (
    <div className="container-page pt-12 pb-20 lg:pt-20 lg:pb-32">
      <header className="grid gap-x-8 gap-y-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <SectionLabel>{t.label}</SectionLabel>
          <h1 className="t-title mt-5">
            <EmphasisText text={t.heading} />
          </h1>
          <p className="t-lead mt-6 max-w-prose-text">{t.intro}</p>
        </div>
        <dl className="t-small flex flex-wrap gap-x-10 gap-y-4 lg:col-span-4 lg:justify-end">
          <div>
            <dt className="t-label">{t.facts.active}</dt>
            <dd className="mt-1.5 font-semibold">{t.toolCount(activeCount)}</dd>
          </div>
          <div>
            <dt className="t-label">{t.facts.planned}</dt>
            <dd className="mt-1.5 font-semibold">{t.toolCount(plannedCount)}</dd>
          </div>
          <div>
            <dt className="t-label">{t.facts.access}</dt>
            <dd className="mt-1.5 font-semibold">{t.facts.accessValue}</dd>
          </div>
        </dl>
      </header>

      <div className="mt-14 lg:mt-20">
        {sections.map(({ group, tools }) => {
          const titleId = `group-${group}`;
          const planned = tools.filter(({ tool }) => tool.pipeline === "planned").length;
          return (
            <section key={group} aria-labelledby={titleId} className="dir-group">
              <Reveal className="grid gap-x-8 gap-y-4 lg:grid-cols-12 lg:items-end">
                <h2 id={titleId} className="t-h2 lg:col-span-6">
                  {landing.tools.groups[group]}
                </h2>
                <p className="max-w-[30rem] text-muted lg:col-span-4">{t.groupBlurbs[group]}</p>
                <p className="t-small text-faint lg:col-span-2 lg:text-right">
                  {planned === tools.length
                    ? t.plannedCount(planned)
                    : planned > 0
                      ? `${t.toolCount(tools.length)} · ${t.plannedCount(planned)}`
                      : t.toolCount(tools.length)}
                </p>
              </Reveal>
              <ul className="dir-grid mt-8 lg:mt-10">
                {tools.map(({ tool, number }) => (
                  <li key={tool.slug}>
                    <ToolCard
                      tool={tool}
                      number={number}
                      href={tool.pipeline === "planned" ? null : `/${locale}/tools/${tool.slug}`}
                      labels={{ planned: t.planned, controls: t.controls }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <p className="t-small mt-10 max-w-prose-text text-faint">{t.plannedNote}</p>
    </div>
  );
}
