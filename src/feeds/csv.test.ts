// @vitest-environment node
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { type CsvRecord, maybeGunzip, readCsv } from "./csv";

async function* chunks(text: string, size = Infinity): AsyncGenerator<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  const step = Number.isFinite(size) ? size : Math.max(1, bytes.length);
  for (let i = 0; i < bytes.length; i += step) yield bytes.slice(i, i + step);
}

async function all(text: string, size?: number): Promise<CsvRecord[]> {
  const out: CsvRecord[] = [];
  for await (const r of readCsv(chunks(text, size))) out.push(r);
  return out;
}

describe("readCsv", () => {
  it("reads a header and rows", async () => {
    expect(await all("a,b\n1,2\n")).toEqual([{ line: 2, fields: { a: "1", b: "2" } }]);
  });

  it("keeps commas and newlines inside quotes, and doubled quotes", async () => {
    const r = await all('a,b,c\n"x, y","line1\nline2","say ""hi"""\nnext,2,3\n');
    expect(r[0]).toEqual({ line: 2, fields: { a: "x, y", b: "line1\nline2", c: 'say "hi"' } });
    expect(r[1]).toEqual({ line: 4, fields: { a: "next", b: "2", c: "3" } });
  });

  it("handles CRLF and a missing final newline", async () => {
    expect(await all("a,b\r\n1,2\r\n3,4")).toEqual([
      { line: 2, fields: { a: "1", b: "2" } },
      { line: 3, fields: { a: "3", b: "4" } },
    ]);
  });

  it("can refuse a last record that has no line break, since a cut-off download looks like that", async () => {
    const strict = async (text: string) => {
      const out = [];
      for await (const r of readCsv(chunks(text), { requireFinalNewline: true })) out.push(r);
      return out;
    };
    expect(await strict("a,b\n1,2\n3,4")).toEqual([
      { line: 2, fields: { a: "1", b: "2" } },
      { line: 3, error: "unterminated-line" },
    ]);
    expect(await strict("a,b\r\n1,2\r\n")).toEqual([{ line: 2, fields: { a: "1", b: "2" } }]);
  });

  it("splits records across chunk boundaries", async () => {
    const text = 'a,b\n"Möbel, ""groß""",2\nx,"y\nz"\n';
    expect(await all(text, 1)).toEqual(await all(text));
  });

  it("reports a row with the wrong number of columns and continues", async () => {
    expect(await all("a,b\n1,2\n1,2,3\n4,5\n")).toEqual([
      { line: 2, fields: { a: "1", b: "2" } },
      { line: 3, error: "column-count" },
      { line: 4, fields: { a: "4", b: "5" } },
    ]);
  });

  it("reports an unterminated quote at the end of input", async () => {
    expect(await all('a,b\n1,2\n3,"cut off')).toEqual([
      { line: 2, fields: { a: "1", b: "2" } },
      { line: 3, error: "unterminated-quote" },
    ]);
  });

  it("ignores blank lines", async () => {
    expect(await all("a\n1\n\n2\n")).toEqual([
      { line: 2, fields: { a: "1" } },
      { line: 4, fields: { a: "2" } },
    ]);
  });
});

describe("maybeGunzip", () => {
  async function text(input: AsyncIterable<Uint8Array>): Promise<string> {
    const parts: Uint8Array[] = [];
    for await (const c of input) parts.push(c);
    return Buffer.concat(parts).toString("utf8");
  }
  async function* one(bytes: Uint8Array): AsyncGenerator<Uint8Array> {
    yield bytes;
  }

  it("gunzips gzip input", async () => {
    expect(await text(maybeGunzip(one(gzipSync("a,b\n1,2\n"))))).toBe("a,b\n1,2\n");
  });

  it("passes plain input through", async () => {
    expect(await text(maybeGunzip(one(new TextEncoder().encode("a,b\n"))))).toBe("a,b\n");
  });
});
