import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";

// A streaming CSV reader (RFC 4180): quoted fields may hold commas, quotes
// (doubled) and line breaks. It never holds the whole feed in memory, and a
// broken row is reported and skipped instead of stopping the import.

export type CsvRecord =
  | { line: number; fields: Record<string, string> }
  | { line: number; error: "column-count" | "unterminated-quote" | "unterminated-line" };

export type ReadCsvOptions = {
  /**
   * Report a last record that is not followed by a line break as an error
   * instead of reading it. A download cut off inside the last column still has
   * the right number of columns, with a shortened value ("1299.00" → "12").
   */
  requireFinalNewline?: boolean;
};

export async function* readCsv(
  input: AsyncIterable<Uint8Array | string>,
  options: ReadCsvOptions = {},
): AsyncGenerator<CsvRecord> {
  const decoder = new TextDecoder("utf-8");
  let header: string[] | null = null;
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let quotedField = false;
  // After a closing quote: the next character decides whether it was "" (a literal quote).
  let pendingQuote = false;
  let line = 1;
  let rowStart = 1;
  let previousWasCR = false;

  function* finishRow(): Generator<CsvRecord> {
    row.push(field);
    const blank = row.length === 1 && row[0] === "" && !quotedField;
    const fields = row;
    const start = rowStart;
    row = [];
    field = "";
    quotedField = false;
    if (blank) return;
    if (header === null) {
      header = fields.map((h, i) => (i === 0 ? h.replace(/^\uFEFF/, "") : h).trim());
      return;
    }
    if (fields.length !== header.length) {
      yield { line: start, error: "column-count" };
      return;
    }
    const record: Record<string, string> = {};
    header.forEach((name, i) => {
      record[name] = fields[i];
    });
    yield { line: start, fields: record };
  }

  function* take(text: string): Generator<CsvRecord> {
    for (const ch of text) {
      if (pendingQuote) {
        pendingQuote = false;
        if (ch === '"') {
          field += '"';
          inQuotes = true;
          continue;
        }
      }
      if (inQuotes) {
        if (ch === '"') {
          inQuotes = false;
          pendingQuote = true;
        } else {
          if (ch === "\n") line++;
          field += ch;
        }
        continue;
      }
      if (ch === "\r") {
        previousWasCR = true;
        line++;
        yield* finishRow();
        rowStart = line;
        continue;
      }
      if (ch === "\n") {
        if (previousWasCR) {
          previousWasCR = false;
          continue;
        }
        line++;
        yield* finishRow();
        rowStart = line;
        continue;
      }
      previousWasCR = false;
      if (ch === '"' && field === "" && !quotedField) {
        inQuotes = true;
        quotedField = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
        quotedField = false;
      } else {
        field += ch;
      }
    }
  }

  for await (const chunk of input) {
    yield* take(typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true }));
  }
  yield* take(decoder.decode());
  if (inQuotes) {
    yield { line: rowStart, error: "unterminated-quote" };
    return;
  }
  if (field !== "" || row.length > 0 || quotedField) {
    if (options.requireFinalNewline && header !== null) {
      yield { line: rowStart, error: "unterminated-line" };
      return;
    }
    yield* finishRow();
  }
}

/** Decompresses gzip input (it starts with 1f 8b); passes anything else through. */
export async function* maybeGunzip(input: AsyncIterable<Uint8Array>): AsyncGenerator<Uint8Array> {
  const iterator = input[Symbol.asyncIterator]();
  const first = await iterator.next();
  if (first.done) return;
  const rest: AsyncIterable<Uint8Array> = {
    async *[Symbol.asyncIterator]() {
      yield first.value;
      for (let n = await iterator.next(); !n.done; n = await iterator.next()) yield n.value;
    },
  };
  const head = first.value;
  if (head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b) {
    for await (const chunk of Readable.from(rest).pipe(createGunzip())) yield chunk as Uint8Array;
  } else {
    yield* rest;
  }
}
