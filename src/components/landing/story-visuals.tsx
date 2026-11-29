import Image from "next/image";
import { demoBudget } from "@/components/demo/demo-script";
import { hotspotsFor } from "@/components/demo/hotspots";
import { Chip } from "@/components/ui/chip";
import { CheckIcon } from "@/components/ui/icons";
import { type Design, designTotal, lineTotal } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { designThumbs } from "@/lib/product-thumbs";

const SIZES = "(min-width: 1024px) 55vw, 100vw";

/**
 * The four pictures of the scroll story, made from one example design: the
 * photo, the brief, the render and the shopping list. They are stills that
 * use the look of the product demo (the `demo-*` classes).
 */
export function storyVisuals({
  design,
  locale,
  dictionary,
}: {
  design: Design;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const { demo, landing } = dictionary;
  const price = (amount: number) => formatPrice(amount, design.currency, locale);
  const total = designTotal(design);
  const budget = price(demoBudget(total.amount));
  const thumbs = designThumbs(design);
  const hotspots = hotspotsFor(design);
  const styles = [
    ...demo.styleOptions.filter((name) => name !== design.style).slice(0, 1),
    design.style,
    ...demo.styleOptions.filter((name) => name !== design.style).slice(1, 2),
  ];

  const before = (
    <Image
      src={design.beforeImage}
      alt={`${design.title}, ${demo.beforeAlt}`}
      width={1024}
      height={768}
      sizes={SIZES}
      className="story-photo"
    />
  );
  // The render is described once; where it appears again it is decoration.
  const after = (alt: string) => (
    <Image
      src={design.afterImage}
      alt={alt}
      width={1600}
      height={1200}
      sizes={SIZES}
      className="story-photo"
    />
  );
  const example = (
    <Chip tone="solid" className="absolute top-4 right-4">
      {demo.example}
    </Chip>
  );

  const photo = (
    <figure className="story-frame">
      <div className="story-shot">
        {before}
        {example}
        <Chip className="absolute top-4 left-4">{demo.yourPhoto}</Chip>
        <Chip className="absolute bottom-4 left-4">
          <CheckIcon width={14} height={14} />
          {demo.uploaded}
        </Chip>
      </div>
    </figure>
  );

  const brief = (
    <figure className="story-frame">
      <div className="story-shot story-shot-fill">
        <Image
          src={design.beforeImage}
          alt=""
          width={1024}
          height={768}
          sizes={SIZES}
          className="story-photo story-photo-dim"
        />
      </div>
      {example}
      <div className="story-panel">
        <p className="demo-panel-title">{demo.brief}</p>
        <div className="demo-field">
          <p className="demo-field-label">{demo.room}</p>
          <p className="demo-select">{design.roomType}</p>
        </div>
        <div className="demo-field">
          <p className="demo-field-label">{demo.style}</p>
          <p className="demo-styles">
            {styles.map((name) => (
              <span key={name} className="demo-style">
                {name}
                {name === design.style ? (
                  <span className="demo-style-on" aria-hidden="true">
                    {name}
                  </span>
                ) : null}
              </span>
            ))}
          </p>
        </div>
        <div className="demo-field">
          <p className="demo-field-label">
            {demo.budget}
            <span className="demo-budget-figure t-figure">{budget}</span>
          </p>
          <div className="demo-budget" aria-hidden="true">
            <span className="demo-budget-fill" />
            <span className="demo-budget-travel">
              <span className="demo-budget-thumb" />
            </span>
          </div>
        </div>
        <div className="demo-field">
          <p className="demo-field-label">{demo.requirements}</p>
          <p className="demo-input">{demo.requirement}</p>
        </div>
      </div>
    </figure>
  );

  const render = (
    <figure className="story-frame">
      <div className="story-shot">
        {after(`${design.title}, ${demo.afterAlt}`)}
        {example}
        <Chip className="absolute top-4 left-4">{demo.render}</Chip>
        <div className="story-inset">
          <Image
            src={design.beforeImage}
            alt=""
            width={1024}
            height={768}
            sizes="200px"
            className="h-full w-full object-cover"
          />
          <Chip className="absolute bottom-2 left-2">{landing.howItWorks.before}</Chip>
        </div>
      </div>
    </figure>
  );

  const list = (
    <figure className="story-frame">
      <div className="story-shot">
        {after("")}
        {example}
        <ol className="demo-hotspots" aria-hidden="true">
          {hotspots.map((spot, index) => (
            <li
              key={index}
              className="demo-hotspot"
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            >
              <span>{index + 1}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="story-strip">
        {design.items.slice(0, 4).map((item, index) => {
          const linePrice = lineTotal(item);
          const thumb = thumbs[index];
          return (
            <p key={`${index}-${item.name}`} className="story-piece">
              <span className="demo-row-thumb">
                {thumb ? <Image src={thumb} alt="" width={96} height={96} sizes="40px" /> : null}
                <span className="demo-row-num" aria-hidden="true">
                  {index + 1}
                </span>
              </span>
              <span className="story-piece-text">
                <span className="story-piece-name">{item.name}</span>
                {linePrice !== null ? (
                  <span className="story-piece-price t-figure">{price(linePrice)}</span>
                ) : null}
              </span>
            </p>
          );
        })}
        <p className="story-strip-total">
          <span>{demo.total}</span>
          <span className="t-figure">
            {total.complete ? null : `${demo.from} `}
            {price(total.amount)}
          </span>
        </p>
      </div>
    </figure>
  );

  return [photo, brief, render, list];
}
