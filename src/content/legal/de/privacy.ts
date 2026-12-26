import { companyDisplayName, type SiteConfig } from "@/config/site";
import { paymentsEnabled } from "@/billing/config";
import type { LegalBlock, LegalDoc, LegalText } from "@/content/legal";
import { countryName } from "@/i18n/countries";
import { LEGAL_UPDATED } from "../en/shared";
import { MARKET_CHOICE_KEY } from "@/lib/market-choice";
import { contactFactsDe, emailLinkDe, legalLinkDe, orPendingDe, TRANSLATION_NOTE } from "./shared";

// The German text of ../en/privacy.ts, statement for statement. Every
// statement there describes what the code does today; change this text in the
// same commit as the English one.

/** "Bestellungen und Zahlungen": nur bei eingeschalteten Zahlungen. */
function ordersSectionDe(): { heading: string; body: LegalBlock[] } {
  return {
    heading: "Bestellungen und Zahlungen",
    body: [
      "Wenn Sie ein Paket kaufen, bewahren wir eine Bestellung auf: Ihre E-Mail-Adresse, das Paket, Betrag und Währung, den Status der Bestellung und eine eventuelle Erstattung, die Kennungen, die Stripe dem Bezahlvorgang und der Zahlung gibt, und den Zeitpunkt, zu dem Sie dem sofortigen Beginn des Pakets zugestimmt haben, mit der Fassung dieses Wortlauts.",
      "Stripe nimmt die Zahlung entgegen. Ihre Kartendaten gehen nur an Stripe; wir erhalten und speichern sie nie. Stripe wickelt die Zahlung für uns ab und, für seine eigenen gesetzlichen Pflichten wie die Betrugsvermeidung, nach seiner eigenen Datenschutzerklärung.",
      "Wir verwenden die Bestellung, um Ihnen das Paket bereitzustellen, Fragen dazu zu beantworten und die gesetzlich vorgeschriebenen Unterlagen aufzubewahren. Rechtsgrundlage sind der Vertrag mit Ihnen und unsere gesetzliche Pflicht zur Aufbewahrung von Buchhaltungsunterlagen.",
      "Wenn ein Paket bereit ist oder eine Erstattung erfolgt, senden wir Ihnen darüber eine E-Mail über Resend. Wir senden keine Werbe-E-Mails.",
      "Bestellungen werden 10 Jahre nach Ende des Jahres der Bestellung aufbewahrt, wie es das Steuerrecht verlangt (10 Jahre in Deutschland, 6 im Vereinigten Königreich; wir bewahren sie für die längere Frist auf). Sie bleiben erhalten, wenn Sie Ihr Konto löschen, ohne die Verbindung zum Konto.",
    ],
  };
}

