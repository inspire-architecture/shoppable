import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalDoc } from "@/content/legal";
import { countryName } from "@/i18n/countries";
import { LEGAL_UPDATED } from "../en/shared";
import { contactFactsDe, legalLinkDe, TRANSLATION_NOTE } from "./shared";

// The German text of ../en/terms.ts. Change both in the same commit.

export function termsDe({ name: brand, company }: SiteConfig): LegalDoc {
  const country = countryName(company.country, "de");

  return {
    title: "Nutzungsbedingungen",
    note: TRANSLATION_NOTE,
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Kurz gesagt",
        body: [
          {
            type: "list",
            items: [
              `${brand} ist in Entwicklung und im Rahmen eines kleinen monatlichen Kontingents kostenlos nutzbar.`,
              "Die Bilder, die es erstellt, sind Illustrationen. Messen Sie nach, bevor Sie etwas kaufen.",
              "Wir verkaufen keine Möbel. Sobald es Links zu Shops gibt, kaufen Sie beim Händler.",
              "Ihre Fotos bleiben Ihre, und Sie können Ihre Entwürfe und Ihr Konto jederzeit löschen.",
            ],
          },
        ],
      },
      {
        heading: "Wer wir sind",
        body: [
          [
            `${brand} wird von ${companyDisplayName(company)} betrieben, einem in ${country} eingetragenen Unternehmen. Die vollständigen Angaben zum Unternehmen stehen im `,
            legalLinkDe("imprint", "Impressum"),
            ".",
          ],
          "Wenn Sie ein Konto erstellen oder die Einrichtungswerkzeuge nutzen, stimmen Sie diesen Bedingungen zu. Wenn Sie nicht zustimmen, nutzen Sie sie bitte nicht.",
        ],
      },
      {
        heading: "Der Dienst ist in Entwicklung",
        body: [
          `${brand} richtet mit einem Chat-Assistenten ein Foto Ihres Raums ein und gibt Ihnen ein Bild und eine Liste der Produkte darauf. Der Dienst wird noch gebaut. Werkzeuge können sich ändern, eine Zeit lang nicht funktionieren oder wegfallen, und wir können den Dienst ohne Ankündigung pausieren.`,
          "Weil er noch nicht fertig ist, sollten Sie sich nicht darauf verlassen, dass Ihre Entwürfe nur hier aufbewahrt werden. Speichern Sie eine Kopie jedes Bildes, das Sie behalten möchten.",
        ],
      },
      {
        heading: "Ihr Konto",
        body: [
          {
            type: "list",
            items: [
              "Für die Werkzeuge brauchen Sie ein Konto mit einer E-Mail-Adresse, die Sie bestätigt haben.",
              "Geben Sie eine E-Mail-Adresse an, die Ihnen gehört, behalten Sie Ihr Passwort für sich und sagen Sie uns Bescheid, wenn Sie glauben, dass jemand anderes Ihr Konto benutzt hat.",
              "Ein Konto ist für eine Person. Der Dienst ist nicht für Personen unter 16 Jahren gedacht.",
              "Sie können Ihr Konto unter „Einstellungen“ löschen. Dann werden Ihr Profil, Ihre Entwürfe und deren Bilder gelöscht.",
              "Wir können ein Konto sperren oder schließen, das gegen diese Bedingungen verstößt.",
            ],
          },
        ],
      },
      {
        heading: "Was Sie dürfen und was nicht",
        body: [
          "Wenn Sie die Werkzeuge nutzen:",
          {
            type: "list",
            items: [
              "laden Sie nur Fotos hoch, die Sie hochladen dürfen;",
              "laden Sie keine Bilder der privaten Räume anderer Menschen ohne deren Erlaubnis hoch, und vermeiden Sie Fotos, auf denen Menschen zu sehen sind;",
              "laden Sie nichts Rechtswidriges hoch und fordern Sie nichts dergleichen an, und nutzen Sie die Werkzeuge nicht, um jemanden zu belästigen oder zu täuschen;",
              "versuchen Sie nicht, die Grenzen zu umgehen, auf Konten oder Entwürfe anderer zuzugreifen oder den Dienst zu überlasten oder zu zerlegen;",
              "bedienen Sie die Werkzeuge nicht mit Skripten oder anderen automatisierten Mitteln.",
            ],
          },
        ],
      },
      {
        heading: "Ihre Fotos und Ihre Entwürfe",
        body: [
          [
            "Ihre Fotos bleiben Ihre. Mit dem Hochladen erlauben Sie uns, ein Foto zu speichern und an die Dienstleister weiterzugeben, die den Assistenten betreiben und die Bilder erzeugen, und zwar nur, damit die Werkzeuge für Sie funktionieren. Die ",
            legalLinkDe("privacy", "Datenschutzerklärung"),
            " nennt diese Dienstleister.",
          ],
          "Sie dürfen die Bilder, die für Sie erstellt werden, für Ihre eigenen Zwecke nutzen, auch um sie zu teilen. Wir beanspruchen kein Eigentum daran. Wir zeigen Ihre Fotos und Ihre Entwürfe keinen anderen Nutzern und verwenden sie nicht als Beispiele.",
          "Die Bilder erzeugt ein KI-Modell, daher können wir nicht zusichern, dass ein Bild einzigartig ist oder dass niemand sonst ein ähnliches bekommt.",
        ],
      },
      {
        heading: "Die Bilder sind Illustrationen",
        body: [
          "Die Bilder sind KI-generierte Illustrationen davon, wie ein Raum aussehen könnte. Sie sind keine Pläne, keine Maße und keine fachliche Beratung.",
          {
            type: "list",
            items: [
              "Größen, Proportionen, Farben und Materialien auf einem Bild können vom echten Raum und vom echten Produkt abweichen.",
              "Ein Möbelstück, das auf dem Bild zu passen scheint, passt in Ihrem Raum vielleicht nicht. Messen Sie nach, bevor Sie kaufen.",
              "Das Bild kann Details des Raums verändern, etwa Wände, Fenster oder Böden, auch wenn es das nicht soll.",
            ],
          },
          "Auch die Antworten des Assistenten können falsch sein. Prüfen Sie alles, worauf es ankommt, bevor Sie danach handeln.",
        ],
      },
      {
        heading: "Beispielentwürfe und Demo-Produkte",
        body: [
          "Die Entwürfe in der Galerie sind Beispiele, und die Produkte, die die Werkzeuge derzeit einsetzen, stammen aus einem Demo-Katalog. Ihre Namen, Preise und Maße dienen der Veranschaulichung. Sie sind keine Angebote, kein Händler verkauft sie über diese Website, und sie haben keine Links.",
        ],
      },
      {
        heading: "Kostenloses Kontingent und Grenzen",
        body: [
          "Der Dienst ist kostenlos. Es gibt keine Zahlungen und nichts zu abonnieren.",
          "Jedes Konto hat pro Kalendermonat ein kostenloses Kontingent an Entwürfen; Ihre Kontoseite zeigt die aktuelle Zahl und wie viele Sie verbraucht haben. Außerdem begrenzen wir, was uns die Werkzeuge an einem Tag kosten dürfen, und pausieren sie für den Rest des Tages, sobald die Grenze erreicht ist.",
          "Das Kontingent und die Grenzen können sich jederzeit ändern. Falls jemals kostenpflichtige Tarife angeboten werden, werden diese Bedingungen vorher aktualisiert, und ohne Ihre Zustimmung wird nichts berechnet.",
        ],
      },
      {
        heading: "Links zu Händlern",
        body: [
          "Es sind noch keine Links zu Händlern aktiv. Sobald es sie gibt, führen sie zu Shops Dritter, die wir nicht betreiben.",
          {
            type: "list",
            items: [
              "Der Händler ist der Verkäufer. Ihr Vertrag über alles, was Sie kaufen, besteht mit dem Händler; er nimmt die Zahlung entgegen und kümmert sich um Lieferung, Rückgabe und Reklamationen zum Produkt.",
              "Preise und Verfügbarkeit legt der Händler fest, und sie können sich ändern. Es gilt der Preis, der beim Bestellen auf der Website des Händlers steht.",
              [
                "Wir erhalten unter Umständen eine Provision auf das, was Sie kaufen, ohne Kosten für Sie. Der ",
                legalLinkDe("affiliate-disclosure", "Hinweis zu Affiliate-Links"),
                " erklärt, wie.",
              ],
            ],
          },
        ],
      },
      {
        heading: "Unsere Verantwortung Ihnen gegenüber",
        body: [
          "Wir erbringen den Dienst mit angemessener Sorgfalt, aber er ist kostenlos, unfertig und wird so bereitgestellt, wie er ist. Wir versprechen nicht, dass er immer verfügbar ist, dass ein Bild zutrifft oder dass ein Entwurf für immer aufbewahrt wird.",
          "Nichts in diesen Bedingungen beschränkt oder schließt unsere Haftung aus, wo das Gesetz es nicht erlaubt. Dazu gehören die Haftung für Tod oder Körperverletzung durch unsere Fahrlässigkeit, für Betrug, für Vorsatz und grobe Fahrlässigkeit sowie alle Rechte, die Ihnen als Verbraucher zustehen und nicht genommen werden können.",
          "Im Übrigen haften wir, soweit das Gesetz es erlaubt, nur für Schäden, die eine vorhersehbare Folge davon waren, dass wir eine für den Dienst wesentliche Pflicht verletzt haben. Wir haften nicht für das, was Sie bei einem Händler kaufen, für ein Produkt, das nicht passt oder anders aussieht als auf einem Bild, oder für Schäden, die aus Ihrem eigenen Verstoß gegen diese Bedingungen entstehen.",
        ],
      },
      {
        heading: "Recht und Streitigkeiten",
        body: [
          "Für diese Bedingungen gilt bulgarisches Recht.",
          "Wenn Sie Verbraucher sind, verlieren Sie dadurch nicht den zwingenden Verbraucherschutz des Landes, in dem Sie leben, und Sie können vor den Gerichten dieses Landes klagen.",
          "Bitte schreiben Sie uns zuerst, wenn etwas schiefgelaufen ist. Das meiste lässt sich so klären.",
        ],
      },
      {
        heading: "Änderungen dieser Bedingungen",
        body: [
          "Wir passen diese Bedingungen an, wenn sich der Dienst ändert. Das Datum oben zeigt, wann der Text zuletzt geändert wurde. Wenn eine Änderung für die Nutzung Ihres Kontos wichtig ist, sagen wir das auf dieser Seite.",
        ],
      },
      {
        heading: "Kontakt",
        body: [companyDisplayName(company), contactFactsDe(company)],
      },
    ],
  };
}
