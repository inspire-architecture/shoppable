import { RETURN_COOKIE, returnCookieOptions } from "@/auth/cookies";
import type { SiteConfig } from "@/config/site";
import type { LegalDoc, LegalText } from "@/content/legal";
import { COOKIE_NOTICE_KEY } from "@/lib/cookie-notice";
import { MARKET_CHOICE_KEY } from "@/lib/market-choice";
import { LEGAL_UPDATED, SESSION_COOKIE_DAYS } from "../en/shared";
import { emailLinkDe, legalLinkDe, TRANSLATION_NOTE } from "./shared";

// The German text of ../en/cookies.ts: the same table, row for row. Add a row
// to both in the same commit as any new cookie or storage key.

const NECESSARY = "Unbedingt erforderlich";

export function cookiesDe({ name: brand, company }: SiteConfig): LegalDoc {
  const returnMinutes = Math.round(returnCookieOptions().maxAge / 60);

  const rows: LegalText[][] = [
    [
      "sb-<project>-auth-token",
      "Hält Sie angemeldet. Es enthält die Sitzung, die unser Anmeldedienst für Ihr Konto ausgestellt hat. Eine lange Sitzung wird auf mehrere Cookies verteilt, deren Namen auf .0, .1 und so weiter enden. Skripte auf der Seite können es nicht lesen.",
      `Wird bei der Anmeldung gesetzt und erneuert, solange Sie die Website nutzen. Wird entfernt, wenn Sie sich abmelden oder Ihr Konto löschen; sonst läuft es ${SESSION_COOKIE_DAYS} Tage nach der letzten Erneuerung ab.`,
      NECESSARY,
    ],
    [
      "sb-<project>-auth-token-code-verifier",
      "Ein einmaliger Sicherheitscode. Er belegt, dass der Browser, der eine Anmeldung, ein neues Konto oder einen Passwort-Link abschließt, derselbe ist, der damit begonnen hat. Sein Name kann vor „code-verifier“ auch die Nummer des Anmeldeversuchs enthalten.",
      `Wird gesetzt, wenn Sie ein Konto erstellen, einen Passwort-Link anfordern oder die Anmeldung mit Google beginnen. Wird entfernt, wenn eine Anmeldung mit Google abgeschlossen ist oder Sie sich abmelden; sonst läuft es nach ${SESSION_COOKIE_DAYS} Tagen ab.`,
      NECESSARY,
    ],
    [
      RETURN_COOKIE,
      "Merkt sich, auf welche Seite dieser Website Sie nach der Anmeldung zurückkehren.",
      `Wird gesetzt, wenn Sie ein Konto erstellen oder die Anmeldung mit Google beginnen. Wird entfernt, wenn Sie zurückkommen; sonst läuft es nach ${returnMinutes} Minuten ab.`,
      NECESSARY,
    ],
    [
      COOKIE_NOTICE_KEY,
      "Merkt sich, dass Sie den Cookie-Hinweis gesehen haben, damit er nicht noch einmal erscheint. Es ist ein Eintrag im lokalen Speicher Ihres Browsers, kein Cookie: Er bleibt in Ihrem Browser, wird nie an uns gesendet und enthält nichts, was Sie identifiziert.",
      "Wird gesetzt, wenn Sie im Hinweis auf OK drücken. Bleibt bestehen, bis Sie die Daten dieser Website in Ihrem Browser löschen.",
      NECESSARY,
    ],
    [
      MARKET_CHOICE_KEY,
      "Merkt sich den Markt (Vereinigtes Königreich oder Deutschland), den Sie in einem Werkzeug selbst gewählt haben, damit Ihr nächster Besuch dort beginnt. Es ist ein Eintrag im lokalen Speicher Ihres Browsers, kein Cookie: Er enthält nur das Kürzel des Marktes, bleibt in Ihrem Browser und wird nie an uns gesendet.",
      "Wird gesetzt, wenn Sie in einem Werkzeug einen Markt wählen. Bleibt bestehen, bis Sie die Daten dieser Website in Ihrem Browser löschen.",
      NECESSARY,
    ],
  ];

  return {
    title: "Cookie-Richtlinie",
    note: TRANSLATION_NOTE,
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Kurz gesagt",
        body: [
          `${brand} setzt nur die Cookies, die für die Anmeldung nötig sind. Wer sich nie anmeldet, kein Konto erstellt und keinen Passwort-Link anfordert, bekommt überhaupt kein Cookie. Es gibt keine Werbe- und keine Analyse-Cookies, daher gibt es nichts Optionales, das Sie annehmen oder ablehnen müssten.`,
        ],
      },
      {
        heading: "Was diese Website in Ihrem Browser speichert",
        body: [
          "Dies ist die vollständige Liste: drei Arten von Cookies und zwei Einträge im lokalen Speicher Ihres Browsers. „<project>“ steht für die Kennung unseres Projekts beim Anmeldedienst; sie ist für alle Besucher gleich.",
          {
            type: "table",
            caption: "Was diese Website in Ihrem Browser speichert",
            columns: ["Name", "Zweck", "Speicherdauer", "Art"],
            rows,
          },
          "Alle sind Erstanbieter-Cookies: Sie werden von dieser Website gesetzt und nur an diese Website gesendet. Keines davon folgt Ihnen auf andere Websites.",
          "Die Unterhaltung mit einem Einrichtungswerkzeug wird nicht im Speicher Ihres Browsers abgelegt. Sie besteht nur in der geöffneten Seite und ist weg, wenn Sie die Seite neu laden oder schließen.",
        ],
      },
      {
        heading: "Keine Werbe- oder Analyse-Cookies",
        body: [
          [
            "Die Website lädt keine Werbung, keine Analysedienste Dritter und keine Tracking-Skripte anderer Unternehmen. Seitenaufrufe werden ohne Cookies gezählt und ohne etwas in Ihrem Browser zu speichern. Die ",
            legalLinkDe("privacy", "Datenschutzerklärung"),
            " erklärt, wie.",
          ],
        ],
      },
      {
        heading: "Anmeldung mit Google",
        body: [
          "Wenn Sie sich mit Google anmelden, führt Sie der Weg über Seiten von Google. Google setzt dort eigene Cookies, nach eigenen Regeln. Diese Website setzt sie nicht und kann sie nicht lesen.",
        ],
      },
      {
        heading: "Wie Sie Cookies löschen",
        body: [
          "Beim Abmelden werden die Sitzungs-Cookies entfernt. Sie können Cookies auch in den Einstellungen Ihres Browsers löschen oder blockieren, meist unter „Datenschutz“ oder „Websitedaten“, für diese Website allein oder für alle Websites.",
          "Wenn Sie die Cookies löschen, werden Sie abgemeldet. Wenn Sie sie blockieren, funktioniert der Rest der Website weiterhin, aber Sie können sich nicht anmelden und die Einrichtungswerkzeuge nicht nutzen.",
        ],
      },
      {
        heading: "Wenn sich das ändert",
        body: [
          "Sollten wir jemals Cookies hinzufügen, die nicht unbedingt erforderlich sind, etwa Analyse- oder Werbe-Cookies, ändert sich diese Seite, und wir bitten Sie vorher um Ihre Einwilligung. Nichts davon wird gesetzt, bevor Sie zugestimmt haben.",
          ["Fragen zu Cookies: ", emailLinkDe(company.contactEmail), "."],
        ],
      },
    ],
  };
}
