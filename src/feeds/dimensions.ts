// Sizes from a feed's free-text dimensions field, only from patterns that
// cannot be misread. Anything else stays unknown: a guessed width could tell
// a customer a sofa fits a wall it does not.

export type Dimensions = { widthCm: number | null; depthCm: number | null; heightCm: number | null };

const NONE: Dimensions = { widthCm: null, depthCm: null, heightCm: null };
const NUM = "(\\d+(?:[.,]\\d+)?)";
const UNIT = "(cm|mm|m)";
const FACTOR: Record<string, number> = { cm: 1, mm: 0.1, m: 100 };

function toCm(value: string, unit: string): number {
  return Math.round(Number(value.replace(",", ".")) * FACTOR[unit] * 10) / 10;
}

// W200 x D90 x H80 cm, B 200 x T 90 x H 80 cm (German: Breite, Tiefe, Höhe)
const LABELLED = new RegExp(`^[wb]\\s*${NUM}\\s*[x×]\\s*[dt]\\s*${NUM}\\s*[x×]\\s*h\\s*${NUM}\\s*${UNIT}$`, "i");
// 200 x 90 x 80 cm: width × depth × height
const PLAIN = new RegExp(`^${NUM}\\s*[x×]\\s*${NUM}\\s*[x×]\\s*${NUM}\\s*${UNIT}$`, "i");
// Breite: 200 cm / Width: 180cm
const WIDTH_ONLY = new RegExp(`^(?:breite|width)\\s*:?\\s*${NUM}\\s*${UNIT}$`, "i");

export function parseDimensions(text: string | null | undefined): Dimensions {
  const t = (text ?? "").trim();
  if (t === "") return NONE;
  const triple = LABELLED.exec(t) ?? PLAIN.exec(t);
  if (triple) {
    const unit = triple[4].toLowerCase();
    return { widthCm: toCm(triple[1], unit), depthCm: toCm(triple[2], unit), heightCm: toCm(triple[3], unit) };
  }
  const width = WIDTH_ONLY.exec(t);
  if (width) return { widthCm: toCm(width[1], width[2].toLowerCase()), depthCm: null, heightCm: null };
  return NONE;
}
