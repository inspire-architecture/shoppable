// How a signed-in user is shown. No server code, so client components may use it.

/** The letter in the account button: the first of the name, or else of the email. */
export function accountInitial(name: string | null, email: string): string {
  const source = name?.trim() || email.trim();
  const first = Array.from(source)[0] ?? "";
  return /[\p{L}\p{N}]/u.test(first) ? first.toLocaleUpperCase() : "?";
}

/** What the header's account menu is told about the visitor. */
export type AccountSummary =
  | { signedIn: false }
  | {
      signedIn: true;
      name: string | null;
      initial: string;
      /** Present, and true, for an administrator only: the menu then links to the admin panel. */
      admin?: true;
    };
