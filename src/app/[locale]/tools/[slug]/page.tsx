import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/ui/chip";
import { EmphasisText } from "@/components/ui/emphasis";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import { PillButton } from "@/components/ui/pill-button";
import { Workspace } from "@/components/workspace/workspace";
import { pageAlternates } from "@/i18n/alternates";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { localizeTool } from "@/tools/localize";
import { getActiveTools, getTool } from "@/tools/registry";
import type { ToolDefinition } from "@/tools/types";

type Props = { params: Promise<{ locale: string; slug: string }> };

// Only tools with an agent have a page; planned tools and unknown slugs get
// the prerendered 404 page.
export function generateStaticParams() {
  return getActiveTools().map((tool) => ({ slug: tool.slug }));
}

export const dynamicParams = false;

/** The tool, if it has a workspace. */
function activeTool(slug: string): ToolDefinition | undefined {
  const tool = getTool(slug);
  return tool && tool.pipeline !== "planned" ? tool : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const found = activeTool(slug);
  if (!isLocale(locale) || !found) {
    return {};
  }
  const tool = localizeTool(found, locale);
  const { tools } = getDictionary(locale);
  return {
    title: tool.name,
    description: tools.page.description(tool.name, tool.summary),
    alternates: pageAlternates(locale, `/tools/${tool.slug}`),
  };
}

/** A tool's page: what the tool is for, and its chat workspace. */
export default async function ToolPage({ params }: Props) {
  const { locale, slug } = await params;
  const found = activeTool(slug);
  if (!isLocale(locale) || !found) {
    notFound();
  }
  // Names and brief in the page's language; the workspace posts to the agent by slug.
  const tool = localizeTool(found, locale);
  const { tools: t, landing } = getDictionary(locale);
  const directory = `/${locale}/tools`;

  return (
    <div className="container-page pt-8 pb-20 lg:pt-12 lg:pb-28">
      <nav aria-label={t.page.breadcrumb} className="t-small text-muted">
        <ol className="flex flex-wrap items-center gap-x-2.5">
          <li>
            <Link href={directory} className="transition-colors duration-200 hover:text-ink">
              {t.title}
            </Link>
          </li>
          <li aria-hidden="true" className="text-faint">
            /
          </li>
          <li aria-current="page" className="text-ink">
            {tool.name}
          </li>
        </ol>
      </nav>

      <header className="mt-8 grid gap-x-8 gap-y-8 lg:mt-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="flex flex-wrap items-center gap-2">
            <Chip>{landing.tools.groups[tool.group]}</Chip>
            <Chip tone="solid">{t.page.inDevelopment}</Chip>
          </p>
          <h1 className="t-title mt-5">{tool.name}</h1>
          <p className="t-lead mt-5 max-w-prose-text">{tool.summary}</p>
        </div>
        <div className="lg:col-span-5">
          <h2 id="tool-does" className="t-label">
            {t.page.does}
          </h2>
          <ul aria-labelledby="tool-does" className="tool-points mt-4">
            {tool.brief.does.map((line) => (
              <li key={line}>
                <CheckIcon width={16} height={16} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <div className="mt-10 lg:mt-12">
        <Workspace tool={tool} locale={locale} labels={t.workspace} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-12 lg:gap-6">
        <section aria-labelledby="tool-never" className="card p-6 lg:col-span-7 lg:p-8">
          <h2 id="tool-never" className="t-h3">
            {t.page.never}
          </h2>
          <ul aria-labelledby="tool-never" className="tool-points mt-5">
            {tool.brief.never.map((line) => (
              <li key={line}>
                <CloseIcon width={16} height={16} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="tool-scope" className="card flex flex-col p-6 lg:col-span-5 lg:p-8">
          <h2 id="tool-scope" className="t-h3">
            <EmphasisText text={t.page.scopeTitle} />
          </h2>
          <p className="mt-3 text-muted">{t.page.scopeBody}</p>
          <p className="t-small mt-3 text-faint">{t.page.status}</p>
          <p className="mt-auto pt-6">
            <PillButton href={directory} variant="ghost" size="sm" arrow>
              {t.page.all}
            </PillButton>
          </p>
        </section>
      </div>
    </div>
  );
}
