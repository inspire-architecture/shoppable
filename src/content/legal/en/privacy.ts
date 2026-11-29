import type { LegalDoc } from "@/content/legal";
import { brand, company, orPending } from "./shared";

export const privacy: LegalDoc = {
  title: "Privacy policy",
  updated: "2026-11-29",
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
        "The public pages of this site are static. They have no accounts and do not ask you for any personal data. The tool pages have a chat and a photo upload that work only with an access code; they are described in the next section.",
        "The site sets no cookies and uses no analytics, advertising or tracking scripts. Fonts and images are served from this site, not from third parties.",
      ],
    },
    {
      heading: "Testing the tools with an access code",
      body: [
        "The tools are in development. Their chat and their photo upload work only with an access code, which is given to people who test them. Without the code nothing can be sent.",
        "If you test a tool, the photos you upload are sent to an external image service, which stores them for one day and produces the edited picture. Your messages, the settings beside the chat and the photos are sent to an external AI service, which writes the replies. The pictures are shown to you through this site.",
        "The conversation is kept in your browser only and is gone when you reload or close the page. The access code is kept in your browser's session storage until you close the tab or choose to forget it. No account is created and no cookie is set.",
        "The services are not named here yet. This section will be completed, with the names of the services and how long each keeps data, before anyone outside the team is given a code.",
      ],
    },
    {
      heading: "Server logs",
      body: [
        "The company that hosts this site keeps standard server logs. These can include your IP address, the page you requested, the time of the request and your browser type. The host keeps them to run and secure the service.",
        "Beyond these server logs kept by the host, the site collects no personal data. We do not combine the logs with other data or use them to identify visitors.",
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
        "We will update this page when the site changes. The date at the top shows when the text was last changed.",
      ],
    },
  ],
};
