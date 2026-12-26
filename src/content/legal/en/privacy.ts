import { companyDisplayName, type SiteConfig } from "@/config/site";
import { paymentsEnabled } from "@/billing/config";
import type { LegalBlock, LegalDoc, LegalText } from "@/content/legal";
import { MARKET_CHOICE_KEY } from "@/lib/market-choice";
import { contactFacts, emailLink, LEGAL_UPDATED, legalLink, orPending } from "./shared";

// Every statement here describes what the code does today. Before changing
// what the site collects, stores or sends to another company, change this
// text in the same commit. Where to look: src/auth (accounts, cookies),
// src/designs (what a design keeps), src/agent (what goes to the model and
// the image service), src/usage and src/app/api/track (records and page
// views), src/app/go (link clicks), supabase/migrations (what is deleted).

/** "Orders and payments": only while payments are on. */
function ordersSection(): { heading: string; body: LegalBlock[] } {
  return {
    heading: "Orders and payments",
    body: [
      "When you buy a package, we keep an order: your email address, the package, the amount and currency, the order's status and any refund, the ids Stripe gives the checkout and the payment, and the time you agreed that the package starts at once, with the version of that wording.",
      "Stripe takes the payment. Your card details go to Stripe only; we never receive or keep them. Stripe processes the payment for us, and for its own legal duties, such as preventing fraud, under its own privacy policy.",
      "We use the order to give you the package, to answer questions about it and to keep the records the law requires. The legal basis is the contract with you and our legal duty to keep accounting records.",
      "When a package is ready or a refund is made, we send you an email about it through Resend. We send no marketing emails.",
      "Orders are kept for 10 years after the end of the year of the order, as tax law requires (10 years in Germany, 6 in the United Kingdom; we keep them for the longer). They are kept when you delete your account, without the link to it.",
    ],
  };
}

