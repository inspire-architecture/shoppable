// Reading the query string of the sign-in pages. Nothing from it is shown as
// it is: a return path is checked, and a notice is one of a fixed set of keys.

export type AuthQuery = Promise<Record<string, string | string[] | undefined>>;

export function first(value: string | string[] | undefined): string | null {
  const one = Array.isArray(value) ? value[0] : value;
  return typeof one === "string" ? one : null;
}
