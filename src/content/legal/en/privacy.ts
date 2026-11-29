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
        "This site is a set of static pages. It has no accounts, no forms and no upload feature, and it does not ask you for any personal data.",
        "The site sets no cookies and uses no analytics, advertising or tracking scripts. Fonts and images are served from this site, not from third parties.",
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