export function privacy({ name: brand, company }: SiteConfig, payments: boolean = paymentsEnabled()): LegalDoc {
  const email = emailLink(company.contactEmail);

  return {
    title: "Privacy policy",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "In short",
        body: [
          {
            type: "list",
            items: [
              "You can read this site without an account. An account is needed only to use the design tools.",
              "We keep your account details, the room photos you upload and the designs made from them, so that the tools work and you can come back to your designs.",
              "To make a design, your photo and your messages are sent to the companies named below, which run the chat agent and generate the pictures.",
              "There is no advertising, no third-party analytics and no tracking across other sites. Page views are counted without cookies.",
              "You can delete a design, or your whole account, yourself at any time.",
            ],
          },
        ],
      },
      {
        heading: "Who is responsible",
        body: [
          `${brand} is run by ${companyDisplayName(company)}, a company registered in ${company.country} under company number ${orPending(company.registrationNumber)}. It is the controller of your personal data under the EU GDPR and the UK GDPR, which means it decides how and why the data is used.`,
          contactFacts(company),
          "Write to this address with any question about your data, or to use the rights set out further down.",
        ],
      },
      {
        heading: "What we collect and why",
        body: [
          "The table lists everything the site collects, what it is used for and the lawful basis for using it. The sections after it give the detail.",
          {
            type: "table",
            caption: "What we collect, why, and on what lawful basis",
            columns: ["Data", "What it includes", "Why we use it", "Lawful basis"],
            rows: [
              [
                "Account details",
                "Your email address, your name if you give one, your market (United Kingdom or Germany) and the date the account was created. Your password is kept only as a hash by our sign-in provider.",
                "To create your account, sign you in and send the emails about the account itself.",
                "Contract: we need it to provide the account you asked for.",
              ],
              [
                "What you send to a tool",
                "The room photos and reference pictures you upload, your messages to the chat agent, and the brief you set beside the chat.",
                "To make the design you ask for.",
                "Contract: we need it to provide the tool you are using.",
              ],
              [
                "Saved designs",
                "Your room photo, the generated picture, the brief, the list of products with prices and a total, the tool and the date.",
                "To keep your designs in your account so that you can come back to them.",
                "Contract: the design history is part of the account.",
              ],
              [
                "Usage and cost records",
                "For each use of a tool: your account, the tool, the time, how much text was processed, whether a picture was made and what it cost us.",
                "To count your free designs for the month, to keep to a daily limit on what the tools cost, and to know what the service costs to run.",
                "Legitimate interests: running the service within its limits and controlling its cost.",
              ],
              [
                "Page views",
                "The page, the website you came from (host name only), your country, the date and a visitor code that changes every day. Your IP address is not stored.",
                "To see which pages are read and roughly how many people visit.",
                "Legitimate interests: understanding how the site is used, without identifying anyone.",
              ],
              [
                "Outbound link clicks",
                "The product, the retailer, the address of the link, the design it came from, the time and, if you are signed in, your account.",
                "To count how often retailer links are followed. No retailer links are live yet.",
                "Legitimate interests: knowing which links are used and, later, accounting for commission.",
              ],
              [
                "Your country, for the market",
                "The country our host derives from your IP address, as a two-letter code.",
                "To start the tools and the pricing page in the market for your country. It is not stored for this.",
                "Legitimate interests: showing you shops that can deliver to you.",
              ],
              [
                "Request logs kept by our host",
                "Normally your IP address, the page requested, the time and your browser type.",
                "To deliver the site and keep it secure.",
                "Legitimate interests: operating and protecting the site.",
              ],
            ],
          },
          "You do not have to give us any of this. Without an email address there can be no account, and without a photo there can be no design.",
          "We do not sell your data, we do not use it for advertising, and we make no decisions about you by automated means that have a legal or similarly significant effect.",
        ],
      },
      {
        heading: "Accounts and sign-in",
        body: [
          "An account is optional. You can create one with an email address and a password, or with a Google account.",
          "If you use a password, our sign-in provider stores it only as a hash, which we cannot read. If you use Google, Google passes on your name, your email address and the address of your profile picture. We use the name and the email address. The picture address stays in the sign-in record and is not used.",
          "We send emails about the account itself only: a link to confirm your address and, when you ask for one, a link to choose a new password. We send no marketing emails.",
          "The people who run the service can see, on an internal page, each account's email address, name, creation date, market, number of designs and what its use of the tools has cost, and the list of an account's designs with their titles, dates and totals. That page does not show your pictures.",
        ],
      },
      {
        heading: "Photos, messages and designs",
        body: [
          "The chat and the photo upload work only when you are signed in and your email address is confirmed.",
          "Before a photo leaves your browser, the page redraws it as a JPEG no larger than 2,048 pixels on its long side. This removes the camera's metadata, such as the place the photo was taken.",
          "The photo, and a reference picture if you add one, is then stored by our image provider, fal, for one day. Each time you send a message, the conversation so far, your brief and those pictures are passed to Anthropic, whose service writes the agent's replies. When the agent makes a picture, the photo, the reference picture, the pictures of the products and a written instruction are passed to fal, which generates it.",
          "Pictures held by fal are reached through a web address, not a sign-in. That address is sent only to your browser, to us and to the two providers.",
          "The conversation itself is not stored by us. It lives in the page in your browser and is gone when you reload or close it.",
          "When a picture has been made, we copy your room photo and the generated picture into private storage in your account and save the design with them: the brief (market, room type, style, budget and your written requirements), the list of products with prices, the total, the tool and the date. The pictures are shown through this site, and only to your own signed-in session.",
          "Please upload photos of rooms only. Do not upload photos that show people, documents or anything else you would not want to share.",
        ],
      },
      {
        heading: "How page views are counted",
        body: [
          "The site counts page views itself. No other company is involved, and no cookie or other identifier is stored in your browser.",
          "For each page view we store the path of the page (without anything after a question mark, and with any identifier in it removed), the website you came from if there was one (only its host name, never the full address), the country your request came from as our host reports it, and the date and time.",
          "To tell one visitor from another within a single day, we also store a code computed from your IP address, your browser type and a secret value that is different every day. Only the code is kept. The IP address itself is not stored, and because the secret changes, the same visitor gets a different code the next day, so visits on different days cannot be joined up.",
          "Page views are not linked to your account. Nothing is counted when your browser sends a Do Not Track or Global Privacy Control signal.",
        ],
      },
      {
        heading: "Your country and the shops you see",
        body: [
          "The shops differ from country to country, so the tools and the pricing page start in the market for your country: the United Kingdom or Germany. Our host tells the site which country a request came from, derived from your IP address. We use it only to pick that market and, where there is no market for your country, to tell you that the shops shown may not deliver there.",
          "For this, the country is not stored: it is not saved with your account or your designs, and it is not passed to any other company. Page views record the country separately, as described above. We rely on our legitimate interests: showing you shops that can deliver to you.",
          [
            `If you choose a market yourself in a tool, your browser keeps that choice in its local storage under the name ${MARKET_CHOICE_KEY}, so that your next visit starts there. It holds only the market's code and is never sent to us. The `,
            legalLink("cookies", "cookie policy"),
            " lists it with everything else the site stores in your browser.",
          ],
        ],
      },
      {
        heading: "Links to retailers",
        body: [
          "Shopping lists are built to link to retailers' websites. No retailer links are live yet: the products shown today are illustrative and have no links.",
          [
            "When links are added, each one will pass through this site first, which records the click as described in the table above and then sends you on to the retailer. From there the retailer's own privacy policy applies. The retailer may pay us a commission, as the ",
            legalLink("affiliate-disclosure", "affiliate disclosure"),
            " explains.",
          ],
        ],
      },
      ...(payments ? [ordersSection()] : []),
      {
        heading: "Who processes data for us",
        body: [
          "We use the following companies to run the service. Each receives only what its part of the service needs.",
          {
            type: "table",
            caption: "Who processes data for us, and what each one handles",
            columns: ["Company", "What it handles"],
            rows: [
              [
                "Supabase",
                "Sign-in, the database (accounts, designs and the records described above) and the private file storage for your pictures.",
              ],
              [
                "Vercel",
                "Hosting of this site. It handles every request, keeps request logs and tells us the country a request comes from.",
              ],
              [
                "Anthropic",
                "Runs the chat agent. It receives your messages, your brief, the room photo and any reference picture.",
              ],
              [
                "fal",
                "Stores uploaded pictures for one day and generates the pictures. It receives the room photo, any reference picture, the product pictures and a written instruction.",
              ],
              [
                "Google",
                "Only if you choose to sign in with Google: it confirms who you are to our sign-in provider. Google does this under its own privacy policy.",
              ],
              ...(payments
                ? ([
                    [
                      "Stripe",
                      "Takes the payments for packages. It receives your email address, the package and the amount, and your card details, which only Stripe sees.",
                    ],
                    [
                      "Resend",
                      "Sends the emails about orders: that a package is ready, and refunds. It receives your email address and the text of the email.",
                    ],
                  ] satisfies LegalText[][])
                : []),
            ],
          },
          "We share data with nobody else, unless the law requires us to.",
        ],
      },
      {
        heading: "Transfers to other countries",
        body: [
          "These providers may process data outside the United Kingdom and the European Economic Area, including in the United States. Where they do, the transfer relies on the safeguards those providers offer for international transfers. Write to us if you want to know more about a particular provider.",
        ],
      },
      {
        heading: "How long we keep it",
        body: [
          {
            type: "list",
            items: [
              "Account details: until you delete the account.",
              "Designs and their pictures: until you delete the design or the account. You can delete a single design on its page.",
              "Deleting the account deletes your profile, every design in your history, their shopping lists and their pictures. You do this yourself under Settings.",
              "Uploaded pictures at fal: one day. The generated picture is held by fal under its own storage rules; the lasting copy is the one in your account.",
              "Messages: not stored by us. Anthropic and fal keep what they receive for as long as their own terms provide.",
              "Usage records and link clicks: kept after an account is deleted, but without anything that links them to you. They have no fixed date of deletion yet.",
              "Page views: kept as statistics, with no fixed date of deletion yet. They contain nothing that identifies you.",
              "Request logs: kept by our host for as long as its own rules provide.",
              ...(payments
                ? [
                    "Orders: 10 years after the end of the year of the order, also after the account is deleted, for tax records.",
                  ]
                : []),
            ],
          },
          "A provider's backups may hold a copy for a limited time after something has been deleted.",
        ],
      },
      {
        heading: "Cookies",
        body: [
          [
            "The site sets only the cookies needed for signing in. There are no advertising or analytics cookies. The ",
            legalLink("cookies", "cookie policy"),
            " lists every cookie and storage item by name.",
          ],
        ],
      },
      {
        heading: "Your rights",
        body: [
          "Under the EU GDPR and the UK GDPR you have the right to:",
          {
            type: "list",
            items: [
              "access the personal data we hold about you and receive a copy of your data;",
              "have incorrect data corrected;",
              "have your data deleted;",
              "have its use restricted;",
              "receive the data you gave us in a portable form;",
              "object to any use that rests on our legitimate interests, which covers the records and counts described above.",
            ],
          },
          "Some of this you can do yourself: change your name and market under Settings, delete a design on its page, and delete the whole account under Settings.",
          [
            "For anything else, write to ",
            email,
            " from the address of your account. We will answer within one month, as the law requires, and it costs nothing.",
          ],
        ],
      },
      {
        heading: "Complaints",
        body: [
          "If you are unhappy with how we handle your data, please tell us first so that we can put it right. You also have the right to complain to a data protection authority:",
          {
            type: "list",
            items: [
              [
                "in the United Kingdom, the Information Commissioner's Office (",
                { text: "ico.org.uk", href: "https://ico.org.uk" },
                ");",
              ],
              "in the European Union, the data protection authority of the country where you live or work (in Germany, the authority of your federal state);",
              [
                "in Bulgaria, where the company is established, the Commission for Personal Data Protection (",
                { text: "cpdp.bg", href: "https://www.cpdp.bg" },
                ").",
              ],
            ],
          },
        ],
      },
      {
        heading: "Children",
        body: [
          `${brand} is not directed at anyone under 16, and we do not knowingly collect data from children. The site does not ask for your age. If you believe a child has created an account, write to us and we will delete it.`,
        ],
      },
      {
        heading: "What is not active yet",
        body: [
          {
            type: "list",
            items: [
              ...(payments
                ? []
                : ["Payments. The service is free and takes no payments, so we hold no payment details."]),
              "Affiliate tracking. No affiliate network is connected, and no purchase you make anywhere is reported to us.",
            ],
          },
          payments
            ? "This policy will be updated before it starts."
            : "This policy will be updated before either of them starts.",
        ],
      },
      {
        heading: "Changes to this policy",
        body: [
          "We will update this page whenever what the site does with data changes. The date at the top shows when the text was last changed.",
        ],
      },
    ],
  };
}
