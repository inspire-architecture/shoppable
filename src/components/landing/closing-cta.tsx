import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import { Chip } from "@/components/ui/chip";
import { EmphasisText } from "@/components/ui/emphasis";
import { PillButton } from "@/components/ui/pill-button";
import type { Design } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

/** The last tile of the landing page: a render, dimmed, with the way on to the gallery. */
export function ClosingCta({
  locale,
  dictionary,
  design,
}: {
  locale: Locale;
  dictionary: Dictionary;
  /** The example design in the background, if there is one. */
  design: Design | undefined;
}) {
  const { closing } = dictionary.landing;

  return (
    <section aria-labelledby="closing-title" className="container-page pb-20 lg:pb-28">
      <Reveal className="closing">
        {design ? (
          <>
            <Image
              src={design.afterImage}
              alt=""
              width={1600}
              height={1200}
              sizes="(min-width: 1360px) 1280px, 100vw"
              className="closing-photo"
            />
            <Chip tone="solid" className="absolute top-5 left-5">
              {closing.label}
            </Chip>
          </>
        ) : null}
        <div className="closing-text">
          <h2 id="closing-title" className="t-h2 max-w-[44rem]">
            <EmphasisText text={closing.title} />
          </h2>
          <p className="t-lead mt-5 max-w-[34rem] text-ink/85">{closing.body}</p>
          <p className="mt-8">
            <PillButton href={`/${locale}/explore`} arrow>
              {closing.cta}
            </PillButton>
          </p>
        </div>
      </Reveal>
    </section>
  );
}
