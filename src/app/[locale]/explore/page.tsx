import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignCard } from "@/components/design-card";
import { getAllDesigns } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { explore } = getDictionary(locale);
  return { title: explore.title, description: explore.description };
}

export default async function ExplorePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { explore } = getDictionary(locale);
  const designs = getAllDesigns();

  return (
    <div className="container-page pt-10 pb-20 lg:pt-16 lg:pb-32">
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-6">
          <p className="t-eyebrow">{explore.eyebrow}</p>
          <h1 className="t-title mt-4">{explore.title}</h1>
        </div>
        <p className="max-w-prose-text text-muted lg:col-span-5 lg:col-start-8">
          {explore.intro}
        </p>
      </div>
      <ul className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-x-8 gap-y-12 border-t border-line pt-10 lg:mt-14 lg:gap-y-16 lg:pt-14">
        {designs.map((design) => (
          <li key={design.slug}>
            <DesignCard design={design} locale={locale} />
          </li>
        ))}
      </ul>
    </div>
  );
}