export function privacyDe({ name: brand, company }: SiteConfig, payments: boolean = paymentsEnabled()): LegalDoc {
  const email = emailLinkDe(company.contactEmail);

  return {
    title: "Datenschutzerklärung",
    note: TRANSLATION_NOTE,
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Kurz gesagt",
        body: [
          {
            type: "list",
            items: [
              "Sie können diese Website ohne Konto lesen. Ein Konto brauchen Sie nur für die Einrichtungswerkzeuge.",
              "Wir speichern Ihre Kontodaten, die Raumfotos, die Sie hochladen, und die daraus entstandenen Entwürfe, damit die Werkzeuge funktionieren und Sie zu Ihren Entwürfen zurückkehren können.",
              "Für einen Entwurf werden Ihr Foto und Ihre Nachrichten an die unten genannten Unternehmen gesendet, die den Chat-Assistenten betreiben und die Bilder erzeugen.",
              "Es gibt keine Werbung, keine Analysedienste Dritter und kein Tracking über andere Websites hinweg. Seitenaufrufe werden ohne Cookies gezählt.",
              "Sie können einen Entwurf oder Ihr ganzes Konto jederzeit selbst löschen.",
            ],
          },
        ],
      },
      {
        heading: "Wer verantwortlich ist",
        body: [
          `${brand} wird von ${companyDisplayName(company)} betrieben, einem in ${countryName(company.country, "de")} unter der Nummer ${orPendingDe(company.registrationNumber)} eingetragenen Unternehmen. Es ist Verantwortlicher für Ihre personenbezogenen Daten im Sinne der EU-Datenschutz-Grundverordnung (DSGVO) und der UK GDPR, das heißt, es entscheidet, wie und wozu die Daten verwendet werden.`,
          contactFactsDe(company),
          "Schreiben Sie an diese Adresse, wenn Sie Fragen zu Ihren Daten haben oder die weiter unten genannten Rechte ausüben möchten.",
        ],
      },
      {
        heading: "Was wir erheben und warum",
        body: [
          "Die Tabelle zeigt alles, was die Website erhebt, wofür es verwendet wird und auf welcher Rechtsgrundlage. Die Abschnitte danach erklären die Einzelheiten.",
          {
            type: "table",
            caption: "Was wir erheben, warum und auf welcher Rechtsgrundlage",
            columns: ["Daten", "Was dazugehört", "Wofür wir sie verwenden", "Rechtsgrundlage"],
            rows: [
              [
                "Kontodaten",
                "Ihre E-Mail-Adresse, Ihr Name, falls Sie einen angeben, Ihr Markt (Vereinigtes Königreich oder Deutschland) und das Datum, an dem das Konto erstellt wurde. Ihr Passwort speichert unser Anmeldedienst nur als Hash.",
                "Um Ihr Konto anzulegen, Sie anzumelden und die E-Mails zum Konto selbst zu senden.",
                "Vertrag: Wir brauchen die Daten, um das Konto bereitzustellen, das Sie angelegt haben.",
              ],
              [
                "Was Sie an ein Werkzeug senden",
                "Die Raumfotos und Referenzbilder, die Sie hochladen, Ihre Nachrichten an den Chat-Assistenten und die Vorgaben, die Sie neben dem Chat einstellen.",
                "Um den Entwurf zu erstellen, um den Sie bitten.",
                "Vertrag: Wir brauchen die Daten, um das Werkzeug bereitzustellen, das Sie nutzen.",
              ],
              [
                "Gespeicherte Entwürfe",
                "Ihr Raumfoto, das erzeugte Bild, die Vorgaben, die Liste der Produkte mit Preisen und Summe, das Werkzeug und das Datum.",
                "Um Ihre Entwürfe in Ihrem Konto aufzubewahren, damit Sie zu ihnen zurückkehren können.",
                "Vertrag: Der Verlauf der Entwürfe gehört zum Konto.",
              ],
              [
                "Nutzungs- und Kostenaufzeichnungen",
                "Für jede Nutzung eines Werkzeugs: Ihr Konto, das Werkzeug, die Uhrzeit, wie viel Text verarbeitet wurde, ob ein Bild erstellt wurde und was es uns gekostet hat.",
                "Um Ihre kostenlosen Entwürfe des Monats zu zählen, eine Tagesgrenze für die Kosten der Werkzeuge einzuhalten und zu wissen, was der Betrieb des Dienstes kostet.",
                "Berechtigte Interessen: den Dienst innerhalb seiner Grenzen zu betreiben und seine Kosten zu steuern.",
              ],
              [
                "Seitenaufrufe",
                "Die Seite, die Website, von der Sie kamen (nur der Hostname), Ihr Land, das Datum und ein Besuchercode, der sich täglich ändert. Ihre IP-Adresse wird nicht gespeichert.",
                "Um zu sehen, welche Seiten gelesen werden und wie viele Menschen ungefähr die Website besuchen.",
                "Berechtigte Interessen: zu verstehen, wie die Website genutzt wird, ohne jemanden zu identifizieren.",
              ],
              [
                "Klicks auf ausgehende Links",
                "Das Produkt, der Händler, die Adresse des Links, der Entwurf, aus dem er stammt, die Uhrzeit und, falls Sie angemeldet sind, Ihr Konto.",
                "Um zu zählen, wie oft Links zu Händlern gefolgt wird. Es sind noch keine Links zu Händlern aktiv.",
                "Berechtigte Interessen: zu wissen, welche Links genutzt werden, und später Provisionen abzurechnen.",
              ],
              [
                "Ihr Land, für den Markt",
                "Das Land, das unser Hoster aus Ihrer IP-Adresse ableitet, als zweistelliges Kürzel.",
                "Um die Werkzeuge und die Preisseite im Markt Ihres Landes zu beginnen. Dafür wird es nicht gespeichert.",
                "Berechtigte Interessen: Ihnen Shops zu zeigen, die zu Ihnen liefern können.",
              ],
              [
                "Anfrageprotokolle unseres Hosters",
                "In der Regel Ihre IP-Adresse, die angefragte Seite, die Uhrzeit und Ihr Browsertyp.",
                "Um die Website auszuliefern und sicher zu halten.",
                "Berechtigte Interessen: die Website zu betreiben und zu schützen.",
              ],
            ],
          },
          "Sie müssen uns nichts davon geben. Ohne E-Mail-Adresse kann es kein Konto geben, und ohne Foto keinen Entwurf.",
          "Wir verkaufen Ihre Daten nicht, wir verwenden sie nicht für Werbung, und wir treffen über Sie keine automatisierten Entscheidungen, die Ihnen gegenüber rechtliche Wirkung entfalten oder Sie in ähnlicher Weise erheblich beeinträchtigen.",
        ],
      },
      {
        heading: "Konten und Anmeldung",
        body: [
          "Ein Konto ist freiwillig. Sie können eines mit E-Mail-Adresse und Passwort anlegen oder mit einem Google-Konto.",
          "Wenn Sie ein Passwort verwenden, speichert unser Anmeldedienst es nur als Hash, den wir nicht lesen können. Wenn Sie Google verwenden, übermittelt Google Ihren Namen, Ihre E-Mail-Adresse und die Adresse Ihres Profilbilds. Wir verwenden den Namen und die E-Mail-Adresse. Die Adresse des Bildes bleibt im Anmeldedatensatz und wird nicht verwendet.",
          "Wir senden nur E-Mails zum Konto selbst: einen Link zur Bestätigung Ihrer Adresse und, wenn Sie danach fragen, einen Link, um ein neues Passwort zu wählen. Wir senden keine Werbe-E-Mails.",
          "Die Personen, die den Dienst betreiben, sehen auf einer internen Seite zu jedem Konto die E-Mail-Adresse, den Namen, das Erstellungsdatum, den Markt, die Zahl der Entwürfe und was die Nutzung der Werkzeuge gekostet hat, sowie die Liste der Entwürfe eines Kontos mit Titeln, Daten und Summen. Ihre Bilder zeigt diese Seite nicht.",
        ],
      },
      {
        heading: "Fotos, Nachrichten und Entwürfe",
        body: [
          "Der Chat und das Hochladen von Fotos funktionieren nur, wenn Sie angemeldet sind und Ihre E-Mail-Adresse bestätigt ist.",
          "Bevor ein Foto Ihren Browser verlässt, zeichnet die Seite es als JPEG neu, mit höchstens 2.048 Pixeln an der langen Seite. Dabei werden die Metadaten der Kamera entfernt, etwa der Ort, an dem das Foto aufgenommen wurde.",
          "Das Foto und, falls Sie eines hinzufügen, ein Referenzbild werden dann bei unserem Bilddienst fal einen Tag lang gespeichert. Bei jeder Nachricht werden die bisherige Unterhaltung, Ihre Vorgaben und diese Bilder an Anthropic übermittelt, dessen Dienst die Antworten des Assistenten schreibt. Wenn der Assistent ein Bild erstellt, werden das Foto, das Referenzbild, die Bilder der Produkte und eine schriftliche Anweisung an fal übermittelt, das das Bild erzeugt.",
          "Bilder, die bei fal liegen, sind über eine Webadresse erreichbar, nicht über eine Anmeldung. Diese Adresse wird nur an Ihren Browser, an uns und an die beiden Dienstleister übermittelt.",
          "Die Unterhaltung selbst speichern wir nicht. Sie besteht in der Seite in Ihrem Browser und ist weg, wenn Sie die Seite neu laden oder schließen.",
          "Wenn ein Bild erstellt wurde, kopieren wir Ihr Raumfoto und das erzeugte Bild in einen privaten Speicher in Ihrem Konto und speichern damit den Entwurf: die Vorgaben (Markt, Raumart, Stil, Budget und Ihre schriftlichen Wünsche), die Liste der Produkte mit Preisen, die Summe, das Werkzeug und das Datum. Die Bilder werden über diese Website angezeigt, und zwar nur Ihrer eigenen angemeldeten Sitzung.",
          "Bitte laden Sie nur Fotos von Räumen hoch. Laden Sie keine Fotos hoch, auf denen Menschen, Dokumente oder sonst etwas zu sehen ist, das Sie nicht teilen möchten.",
        ],
      },
      {
        heading: "Wie Seitenaufrufe gezählt werden",
        body: [
          "Die Website zählt Seitenaufrufe selbst. Kein anderes Unternehmen ist beteiligt, und in Ihrem Browser wird weder ein Cookie noch eine andere Kennung gespeichert.",
          "Für jeden Seitenaufruf speichern wir den Pfad der Seite (ohne alles nach einem Fragezeichen und ohne darin enthaltene Kennungen), die Website, von der Sie kamen, falls es eine gab (nur ihren Hostnamen, nie die vollständige Adresse), das Land, aus dem Ihre Anfrage kam, wie unser Hoster es meldet, sowie Datum und Uhrzeit.",
          "Um innerhalb eines Tages Besucher voneinander zu unterscheiden, speichern wir außerdem einen Code, der aus Ihrer IP-Adresse, Ihrem Browsertyp und einem geheimen Wert berechnet wird, der jeden Tag ein anderer ist. Gespeichert wird nur der Code. Die IP-Adresse selbst wird nicht gespeichert, und weil sich der geheime Wert ändert, bekommt derselbe Besucher am nächsten Tag einen anderen Code; Besuche an verschiedenen Tagen lassen sich so nicht verbinden.",
          "Seitenaufrufe werden nicht mit Ihrem Konto verknüpft. Nichts wird gezählt, wenn Ihr Browser ein Do-Not-Track- oder Global-Privacy-Control-Signal sendet.",
        ],
      },
      {
        heading: "Ihr Land und die Shops, die Sie sehen",
        body: [
          "Die Shops sind von Land zu Land verschieden. Deshalb beginnen die Werkzeuge und die Preisseite im Markt Ihres Landes: Vereinigtes Königreich oder Deutschland. Unser Hoster teilt der Website mit, aus welchem Land eine Anfrage kommt; das Land wird aus Ihrer IP-Adresse abgeleitet. Wir nutzen es nur, um diesen Markt auszuwählen und, wenn es für Ihr Land keinen Markt gibt, Ihnen zu sagen, dass die gezeigten Shops möglicherweise nicht dorthin liefern.",
          "Dafür wird das Land nicht gespeichert: weder mit Ihrem Konto noch mit Ihren Entwürfen, und es wird an kein anderes Unternehmen weitergegeben. Seitenaufrufe erfassen das Land gesondert, wie oben beschrieben. Rechtsgrundlage sind unsere berechtigten Interessen: Ihnen Shops zu zeigen, die zu Ihnen liefern können.",
          [
            `Wenn Sie in einem Werkzeug selbst einen Markt wählen, speichert Ihr Browser diese Wahl in seinem lokalen Speicher unter dem Namen ${MARKET_CHOICE_KEY}, damit Ihr nächster Besuch dort beginnt. Der Eintrag enthält nur das Kürzel des Marktes und wird nie an uns gesendet. Die `,
            legalLinkDe("cookies", "Cookie-Richtlinie"),
            " führt ihn zusammen mit allem anderen auf, was die Website in Ihrem Browser speichert.",
          ],
        ],
      },
      {
        heading: "Links zu Händlern",
        body: [
          "Einkaufslisten sind dafür gebaut, auf die Websites von Händlern zu verlinken. Es sind noch keine Links zu Händlern aktiv: Die derzeit gezeigten Produkte dienen der Veranschaulichung und haben keine Links.",
          [
            "Sobald es Links gibt, führt jeder zuerst über diese Website, die den Klick wie in der Tabelle oben beschrieben aufzeichnet und Sie dann zum Händler weiterleitet. Von dort an gilt die Datenschutzerklärung des Händlers. Der Händler zahlt uns unter Umständen eine Provision, wie der ",
            legalLinkDe("affiliate-disclosure", "Hinweis zu Affiliate-Links"),
            " erklärt.",
          ],
        ],
      },
      ...(payments ? [ordersSectionDe()] : []),
      {
        heading: "Wer Daten für uns verarbeitet",
        body: [
          "Für den Betrieb des Dienstes setzen wir die folgenden Unternehmen ein. Jedes erhält nur, was sein Teil des Dienstes braucht.",
          {
            type: "table",
            caption: "Wer Daten für uns verarbeitet und was jedes Unternehmen übernimmt",
            columns: ["Unternehmen", "Was es übernimmt"],
            rows: [
              [
                "Supabase",
                "Die Anmeldung, die Datenbank (Konten, Entwürfe und die oben beschriebenen Aufzeichnungen) und den privaten Dateispeicher für Ihre Bilder.",
              ],
              [
                "Vercel",
                "Das Hosting dieser Website. Es bearbeitet jede Anfrage, führt Anfrageprotokolle und teilt uns mit, aus welchem Land eine Anfrage kommt.",
              ],
              [
                "Anthropic",
                "Betreibt den Chat-Assistenten. Es erhält Ihre Nachrichten, Ihre Vorgaben, das Raumfoto und ein eventuelles Referenzbild.",
              ],
              [
                "fal",
                "Speichert hochgeladene Bilder einen Tag lang und erzeugt die Bilder. Es erhält das Raumfoto, ein eventuelles Referenzbild, die Produktbilder und eine schriftliche Anweisung.",
              ],
              [
                "Google",
                "Nur wenn Sie sich mit Google anmelden: Google bestätigt unserem Anmeldedienst, wer Sie sind. Google tut das nach seiner eigenen Datenschutzerklärung.",
              ],
              ...(payments
                ? ([
                    [
                      "Stripe",
                      "Nimmt die Zahlungen für Pakete entgegen. Es erhält Ihre E-Mail-Adresse, das Paket und den Betrag sowie Ihre Kartendaten, die nur Stripe sieht.",
                    ],
                    [
                      "Resend",
                      "Versendet die E-Mails zu Bestellungen: dass ein Paket bereit ist, und Erstattungen. Es erhält Ihre E-Mail-Adresse und den Text der E-Mail.",
                    ],
                  ] satisfies LegalText[][])
                : []),
            ],
          },
          "Mit niemandem sonst teilen wir Daten, es sei denn, das Gesetz verpflichtet uns dazu.",
        ],
      },
      {
        heading: "Übermittlung in andere Länder",
        body: [
          "Diese Dienstleister verarbeiten Daten unter Umständen außerhalb des Vereinigten Königreichs und des Europäischen Wirtschaftsraums, auch in den Vereinigten Staaten. Wo sie das tun, stützt sich die Übermittlung auf die Garantien, die diese Dienstleister für internationale Übermittlungen bieten. Schreiben Sie uns, wenn Sie mehr über einen bestimmten Dienstleister wissen möchten.",
        ],
      },
      {
        heading: "Wie lange wir Daten aufbewahren",
        body: [
          {
            type: "list",
            items: [
              "Kontodaten: bis Sie das Konto löschen.",
              "Entwürfe und ihre Bilder: bis Sie den Entwurf oder das Konto löschen. Einen einzelnen Entwurf löschen Sie auf seiner Seite.",
              "Wenn Sie das Konto löschen, werden Ihr Profil, jeder Entwurf in Ihrem Verlauf, deren Einkaufslisten und deren Bilder gelöscht. Das tun Sie selbst unter „Einstellungen“.",
              "Hochgeladene Bilder bei fal: ein Tag. Das erzeugte Bild bewahrt fal nach seinen eigenen Speicherregeln auf; die dauerhafte Kopie ist die in Ihrem Konto.",
              "Nachrichten: werden von uns nicht gespeichert. Anthropic und fal bewahren auf, was sie erhalten, so lange ihre eigenen Bedingungen es vorsehen.",
              "Nutzungsaufzeichnungen und Klicks auf Links: bleiben nach dem Löschen eines Kontos erhalten, aber ohne etwas, das sie mit Ihnen verbindet. Ein festes Löschdatum gibt es dafür noch nicht.",
              "Seitenaufrufe: werden als Statistik aufbewahrt, noch ohne festes Löschdatum. Sie enthalten nichts, was Sie identifiziert.",
              "Anfrageprotokolle: bewahrt unser Hoster so lange auf, wie seine eigenen Regeln es vorsehen.",
              ...(payments
                ? [
                    "Bestellungen: 10 Jahre nach Ende des Jahres der Bestellung, auch nach dem Löschen des Kontos, für steuerliche Unterlagen.",
                  ]
                : []),
            ],
          },
          "Sicherungskopien eines Dienstleisters können nach dem Löschen noch für begrenzte Zeit eine Kopie enthalten.",
        ],
      },
      {
        heading: "Cookies",
        body: [
          [
            "Die Website setzt nur die Cookies, die für die Anmeldung nötig sind. Es gibt keine Werbe- oder Analyse-Cookies. Die ",
            legalLinkDe("cookies", "Cookie-Richtlinie"),
            " nennt jedes Cookie und jeden Speichereintrag mit Namen.",
          ],
        ],
      },
      {
        heading: "Ihre Rechte",
        body: [
          "Nach der DSGVO und der UK GDPR haben Sie das Recht,",
          {
            type: "list",
            items: [
              "Auskunft über die personenbezogenen Daten zu erhalten, die wir über Sie speichern, und eine Kopie Ihrer Daten zu bekommen;",
              "falsche Daten berichtigen zu lassen;",
              "Ihre Daten löschen zu lassen;",
              "ihre Verarbeitung einschränken zu lassen;",
              "die Daten, die Sie uns gegeben haben, in einem übertragbaren Format zu erhalten;",
              "jeder Verarbeitung zu widersprechen, die auf unseren berechtigten Interessen beruht; das betrifft die oben beschriebenen Aufzeichnungen und Zählungen.",
            ],
          },
          "Einiges davon können Sie selbst tun: Ihren Namen und Ihren Markt unter „Einstellungen“ ändern, einen Entwurf auf seiner Seite löschen und das ganze Konto unter „Einstellungen“ löschen.",
          [
            "Für alles andere schreiben Sie an ",
            email,
            ", und zwar von der Adresse Ihres Kontos aus. Wir antworten innerhalb eines Monats, wie es das Gesetz verlangt, und es kostet nichts.",
          ],
        ],
      },
      {
        heading: "Beschwerden",
        body: [
          "Wenn Sie mit unserem Umgang mit Ihren Daten nicht zufrieden sind, sagen Sie es bitte zuerst uns, damit wir es in Ordnung bringen können. Sie haben außerdem das Recht, sich bei einer Datenschutzaufsichtsbehörde zu beschweren:",
          {
            type: "list",
            items: [
              [
                "im Vereinigten Königreich beim Information Commissioner’s Office (",
                { text: "ico.org.uk", href: "https://ico.org.uk" },
                ");",
              ],
              "in der Europäischen Union bei der Datenschutzaufsichtsbehörde des Landes, in dem Sie leben oder arbeiten (in Deutschland bei der Behörde Ihres Bundeslandes);",
              [
                "in Bulgarien, wo das Unternehmen seinen Sitz hat, bei der Kommission für den Schutz personenbezogener Daten (",
                { text: "cpdp.bg", href: "https://www.cpdp.bg" },
                ").",
              ],
            ],
          },
        ],
      },
      {
        heading: "Kinder",
        body: [
          `${brand} richtet sich nicht an Personen unter 16 Jahren, und wir erheben nicht wissentlich Daten von Kindern. Die Website fragt nicht nach Ihrem Alter. Wenn Sie glauben, dass ein Kind ein Konto angelegt hat, schreiben Sie uns, und wir löschen es.`,
        ],
      },
      {
        heading: "Was noch nicht aktiv ist",
        body: [
          {
            type: "list",
            items: [
              ...(payments
                ? []
                : ["Zahlungen. Der Dienst ist kostenlos und nimmt keine Zahlungen entgegen, daher speichern wir keine Zahlungsdaten."]),
              "Affiliate-Tracking. Kein Affiliate-Netzwerk ist angebunden, und kein Kauf, den Sie irgendwo tätigen, wird uns gemeldet.",
            ],
          },
          payments
            ? "Diese Erklärung wird aktualisiert, bevor es beginnt."
            : "Diese Erklärung wird aktualisiert, bevor eines davon beginnt.",
        ],
      },
      {
        heading: "Änderungen dieser Erklärung",
        body: [
          "Wir aktualisieren diese Seite, sobald sich ändert, was die Website mit Daten tut. Das Datum oben zeigt, wann der Text zuletzt geändert wurde.",
        ],
      },
    ],
  };
}
