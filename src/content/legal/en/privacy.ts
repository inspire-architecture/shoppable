import type { LegalDoc } from "@/content/legal";
import { brand, company, orPending } from "./shared";

export const privacy: LegalDoc = {
  title: "Privacy policy",
  updated: "2026-11-30",
  sections: [
    {
      heading: "Who is responsible",
      body: [
        `${brand} is operated by ${company.legalName}, a company registered in ${company.country}. The company details are on the imprint page.`,
        `Contact for privacy questions: ${orPending(company.contactEmail)}`,
      ],
    },
    {
      heading: "What this site collects today",
      body: [
        "The public pages of this site ask you for no personal data and can be read without an account. You can create an account; what an account stores is set out in the next section. The tool pages have a chat and a photo upload that work only with an access code; they are described in the section after that.",
        "The site uses no analytics, advertising or tracking scripts. Fonts and images are served from this site, not from third parties. The only cookies the site sets are the ones that keep you signed in to an account. A visitor who does not sign in gets no cookie at all.",
      ],
    },
    {
      heading: "Accounts",
      body: [
        "An account is optional. You can create one with an email address and a password, or with a Google account.",
        "For an account we store your email address, your name if Google passes one on or you enter one, the market you choose (United Kingdom or Germany) and the date the account was created. If you use a password, the sign-in service stores it as a salted hash, which we cannot read. If you use Google, Google tells us your name, your email address and the address of your profile picture; the picture address is kept with the sign-in record and is not used.",
        "When you make a design while signed in, it is kept in your account so that you can come back to it: the room photo you uploaded, the picture that was made from it, the settings you chose, the list of products with their prices, and the date. The pictures are kept in private storage that only your own session can read.",
        "We use these details to sign you in and to show you your own account. We send emails about the account itself only: a link to confirm your address and, when you ask for one, a link to choose a new password.",
        "When you sign in, the site sets cookies that hold your session. They are strictly necessary for signing in, cannot be read by scripts in the page and are removed when you sign out. While you are signing in, one more short-lived cookie remembers which page to bring you back to. None of them is used for analytics or advertising, which is why there is no cookie banner.",
        "You can delete a single design on its page, and the whole account under Settings. Deleting the account deletes your profile, every design in your history and their pictures. Records of how the tools were used are kept without anything that identifies you.",
        "Account data is kept by an external database and sign-in service that works on our behalf. It is not named here yet; its name, its location and how long it keeps data will be added before accounts are offered to the public.",
      ],
    },
    {
      heading: "Testing the tools with an access code",
      body: [
        "The tools are in development. Their chat and their photo upload work only with an access code, which is given to people who test them. Without the code nothing can be sent.",
        "If you test a tool, the photos you upload are sent to an external image service, which stores them for one day and produces the edited picture. Your messages, the settings beside the chat and the photos are sent to an external AI service, which writes the replies. The pictures are shown to you through this site.",
        "The conversation is kept in your browser only and is gone when you reload or close the page. The access code is kept in your browser's session storage until you close the tab or choose to forget it. Testing a tool with a code needs no account and sets no cookie.",
        "The services are not named here yet. This section will be completed, with the names of the services and how long each keeps data, before anyone outside the team is given a code.",
      ],
    },
    {
      heading: "Server logs",
      body: [
        "The company that hosts this site keeps standard server logs. These can include your IP address, the page you requested, the time of the request and your browser type. The host keeps them to run and secure the service.",
        "Beyond these server logs kept by the host and what an account stores, the site collects no personal data. We do not combine the logs with other data or use them to identify visitors.",
      ],
    },
    {
      heading: "Links to retailers",
      body: [
        "Shopping lists can link to retailers' websites. When you follow such a link you leave this site, and the retailer's own privacy policy applies from then on.",
      ],
    },
    {
      heading: "When the design tool opens",
      body: [
        "The design tool will let you upload photos of your rooms. It is not open yet. Before it opens, this policy will be updated to explain what is collected, why, where it is stored and for how long, and how to use your rights under the GDPR and the UK GDPR.",
      ],
    },
    {
      heading: "Changes to this policy",
      body: [
        "This policy is a draft. It has not been reviewed by a lawyer yet and will be revised before accounts and the tools are offered to the public.",
        "We will update this page when the site changes. The date at the top shows when the text was last changed.",
      ],
    },
  ],
};
