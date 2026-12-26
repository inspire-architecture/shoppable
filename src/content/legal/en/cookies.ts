import { RETURN_COOKIE, returnCookieOptions } from "@/auth/cookies";
import type { SiteConfig } from "@/config/site";
import type { LegalDoc, LegalText } from "@/content/legal";
import { COOKIE_NOTICE_KEY } from "@/lib/cookie-notice";
import { MARKET_CHOICE_KEY } from "@/lib/market-choice";
import { emailLink, LEGAL_UPDATED, legalLink, SESSION_COOKIE_DAYS } from "./shared";

// The table must list everything the site stores in a browser, and nothing
// else. The session cookies are written by @supabase/ssr with the options in
// src/auth/cookies.ts (the library's own lifetime is 400 days); the return
// cookie is set in src/auth/actions.ts. Add a row in the same commit as any
// new cookie, localStorage or sessionStorage key.

const NECESSARY = "Strictly necessary";


export function cookies({ name: brand, company }: SiteConfig): LegalDoc {
  const returnMinutes = Math.round(returnCookieOptions().maxAge / 60);

  const rows: LegalText[][] = [
    [
      "sb-<project>-auth-token",
      "Keeps you signed in. It holds the session that our sign-in provider issued for your account. A long session is split over several cookies, whose names end in .0, .1 and so on. Scripts in the page cannot read it.",
      `Set when you sign in and renewed while you use the site. Removed when you sign out or delete your account; otherwise it expires ${SESSION_COOKIE_DAYS} days after it was last renewed.`,
      NECESSARY,
    ],
    [
      "sb-<project>-auth-token-code-verifier",
      "A one-time security code. It proves that the browser finishing a sign-in, a new account or a password link is the one that started it. Its name can also carry the number of the sign-in attempt before “code-verifier”.",
      `Set when you create an account, ask for a password link or start signing in with Google. Removed when a sign-in with Google is completed or when you sign out; otherwise it expires after ${SESSION_COOKIE_DAYS} days.`,
      NECESSARY,
    ],
    [
      RETURN_COOKIE,
      "Remembers which page of this site to bring you back to after you sign in.",
      `Set when you create an account or start signing in with Google. Removed when you come back; otherwise it expires after ${returnMinutes} minutes.`,
      NECESSARY,
    ],
    [
      COOKIE_NOTICE_KEY,
      "Remembers that you have seen the cookie notice, so that it is not shown again. It is an entry in your browser's local storage, not a cookie: it stays in your browser, is never sent to us and holds nothing that identifies you.",
      "Set when you press OK on the notice. Kept until you clear this site's data in your browser.",
      NECESSARY,
    ],
    [
      MARKET_CHOICE_KEY,
      "Remembers the market (United Kingdom or Germany) you chose yourself in a tool, so that your next visit starts there. It is an entry in your browser's local storage, not a cookie: it holds only the market's code, stays in your browser and is never sent to us.",
      "Set when you choose a market in a tool. Kept until you clear this site's data in your browser.",
      NECESSARY,
    ],
  ];

  return {
    title: "Cookie policy",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "In short",
        body: [
          `${brand} sets only the cookies needed for signing in. A visitor who never signs in, creates an account or asks for a password link gets no cookie at all. There are no advertising cookies and no analytics cookies, so there is nothing optional to accept or refuse.`,
        ],
      },
      {
        heading: "What this site stores in your browser",
        body: [
          "This is the complete list: three kinds of cookie, and two entries in your browser's local storage. “<project>” stands for the identifier of our project at the sign-in provider, which is the same for every visitor.",
          {
            type: "table",
            caption: "What this site stores in your browser",
            columns: ["Name", "Purpose", "How long it lasts", "Type"],
            rows,
          },
          "All of these are first-party: they are set by this site and sent only to this site. None of them follows you to other websites.",
          "The conversation with a design tool is not stored in your browser's storage. It is held in the open page and is gone when you reload or close it.",
        ],
      },
      {
        heading: "No advertising or analytics cookies",
        body: [
          [
            "The site loads no advertising, no third-party analytics and no tracking scripts from other companies. Page views are counted without cookies and without storing anything in your browser. The ",
            legalLink("privacy", "privacy policy"),
            " explains how.",
          ],
        ],
      },
      {
        heading: "Signing in with Google",
        body: [
          "If you choose to sign in with Google, you pass through Google's own pages on the way. Google sets its own cookies there, under its own policy. They are not set by this site, and this site cannot read them.",
        ],
      },
      {
        heading: "How to clear cookies",
        body: [
          "Signing out removes the session cookies. You can also delete or block cookies in the settings of your browser, usually under “Privacy” or “Site data”, for this site alone or for all sites.",
          "Deleting the cookies signs you out. If you block them, the rest of the site still works, but you cannot sign in or use the design tools.",
        ],
      },
      {
        heading: "If this changes",
        body: [
          "If we ever add cookies that are not strictly necessary, such as analytics or advertising cookies, this page will change and we will ask for your consent first. Nothing of that kind will be set before you have agreed.",
          ["Questions about cookies: ", emailLink(company.contactEmail), "."],
        ],
      },
    ],
  };
}
