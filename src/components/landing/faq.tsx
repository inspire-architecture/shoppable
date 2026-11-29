import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { SectionHeading } from "./section-heading";

/** The questions, each answered in full on a card; nothing is collapsed. */
export function Faq({ locale, dictionary }: { locale: Locale; dictionary: Dictionary }) {
  const { faq } = dictionary.landing;

  return (
    <section id="questions" aria-labelledby="questions-title" className="container-page section">
      <SectionHeading id="questions-title" label={faq.label} title={faq.title} />
      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:mt-16 lg:gap-6">
        {faq.items.map((item, index) => (
          <Reveal key={item.question} delay={(index % 2) * 0.08} className="card p-6 lg:p-8">
            <h3 className="t-h3">{item.question}</h3>
            <p className="mt-3 text-muted">
              {item.answer}
              {item.legalLink ? (
                <>
                  {" "}
                  <Link
                    href={`/${locale}/legal/${item.legalLink}`}
                    className="link whitespace-nowrap"
                  >
                    {dictionary.footer.legal[item.legalLink]}
                  </Link>
                </>
              ) : null}
            </p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
