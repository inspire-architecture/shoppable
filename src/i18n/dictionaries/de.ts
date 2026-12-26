import { siteConfig } from "@/config/site";
import type { Dictionary } from "@/i18n/get-dictionary";

// The German copy. It has exactly the shape of the English dictionary: the
// type below makes a missing, extra or mistyped key a type error. Written for
// readers in Germany: "Sie", German quotation marks („…“), a non-breaking
// space before the euro sign (Intl does that for prices) and an en dash for
// ranges. The rules of the English copy hold here too: the tool is in
// development, the designs are examples, the products are illustrative, and
// there are no partners, users or ratings to speak of.

// The brand name is only written in src/config/site.ts.
const brand = siteConfig.name;

type Question = Dictionary["landing"]["faq"]["items"][number];

const questions: Question[] = [
  {
    question: "Kann ich es schon nutzen?",
    answer:
      "Noch nicht. Das Einrichtungswerkzeug wird noch entwickelt. Diese Website erklärt die Idee und zeigt Beispielentwürfe. Sie können ein Konto anlegen; die Werkzeugseiten funktionieren für angemeldete Konten, sobald die Werkzeuge angeschlossen sind, mit einigen kostenlosen Entwürfen pro Monat. Eine Warteliste gibt es derzeit nicht.",
    legalLink: null,
  },
  {
    question: "Wie verdienen Sie Geld?",
    answer:
      "Über Affiliate-Links. Wenn Sie einem Link aus einer Einkaufsliste zu einem Händler folgen und dort etwas kaufen, zahlt uns der Händler unter Umständen eine Provision. Sie zahlen denselben Preis, als wären Sie direkt zum Händler gegangen.",
    legalLink: "affiliate-disclosure",
  },
  {
    question: "Sind die Produkte auf den Bildern echt?",
    answer:
      "In den Beispielentwürfen auf dieser Website dienen sie der Veranschaulichung: Artikel, Preise und Breiten zeigen das Format und sind keine Angebote eines Händlers. Im Werkzeug werden die großen Möbel auf einem Bild echte Produkte von Händlern sein, jeweils als exakt oder ähnlich gekennzeichnet.",
    legalLink: null,
  },
  {
    question: "Kaufe ich die Möbel bei Ihnen?",
    answer:
      "Nein. Jeder Link in einer Einkaufsliste wird zur Produktseite des Händlers führen. Sie bestellen beim Händler; er ist der Verkäufer und kümmert sich um Zahlung, Lieferung und Rückgabe.",
    legalLink: null,
  },
  {
    question: "Für welche Länder ist es gedacht?",
    answer:
      "Für das Vereinigte Königreich und Deutschland, mit Preisen in Pfund und Euro. Wir haben noch keine Händler angekündigt und keine Partnerschaften, die wir nennen könnten.",
    legalLink: null,
  },
  {
    question: "Was passiert mit einem Foto, das ich hochlade?",
    answer:
      "Das Hochladen auf den Werkzeugseiten funktioniert nur, wenn Sie angemeldet sind. Das Foto wird einen Tag lang bei dem Unternehmen gespeichert, das die Bilder erzeugt, und es wird dem Unternehmen gezeigt, das den Chat-Assistenten betreibt, damit der Assistent den Raum sehen kann. Entsteht daraus ein Entwurf, werden das Foto und das Bild des Ergebnisses in Ihr Konto kopiert. Dort sehen nur Sie sie, und Sie können sie dort löschen. Die einzigen Cookies, die die Website setzt, sind die, mit denen Sie angemeldet bleiben. Die Datenschutzerklärung nennt beide Unternehmen und erklärt, was gespeichert wird.",
    legalLink: "privacy",
  },
];

// Shared by the shopping list and the product demo.
const match = {
  exact: "Exakt",
  similar: "Ähnlich",
};

const categories = {
  sofa: "Sofa",
  armchair: "Sessel",
  chair: "Stuhl",
  bed: "Bett",
  table: "Tisch",
  lighting: "Leuchte",
  rug: "Teppich",
  storage: "Stauraum",
  decor: "Deko",
};

export const de: Dictionary = {
  meta: {
    title: `${brand}: Raumentwürfe mit Möbeln, die Sie kaufen können`,
    description: `${brand} ist ein Werkzeug für die Raumgestaltung, das sich noch in Entwicklung befindet. Die Website zeigt Beispielentwürfe mit einer Einkaufsliste der Möbel im Bild.`,
  },
  nav: {
    label: "Hauptmenü",
    home: `Startseite von ${brand}`,
    explore: "Entdecken",
    tools: "Werkzeuge",
    howItWorks: "So funktioniert’s",
    faq: "Fragen",
    status: "In Entwicklung",
    openMenu: "Menü öffnen",
    closeMenu: "Menü schließen",
    skipToContent: "Zum Inhalt springen",
    language: "Sprache",
  },
  countries: {
    GB: "Vereinigtes Königreich",
    DE: "Deutschland",
  },
  // In headings, the phrase between asterisks is set in the serif italic
  // (see EmphasisText). At most one phrase per heading.
  landing: {
    hero: {
      label: "In Entwicklung · nur Beispielentwürfe",
      title: "Ihr eigener Raum, eingerichtet mit *Möbeln zum Kaufen*.",
      promise: `${brand} ist in Entwicklung: Sie werden ein Foto Ihres Raums hochladen und es eingerichtet zurückbekommen, mit einer Einkaufsliste der Möbel im Bild.`,
      cta: "Beispielentwürfe ansehen",
      secondary: "So funktioniert’s",
      photoAlt:
        "Ein warmes, ruhiges Wohnzimmer mit einem geschwungenen cremefarbenen Bouclé-Sofa, einem Couchtisch aus Travertin, einer Lamellenwand aus Walnuss und einem Olivenbaum am Fenster",
      photoNote: "Mit KI erstelltes Beispielbild. Kein echter Raum, keine echten Produkte.",
      bento: {
        label: "Das Werkzeug in Bildern",
        roomsStat: "Beispielräume, jeder mit seiner Einkaufsliste",
        labelsTitle: "Exakt oder ähnlich",
        labelsBody: "Jedes Möbelstück wird gekennzeichnet: das exakte Produkt oder eine nahe Alternative.",
        budgetTitle: "Budget zuerst",
        budgetBody: "Sie werden ein Budget für den Raum festlegen, und die Liste wird so zusammengestellt, dass sie darin bleibt.",
      },
    },
    howItWorks: {
      labelParts: ["Foto", "Vorgaben", "Bild", "Einkaufsliste"],
      title: "Vom Handyfoto zur *Einkaufsliste*",
      intro:
        "Vier Schritte. So wird das Werkzeug funktionieren, wenn es startet; die Bilder stammen aus einem Beispielentwurf.",
      stepsLabel: "Die vier Schritte",
      stepNumber: "Schritt {number}",
      steps: [
        {
          title: "Laden Sie ein Foto Ihres Raums hoch",
          body: "Fotografieren Sie den Raum mit dem Handy aus einer Ecke oder von der Tür aus, damit möglichst viel davon im Bild ist. Er darf leer oder eingerichtet sein.",
        },
        {
          title: "Sagen Sie, was Sie möchten",
          body: "Wählen Sie einen Stil, legen Sie ein Budget für den ganzen Raum fest und notieren Sie, was Ihnen wichtig ist: was bleiben soll, was Sie brauchen, was Sie nicht ausstehen können. Das Budget wird eine Obergrenze sein, keine Empfehlung.",
        },
        {
          title: "Sehen Sie ihn eingerichtet",
          body: "Das Bild wird Möbel in Ihr Foto setzen und Wände, Fenster und Boden so lassen, wie sie sind. Jedes große Möbelstück wird ein Produkt sein, das ein Händler im Vereinigten Königreich oder in Deutschland verkauft, kein erfundenes.",
        },
        {
          title: "Kaufen Sie nach Liste ein",
          body: "Neben dem Bild wird eine Liste aller Möbel mit Preis und Breite stehen. Jede Zeile wird auf die Produktseite des Händlers verlinken, und Sie kaufen direkt beim Händler.",
        },
      ],
      before: "Vorher",
    },
    features: {
      label: "Zum Start",
      title: "Ein Bild, mit dem Sie *etwas anfangen* können",
      intro:
        "Ein Bild eines eingerichteten Raums ist schnell gefunden. Schwieriger ist es herauszufinden, was darauf zu sehen ist, ob es passt und was alles zusammen kostet. Jeder Entwurf wird diese drei Fragen beantworten.",
      tiles: {
        match: {
          label: "Exakt oder ähnlich",
          title: "Jedes Teil sagt, *was es ist*",
          body: "Exakt wird heißen: Der Link führt zu genau dem Produkt, das Sie im Bild sehen. Ähnlich wird heißen: Es ist das ähnlichste Produkt, das wir finden konnten, und das Etikett sagt es auch.",
        },
        fit: {
          label: "Maßprüfung",
          title: "Wissen, dass es *passt*, bevor Sie bestellen",
          body: "Jedes große Möbelstück wird mit seiner Breite aufgeführt. Geben Sie die Länge einer Wand an, und die Liste sagt Ihnen, ob das Teil an diese Wand passt.",
        },
        budget: {
          label: "Budget",
          title: "Eine Summe, *unter Ihrer Grenze*",
          body: "Die Preise werden zusammengezählt, während die Möbel ausgewählt werden, und der Raum bleibt in dem Budget, das Sie festlegen. Fehlt ein Preis, wird die Summe als Mindestbetrag gezeigt, mit „ab“ davor.",
        },
      },
      exactCaption: "Das Teil aus dem Bild",
      similarCaption: "Das ähnlichste, das wir gefunden haben",
      wall: "Wand",
      cm: "{cm}\u00a0cm",
      fits: "Passt, mit {cm}\u00a0cm Luft",
      budgetOf: "von {budget}",
      note: "Die Illustrationen stammen aus Beispielentwürfen. Die Produkte, Preise und Maße darin dienen nur der Veranschaulichung.",
    },
    tools: {
      label: "Werkzeuge",
      title: "Ein Werkzeug für *jede Aufgabe*",
      intro:
        "Neben der Einrichtung eines ganzen Raums wird es kleinere Werkzeuge geben, die jeweils eine Aufgabe an einem Foto erledigen: den Boden wechseln, ein Möbelstück austauschen, eine Bilderwand planen. Sie sind in Entwicklung und können noch nicht genutzt werden.",
      listLabel: "Werkzeuge in Entwicklung",
      groups: {
        rooms: "Räume",
        surfaces: "Flächen",
        furniture: "Möbel",
        presentation: "Präsentation",
        "plans-3d": "Grundrisse und 3D",
        outdoor: "Außenbereich",
      },
      pause: "Laufband der Werkzeuge anhalten",
      previous: "Vorherige Werkzeuge",
      next: "Weitere Werkzeuge",
    },
    examples: {
      label: "Galerie",
      title: "Oder nach *Stil* stöbern",
      intro:
        "Jedes Beispiel zeigt einen Raum vorher und nachher, mit der Liste der Möbel daneben. Die Räume und Produkte in den Beispielen dienen der Veranschaulichung.",
      all: "Alle Beispielentwürfe ansehen",
      pieces: "{count}\u00a0Teile",
    },
    faq: {
      label: "Fragen",
      title: "Bevor Sie *fragen*",
      items: questions,
    },
    closing: {
      label: "Beispielentwurf",
      title: "Sehen Sie, wie ein *fertiger Entwurf* aussieht.",
      body: "Jedes Beispiel zeigt den Raum vorher, das Bild nachher und die vollständige Liste der Möbel mit Preisen.",
      cta: "Beispielentwürfe ansehen",
    },
  },
  // The animated product demo. It is passed to a client component, so it
  // holds strings only; "{name}" marks a value the component fills in.
  demo: {
    title: "Beispiel für das Werkzeug bei der Arbeit, erstellt aus einem Beispielentwurf",
    example: "Beispiel",
    caption:
      "Eine Animation, die zeigt, wie das Werkzeug funktionieren wird, erstellt aus einem Beispielentwurf. Die Produkte und Preise dienen der Veranschaulichung; nichts davon ist zu kaufen.",
    steps: {
      upload: "Hochladen",
      brief: "Vorgaben",
      render: "Bild",
      shop: "Einkaufen",
    },
    stepsLabel: "Schritte der Demo",
    stepLabel: "Schritt {number}: {name}",
    pause: "Demo anhalten",
    beforeAlt: "vorher: der Raum, wie er war",
    afterAlt: "nachher: derselbe Raum, eingerichtet",
    dropHint: "Ein Foto Ihres Raums",
    yourPhoto: "Ihr Foto",
    uploaded: "Foto hochgeladen",
    rendering: "Bild wird erstellt",
    render: "Bild",
    brief: "Vorgaben",
    room: "Raum",
    style: "Stil",
    styleOptions: ["Modern", "Skandinavisch", "Japandi", "Mid-Century"],
    budget: "Budget",
    requirements: "Wünsche",
    requirement: "Wände und Boden bleiben, wie sie sind. Nichts zu Wuchtiges.",
    chat: "Möbel, die in den Raum passen, für höchstens {budget}. Ich setze sie in Ihr Foto ein.",
    listTitle: "Einkaufsliste",
    match,
    categories,
    width: "{cm}\u00a0cm breit",
    quantity: "{count}\u00a0Stück",
    total: "Summe",
    from: "ab",
    buy: "Nach Liste einkaufen",
  },
  explore: {
    label: "Galerie",
    title: "Beispielentwürfe",
    heading: "Beispiel*entwürfe*",
    intro:
      "Diese Räume zeigen, wie ein fertiger Entwurf aussieht: der Raum vorher, das Bild nachher und daneben die Einkaufsliste. Es sind Beispiele. Räume, Produkte und Preise dienen der Veranschaulichung.",
    description:
      "Beispielentwürfe für Räume, jeweils mit einem Vorher-nachher-Bild und einer Einkaufsliste der gezeigten Möbel.",
  },
  design: {
    exampleLabel: "Beispielentwurf",
    exampleShort: "Beispiel",
    before: "Vorher",
    after: "Nachher",
    beforeAlt: "vorher: der Raum, wie er war",
    afterAlt: "nachher: derselbe Raum, eingerichtet",
    slider: "Mehr vom eingerichteten oder mehr vom ursprünglichen Raum zeigen",
    sliderHint: "Ziehen Sie den Regler, um den Raum vorher und nachher zu vergleichen.",
    pieces: (count: number) => (count === 1 ? "1\u00a0Teil" : `${count}\u00a0Teile`),
    breadcrumb: "Brotkrumennavigation",
    meta: {
      room: "Raum",
      style: "Stil",
      market: "Markt",
    },
    description: (title: string, roomType: string, style: string) =>
      `Beispielentwurf: ${title}. ${roomType}, ${style}, mit einem Vorher-nachher-Bild und einer Einkaufsliste.`,
    more: "Weitere Beispielentwürfe",
    moreHeading: "Weitere *Beispielentwürfe*",
    all: "Alle Beispielentwürfe",
  },
  shoppingList: {
    title: "Einkaufsliste",
    match,
    categories,
    width: (cm: number) => `${cm}\u00a0cm breit`,
    quantity: (count: number) => `${count}\u00a0Stück`,
    each: (price: string) => `je ${price}`,
    illustrative: "Beispielprodukt",
    priceMissing: "Preis beim Händler",
    total: "Summe",
    from: "ab",
    incompleteNote: "Mindestens ein Preis fehlt, daher ist die Summe ein Mindestbetrag.",
    linkLabel: "Beim Händler ansehen",
    linkLabelAt: (retailer: string) => `Bei ${retailer} ansehen`,
    linkComingSoon: "Link folgt",
    // Marks each retailer link as an ad, right next to it.
    adLabel: "Anzeige",
    exampleNote:
      "Dies ist ein Beispiel. Die Produkte und Preise dienen der Veranschaulichung und sind keine Angebote eines Händlers.",
    // For a user's own design made with products of the demo catalogue.
    illustrativeShort: "Beispiel",
    illustrativeNote:
      "Dies sind Beispielprodukte aus einem Demo-Katalog. Kein Händler verkauft sie, und es gibt keine Links.",
  },
  // The tools directory, the tool pages and the chat workspace.
  tools: {
    label: "Werkzeuge",
    title: "Werkzeuge",
    heading: "Ein Assistent für *jede Aufgabe*",
    intro:
      "Jedes Werkzeug ist ein Chat-Assistent, der genau eine Aufgabe an einem Foto eines Raums erledigt und alles andere ablehnt. Die Werkzeuge sind in Entwicklung und lassen sich nur mit einem Konto nutzen.",
    description:
      "Die Werkzeuge für die Raumgestaltung, die in Entwicklung sind, was jedes davon tun wird und welche geplant sind.",
    facts: {
      active: "In Entwicklung",
      planned: "Geplant",
      access: "Zugang",
      accessValue: "Mit Konto",
    },
    toolCount: (count: number) => (count === 1 ? "1 Werkzeug" : `${count} Werkzeuge`),
    plannedCount: (count: number) => `${count} geplant`,
    groupBlurbs: {
      rooms: "Ein ganzer Raum auf einmal: neu gestalten, leer einrichten oder im Stil verändern.",
      surfaces: "Jeweils ein fester Teil des Raums: Wände, Boden, Treppe, Türen oder Fenster.",
      furniture: "Einzelne Möbel und was um sie herum ist: ein Sofa, Pflanzen, Leuchten, Bilder.",
      presentation: "Ein Bild eines Raums so aufbereiten, dass man es anderen zeigen kann.",
      "plans-3d": "Grundrisse und 3D-Modelle. Jedes braucht eigene Technik, daher hat noch keines einen Assistenten.",
      outdoor: "Das Haus von außen. Diese Werkzeuge folgen nach denen für innen.",
    },
    planned: "Geplant",
    plannedNote:
      "Geplante Werkzeuge stehen hier, um zu zeigen, wohin die Reise geht. Sie haben noch keinen Assistenten und keine eigene Seite.",
    controls: {
      market: "Markt",
      roomType: "Raumart",
      style: "Stil",
      budget: "Budget",
      requirements: "Wünsche",
    },
    page: {
      breadcrumb: "Brotkrumennavigation",
      inDevelopment: "In Entwicklung",
      status: "Dieses Werkzeug ist in Entwicklung und lässt sich nur mit einem Konto nutzen.",
      does: "Was es tut",
      never: "Was es nie tut",
      scopeTitle: "Nur *eine Aufgabe*",
      scopeBody:
        "Jedes Werkzeug hat seinen eigenen Assistenten, und der erledigt diese Aufgabe und nichts anderes. Bitten Sie ihn um etwas, das ein anderes Werkzeug tut, nennt er dieses Werkzeug und lehnt ab.",
      all: "Alle Werkzeuge",
      description: (name: string, summary: string) =>
        `${name}, ein Werkzeug für die Raumgestaltung, das sich in Entwicklung befindet. ${summary}`,
    },
    // Passed to a client component, so it holds strings only; "{name}" marks
    // a value the component fills in.
    workspace: {
      region: "Arbeitsbereich: {name}",
      conversation: "Unterhaltung",
      agent: "Assistent",
      you: "Sie",
      connection: {
        checking: "Es wird geprüft, ob der Assistent verbunden ist",
        connected: "Verbunden",
        notConnected: "Nicht verbunden",
        notConnectedTitle: "Der Assistent ist nicht verbunden",
        notConnectedBody:
          "Dieses Werkzeug ist in Entwicklung, und sein Assistent ist auf dieser Website noch nicht angeschlossen. Deshalb gibt es hier keinen Chat. Nichts davon wird vorgetäuscht. Die Vorgaben zeigen, was Sie einstellen können werden.",
        unreachableTitle: "Der Server war nicht erreichbar",
        unreachableBody:
          "Die Seite konnte nicht herausfinden, ob der Assistent verbunden ist. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
        checkAgain: "Erneut prüfen",
        noScript: "Der Arbeitsbereich braucht JavaScript. Ohne JavaScript kann der Chat nicht laufen.",
      },
      // What stands in for the message box until the tool can be used.
      account: {
        signInTitle: "Melden Sie sich an, um dieses Werkzeug zu nutzen",
        signInBody:
          "Die Werkzeuge funktionieren mit einem Konto. Es ist kostenlos, und jeder Entwurf, den Sie erstellen, wird darin mit seiner Einkaufsliste aufbewahrt. Nach der Anmeldung kommen Sie auf diese Seite zurück.",
        signIn: "Anmelden",
        create: "Konto erstellen",
        unconfirmedTitle: "Bestätigen Sie zuerst Ihre E-Mail-Adresse",
        unconfirmedBody:
          "Öffnen Sie den Link, den wir Ihnen beim Anlegen des Kontos geschickt haben. Bis dahin erstellen die Werkzeuge für dieses Konto keine Entwürfe.",
        toAccount: "Zu Ihrem Konto",
        notConfiguredTitle: "Die Anmeldung ist auf dieser Website noch nicht eingerichtet",
        notConfiguredBody:
          "Die Werkzeuge funktionieren mit einem Konto, und diese Fassung der Website hat keine Verbindung für Konten. Deshalb gibt es hier keinen Chat. Nichts davon wird vorgetäuscht. Die Vorgaben zeigen, was Sie einstellen können werden.",
        quotaTitle: "Sie haben die kostenlosen Entwürfe dieses Monats aufgebraucht",
        quotaBody:
          "Kostenlos sind {limit} Entwürfe pro Kalendermonat; am Ersten des nächsten Monats beginnt die Zählung von vorn. Ihre bisherigen Entwürfe bleiben in Ihrem Konto.",
        quotaBodyOne:
          "Kostenlos ist 1 Entwurf pro Kalendermonat; am Ersten des nächsten Monats beginnt die Zählung von vorn. Ihre bisherigen Entwürfe bleiben in Ihrem Konto.",
        quotaBodyPlain:
          "Am Ersten des nächsten Monats beginnt die Zählung von vorn. Ihre bisherigen Entwürfe bleiben in Ihrem Konto.",
        meter: "{used} von {limit} Entwürfen in diesem Monat erstellt",
        myDesigns: "Meine Entwürfe ansehen",
        pausedTitle: "Die Werkzeuge pausieren für heute",
        pausedBody: "Heute können keine neuen Entwürfe erstellt werden. Bitte kommen Sie morgen wieder.",
        unavailableTitle: "Die Werkzeuge sind gerade nicht nutzbar",
        unavailableBody: "Bitte versuchen Sie es etwas später noch einmal.",
        // After the figure: "2 von 3 kostenlosen Entwürfen übrig in diesem Monat".
        left: "von {limit} kostenlosen Entwürfen in diesem Monat übrig",
        // The same on a narrow screen.
        leftShort: "von {limit} kostenlosen Entwürfen übrig",
      },
      brief: {
        title: "Vorgaben",
        note: "Geht mit jeder Nachricht an den Assistenten.",
        market: "Markt",
        markets: { GB: "Vereinigtes Königreich", DE: "Deutschland" },
        marketsShort: { GB: "GB", DE: "Deutschland" },
        marketNotServed:
          "Die Shops dieses Marktes liefern möglicherweise nicht nach {country}. Preise und Lieferbedingungen gelten für diesen Markt.",
        roomType: "Raumart",
        roomTypeNone: "Beliebig",
        roomTypes: {
          "Living room": "Wohnzimmer",
          Bedroom: "Schlafzimmer",
          "Dining room": "Esszimmer",
          Kitchen: "Küche",
          Bathroom: "Badezimmer",
          "Home office": "Arbeitszimmer",
          Hallway: "Flur",
          "Children's room": "Kinderzimmer",
          "Studio flat": "Einzimmerwohnung",
        },
        style: "Stil",
        styleNone: "Keine Vorliebe",
        styleNoneDescription: "Der Assistent schlägt einen Stil vor, der zum Raum passt.",
        budget: "Budget",
        budgetHint: "Was die Möbel auf einem Bild zusammen höchstens kosten dürfen.",
        budgetAmount: "Budget ({currency})",
        budgetSlider: "Budget, bis zu {max}",
        noLimit: "Keine Grenze",
        requirements: "Wünsche",
        requirementsHint: "Was unbedingt sein muss, was bleiben soll, was der Haushalt braucht.",
        requirementsPlaceholder:
          "Der Eichenboden bleibt. Zwei Katzen, also nichts Zerbrechliches in Bodennähe.",
        counter: "{count} / {max}",
        counterLabel: "{count} von {max} Zeichen verwendet",
        show: "Vorgaben bearbeiten",
        hide: "Vorgaben schließen",
      },
      summary: {
        label: "Vorgaben",
        markets: { GB: "GB", DE: "Deutschland" },
        anyRoom: "Jeder Raum",
        anyStyle: "Keine Stilvorliebe",
        upTo: "bis {amount}",
        noLimit: "ohne Budgetgrenze",
        requirements: "Wünsche angegeben",
        noRequirements: "noch keine Wünsche",
      },
      attachments: {
        label: "Bilder",
        photo: "Raumfoto",
        addPhoto: "Raumfoto hinzufügen",
        reference: "Referenzbild",
        addReference: "Referenzbild hinzufügen",
        dropTitle: "Ein Foto Ihres Raums",
        dropBody:
          "Ziehen Sie es hierher oder wählen Sie eine Datei. JPEG, PNG oder WebP. Ein großes Foto wird vor dem Senden verkleinert.",
        uploading: "Wird hochgeladen, {percent}\u00a0%",
        ready: "Hochgeladen",
        removePhoto: "Raumfoto entfernen",
        removeReference: "Referenzbild entfernen",
        retry: "Erneut versuchen",
        tooLarge:
          "Das Bild ist auch nach dem Verkleinern noch größer als 4\u00a0MB. Bitte wählen Sie ein anderes.",
        notImage: "Diese Datei ist kein Bild, das wir verwenden können. Laden Sie ein JPEG-, PNG- oder WebP-Bild hoch.",
        heic: "Dieser Browser kann HEIC-Fotos nicht öffnen. Bitte speichern Sie das Foto als JPEG oder PNG und fügen Sie es erneut hinzu.",
        prepareFailed: "Das Bild konnte nicht für den Versand vorbereitet werden. Bitte versuchen Sie es mit einem anderen.",
        failed: "Das Hochladen hat nicht geklappt. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
        waiting: "Warten Sie, bis das Hochladen abgeschlossen ist, bevor Sie senden.",
        noPhoto: "Noch kein Raumfoto. Der Assistent fragt danach, bevor er ein Bild erstellt.",
      },
      composer: {
        label: "Nachricht",
        placeholder: "Nachricht an den Assistenten",
        send: "Senden",
        stop: "Antwort abbrechen",
        hint: "Eingabe sendet. Umschalt und Eingabe beginnt eine neue Zeile.",
      },
      errors: {
        network: "Der Server war nicht erreichbar. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
        interrupted: "Die Verbindung brach ab, bevor die Antwort fertig war.",
        refused: "Die Anfrage wurde abgelehnt.",
        stopped: "Die Antwort wurde abgebrochen.",
        retry: "Erneut versuchen",
      },
      result: {
        title: "Bild",
        alt: "Der Raum nach {tool}",
        beforeAlt: "Ihr Foto des Raums",
        view: "Angezeigtes Bild",
        before: "Vorher",
        after: "Nachher",
        open: "Bild in neuem Tab öffnen",
        failed: "Das Bild konnte nicht geladen werden.",
        blocked: "Das Bild liegt an einem Ort, von dem diese Website keine Bilder lädt, daher wird es nicht angezeigt.",
        reload: "Erneut laden",
        listTitle: "Einkaufsliste",
        pieces: "{count}\u00a0Teile",
        onePiece: "1\u00a0Teil",
        illustrative: "Beispiel",
        quantity: "{count}\u00a0Stück",
        each: "je {price}",
        total: "Summe",
        note: "Dies sind Beispielprodukte aus einem Demo-Katalog. Kein Händler verkauft sie, und es gibt keine Links.",
        saved: "In „Meine Entwürfe“ gespeichert",
        budgetWithin: "Im Budget von {budget} · {left} übrig",
        budgetOver: "{over} über Ihrem Budget von {budget}",
        budgetNote: "Nur die Möbel, ohne Lieferung.",
        variation: "Variante erstellen",
        variationPrompt: "Erstelle eine Variante dieses Raums: gleicher Auftrag, gleiches Budget und Foto, andere Möbel.",
        announced: "Ein Bild wurde erstellt.",
        announcedWithList: "Ein Bild wurde erstellt, mit Einkaufsliste. Summe {total}.",
      },
    },
  },
  // Sign-in, sign-up and password pages, and the account menu of the header.
  // Messages about an account never say whether an address is registered.
  auth: {
    label: "Konto",
    notConfigured: {
      title: "Die Anmeldung ist auf dieser Website noch nicht eingerichtet",
      body: "Konten brauchen eine Verbindung, die diese Fassung der Website nicht hat, daher kann von dieser Seite nichts gesendet werden. Der Rest der Website funktioniert wie gewohnt.",
    },
    google: "Weiter mit Google",
    or: "oder mit E-Mail",
    email: "E-Mail-Adresse",
    password: "Passwort",
    passwordHint: "Mindestens 10 Zeichen.",
    pending: "Einen Moment",
    example: "Beispielentwurf",
    points: [
      "Jeder Entwurf, den Sie erstellen, mit Datum und dem Werkzeug, das ihn erstellt hat",
      "Die Einkaufsliste jedes Entwurfs, mit Preisen und Summe",
      "Ihr Markt, damit Preise in Pfund oder Euro erscheinen",
    ],
    signIn: {
      title: "Anmelden",
      description: `Melden Sie sich bei Ihrem ${brand}-Konto an.`,
      heading: "Bei *Ihrem Konto* anmelden",
      lead: "Ihr Konto bewahrt die Entwürfe auf, die Sie erstellen, und zu jedem die Einkaufsliste. Die Einrichtungswerkzeuge sind noch in Entwicklung.",
      submit: "Anmelden",
      forgot: "Passwort vergessen?",
      noAccount: "Noch kein Konto?",
      create: "Konto erstellen",
      rejected:
        "Mit dieser E-Mail-Adresse und diesem Passwort hat die Anmeldung nicht geklappt. Prüfen Sie beides und versuchen Sie es erneut. Wenn Sie das Konto gerade erst angelegt haben, bestätigen Sie zuerst Ihre E-Mail-Adresse über den Link, den wir Ihnen geschickt haben.",
      rateLimited: "Zu viele Versuche. Warten Sie ein paar Minuten und versuchen Sie es erneut.",
    },
    signUp: {
      title: "Konto erstellen",
      description: `Erstellen Sie ein ${brand}-Konto, um Ihre Entwürfe aufzubewahren.`,
      heading: "Ein *Konto erstellen*",
      lead: "Ein Konto wird jeden Entwurf aufbewahren, den Sie erstellen, mit seiner Einkaufsliste. Die Einrichtungswerkzeuge sind noch in Entwicklung, daher gibt es noch nicht viel, wofür Sie es brauchen.",
      submit: "Konto erstellen",
      haveAccount: "Sie haben schon ein Konto?",
      signIn: "Anmelden",
      sentTitle: "Sehen Sie in Ihr Postfach",
      sentBody:
        "Wenn diese Adresse für ein neues Konto verwendet werden kann, haben wir einen Link zur Bestätigung an sie geschickt. Öffnen Sie den Link auf diesem Gerät, dann kommen Sie angemeldet hierher zurück.",
      sentHelp:
        "Nach ein paar Minuten ist nichts da? Sehen Sie im Spam-Ordner nach. Wenn Sie mit dieser Adresse schon ein Konto haben, melden Sie sich an oder wählen Sie stattdessen ein neues Passwort.",
      // "{terms}" and "{privacy}" are replaced by links.
      terms: "Mit dem Erstellen eines Kontos akzeptieren Sie die {terms} und die {privacy}.",
      termsLink: "Nutzungsbedingungen",
      privacyLink: "Datenschutzerklärung",
    },
    forgot: {
      title: "Passwort vergessen",
      description: `Fordern Sie einen Link an, um ein neues Passwort für Ihr ${brand}-Konto zu wählen.`,
      heading: "*Passwort* vergessen?",
      lead: "Geben Sie die E-Mail-Adresse Ihres Kontos ein, und wir schicken Ihnen einen Link, mit dem Sie ein neues Passwort wählen.",
      submit: "Link senden",
      sentTitle: "Sehen Sie in Ihr Postfach",
      sentBody:
        "Wenn ein Konto diese Adresse verwendet, haben wir einen Link an sie geschickt, mit dem Sie ein neues Passwort wählen. Der Link funktioniert einmal und nur für kurze Zeit.",
      sentHelp:
        "Nach ein paar Minuten ist nichts da? Sehen Sie im Spam-Ordner nach und prüfen Sie, ob Sie Ihr Konto mit dieser Adresse angelegt haben.",
      back: "Zurück zur Anmeldung",
    },
    reset: {
      title: "Neues Passwort",
      description: `Wählen Sie ein neues Passwort für Ihr ${brand}-Konto.`,
      heading: "Ein *neues Passwort* wählen",
      lead: "Wählen Sie ein neues Passwort für Ihr Konto. Auf diesem Gerät bleiben Sie angemeldet.",
      newPassword: "Neues Passwort",
      repeat: "Neues Passwort wiederholen",
      submit: "Neues Passwort speichern",
      doneTitle: "Ihr Passwort wurde geändert",
      doneBody: "Verwenden Sie das neue Passwort, wenn Sie sich das nächste Mal anmelden.",
      toAccount: "Zu Ihrem Konto",
      expiredTitle: "Dieser Link kann nicht mehr verwendet werden",
      expiredBody:
        "Ein Link für ein neues Passwort funktioniert einmal und nur für kurze Zeit. Fordern Sie einen neuen an und öffnen Sie ihn auf diesem Gerät.",
      requestNew: "Neuen Link senden",
      samePassword: "Das ist Ihr bisheriges Passwort. Wählen Sie ein anderes.",
    },
    errors: {
      summary: "Bitte prüfen Sie das Formular",
      emailRequired: "Geben Sie Ihre E-Mail-Adresse ein.",
      emailInvalid: "Geben Sie eine vollständige E-Mail-Adresse ein, etwa name@example.com.",
      passwordRequired: "Geben Sie Ihr Passwort ein.",
      passwordShort: "Verwenden Sie mindestens 10 Zeichen.",
      passwordLong: "Verwenden Sie höchstens 72 Zeichen.",
      passwordMismatch: "Die beiden Passwörter stimmen nicht überein.",
      weakPassword: "Dieses Passwort ist zu leicht zu erraten. Wählen Sie ein längeres oder weniger gebräuchliches.",
      unavailable: "Der Anmeldedienst war nicht erreichbar. Versuchen Sie es gleich noch einmal.",
      notConfigured: "Die Anmeldung ist auf dieser Website noch nicht eingerichtet, daher konnte das Formular nicht gesendet werden.",
    },
    // Shown on the sign-in page after a redirect, chosen by a fixed key.
    notices: {
      google: "Die Anmeldung mit Google konnte nicht gestartet werden. Versuchen Sie es erneut oder verwenden Sie Ihre E-Mail-Adresse.",
      link: "Mit diesem Link konnten Sie nicht angemeldet werden. Vielleicht ist er abgelaufen oder wurde schon verwendet. Wollten Sie Ihre E-Mail-Adresse bestätigen, ist sie vielleicht schon bestätigt; versuchen Sie dann, sich anzumelden.",
      "signed-out": "Sie haben sich abgemeldet.",
      "account-deleted": "Ihr Konto, Ihre Entwürfe und deren Bilder wurden gelöscht.",
    },
    menu: {
      label: "Konto",
      signIn: "Anmelden",
      open: "Kontomenü",
      account: "Konto",
      designs: "Meine Entwürfe",
      // Shown to administrators only; the admin panel itself is in English.
      admin: "Administration",
      signOut: "Abmelden",
    },
  },
  // The account pages: overview, design history, one design, settings.
  account: {
    label: "Konto",
    notConfigured: {
      title: "Konten sind auf dieser Website noch nicht eingerichtet",
      body: "Diese Fassung der Website hat keine Verbindung für Konten, daher gibt es auf dieser Seite nichts zu zeigen. Der Rest der Website funktioniert wie gewohnt.",
      explore: "Beispielentwürfe ansehen",
    },
    tabs: {
      label: "Kontoseiten",
      overview: "Übersicht",
      designs: "Meine Entwürfe",
      settings: "Einstellungen",
    },
    overview: {
      title: "Ihr Konto",
      description: `Ihr ${brand}-Konto: Ihre Entwürfe und Ihre Einstellungen.`,
      heading: "Ihr *Konto*",
      greeting: (name: string) => `Hallo, *${name}*`,
      lead: "Ihre Entwürfe und Ihre Einstellungen an einem Ort. Die Einrichtungswerkzeuge sind noch in Entwicklung.",
      profile: "Profil",
      name: "Name",
      noName: "Nicht angegeben",
      email: "E-Mail-Adresse",
      market: "Markt",
      since: "Konto erstellt",
      edit: "Einstellungen ändern",
      month: "Entwürfe in diesem Monat",
      used: (used: number, limit: number) => `${used} von ${limit}`,
      meterLabel: (used: number, limit: number) => `${used} von ${limit} Entwürfen in diesem Monat erstellt`,
      monthNote: (limit: number) =>
        `Kostenlos ${limit === 1 ? "ist 1 Entwurf" : `sind ${limit} Entwürfe`} pro Kalendermonat. Am Ersten jedes Monats beginnt die Zählung von vorn.`,
      latest: "Neueste Entwürfe",
      all: "Alle meine Entwürfe",
      unconfirmedTitle: "Ihre E-Mail-Adresse ist noch nicht bestätigt",
      unconfirmedBody:
        "Öffnen Sie den Link, den wir Ihnen beim Anlegen des Kontos geschickt haben. Bis dahin erstellen die Werkzeuge für dieses Konto keine Entwürfe.",
    },
    designs: {
      title: "Meine Entwürfe",
      description: "Die Entwürfe, die Sie erstellt haben, jeweils mit Einkaufsliste.",
      heading: "Meine *Entwürfe*",
      lead: "Jeder Entwurf, den Sie erstellen, wird hier mit seiner Einkaufsliste aufbewahrt, der neueste zuerst.",
      listLabel: "Ihre Entwürfe",
      emptyTitle: "Noch keine Entwürfe",
      emptyBody:
        "Ein Entwurf, den Sie mit einem der Werkzeuge erstellen, wird hier mit seiner Einkaufsliste aufbewahrt. Die Werkzeuge sind in Entwicklung.",
      emptyCta: "Zu den Werkzeugen",
      emptyExamples: "Beispielentwürfe ansehen",
      older: "Ältere Entwürfe",
      newest: "Zurück zu den neuesten",
      noPicture: "Bilder nicht aufbewahrt",
      renderAlt: (title: string) => `${title}: der Raum im Entwurf`,
      deleted: "Der Entwurf wurde gelöscht.",
      deleteFailed: "Dieser Entwurf konnte nicht gelöscht werden. Vielleicht ist er schon weg.",
    },
    design: {
      breadcrumb: "Brotkrumennavigation",
      untitled: "Entwurf",
      made: "Erstellt",
      tool: "Werkzeug",
      market: "Markt",
      description: (title: string) => `${title}, ein Entwurf in Ihrem Verlauf, mit Einkaufsliste.`,
      beforeAlt: "Ihr Foto des Raums",
      afterAlt: "der Raum im Entwurf",
      renderOnly:
        "Dieser Entwurf entstand ohne Raumfoto, daher gibt es nur das Bild des Ergebnisses.",
      missingTitle: "Die Bilder dieses Entwurfs wurden nicht aufbewahrt",
      missingBody:
        "Der Entwurf wurde erstellt, aber das Kopieren der Bilder in Ihr Konto hat nicht geklappt. Die Einkaufsliste wurde gespeichert.",
      delete: "Diesen Entwurf löschen",
      deleteQuestion:
        "Diesen Entwurf, seine Bilder und seine Einkaufsliste löschen? Das lässt sich nicht rückgängig machen.",
      deleteConfirm: "Ja, löschen",
      back: "Alle meine Entwürfe",
    },
    settings: {
      title: "Einstellungen",
      description: "Der Name und der Markt Ihres Kontos, und wie Sie es löschen.",
      heading: "Konto*einstellungen*",
      lead: "Ihr Name, Ihr Markt und das Konto selbst.",
      profileTitle: "Profil",
      name: "Name",
      nameHint: "Wird im Kontomenü angezeigt. Sie können das Feld auch leer lassen.",
      market: "Markt",
      marketHint: "Wird mit Ihrem Profil gespeichert. Die Werkzeuge beginnen mit diesem Markt und seiner Währung.",
      markets: { GB: "Vereinigtes Königreich, £", DE: "Deutschland, €" },
      save: "Änderungen speichern",
      pending: "Wird gespeichert",
      saved: "Ihre Änderungen wurden gespeichert.",
      signInTitle: "Anmeldung",
      email: "E-Mail-Adresse",
      emailNote: "Die Adresse lässt sich hier noch nicht ändern.",
      password: "Passwort",
      passwordNote: "Wir schicken einen Link an diese Adresse, mit dem Sie ein neues wählen.",
      changePassword: "Neues Passwort wählen",
      deleteTitle: "Konto löschen",
      deleteBody:
        "Damit werden Ihr Profil, jeder Entwurf in Ihrem Verlauf und deren Bilder gelöscht, und Sie werden abgemeldet. Das lässt sich nicht rückgängig machen.",
      deleteConfirmLabel: "Geben Sie zur Bestätigung Ihre E-Mail-Adresse ein",
      deleteSubmit: "Mein Konto löschen",
      deleteMismatch: "Das ist nicht die E-Mail-Adresse dieses Kontos.",
      deleteFailed: "Das Konto konnte nicht gelöscht werden. Versuchen Sie es gleich noch einmal.",
      nameTooLong: "Verwenden Sie höchstens 80 Zeichen.",
      badMarket: "Wählen Sie einen der beiden Märkte.",
      failed: "Ihre Änderungen konnten nicht gespeichert werden. Versuchen Sie es gleich noch einmal.",
      session: "Sie sind nicht mehr angemeldet. Melden Sie sich erneut an und wiederholen Sie die Änderung.",
    },
  },
  // What the agent's server says in the chat: its steps, its failures and
  // the limits. Sent as text, in the language of the page that asked.
  agent: {
    searching: "Katalog wird durchsucht",
    rendering: "Raum wird ins Bild gesetzt",
    failed: "Der Assistent konnte nicht antworten. Bitte versuchen Sie es gleich noch einmal.",
    refused: "Der Assistent hat diese Anfrage abgelehnt. Beschreiben Sie Ihren Wunsch am besten anders.",
    cutOff: "Die Antwort des Assistenten brach ab, bevor sie fertig war. Bitte versuchen Sie es erneut.",
    tooManySteps:
      "Der Assistent hat zu viele Schritte gebraucht, ohne fertig zu werden. Bitte versuchen Sie es erneut, vielleicht mit einer einfacheren Bitte.",
    limits: {
      quota:
        "Sie haben die kostenlosen Entwürfe dieses Monats aufgebraucht, daher wurde kein neues Bild erstellt. Am Ersten des nächsten Monats beginnt die Zählung von vorn.",
      // Neither says why, and neither gives a figure.
      paused: "Die Werkzeuge pausieren für heute. Bitte kommen Sie morgen wieder.",
      unavailable: "Die Werkzeuge sind gerade nicht nutzbar. Bitte versuchen Sie es etwas später noch einmal.",
      "project-used-up": "Ihr Paket hat keine Entwürfe mehr übrig, daher wurde kein neues Bild erstellt.",
      "project-rooms": "Ihr Paket hat keinen Platz für einen weiteren Raum. Wählen Sie einen seiner Räume.",
      "project-unavailable": "Dieses Paket kann gerade nicht genutzt werden, daher wurde kein neues Bild erstellt.",
    },
  },
  notFound: {
    label: "Fehler 404",
    title: "Diese Seite gibt es nicht.",
    body: "Vielleicht hat sich in der Adresse ein Tippfehler eingeschlichen, oder die Seite ist umgezogen.",
    home: "Zurück zur Startseite",
    explore: "Beispielentwürfe ansehen",
    // On the 404 page for an address in no language, under the other copy.
    languageHome: "Zur deutschen Startseite",
  },
  legal: {
    label: "Rechtliches",
    updated: "Zuletzt aktualisiert am",
    draftTitle: "Entwurf, rechtliche Prüfung ausstehend",
    draftBody:
      "Dieser Text wurde noch nicht anwaltlich geprüft und kann sich vor dem Start noch ändern.",
    documents: "Rechtliche Dokumente",
    contents: "Auf dieser Seite",
  },
  // The notice a new visitor sees once. Passed to a client component, so it
  // holds strings only. One sentence: there is nothing to accept or refuse.
  cookieNotice: {
    label: "Cookies",
    text: "Diese Website verwendet nur notwendige Cookies, mit denen Sie angemeldet bleiben.",
    link: "Cookie-Richtlinie",
    ok: "OK",
  },
  footer: {
    tagline:
      "Raumentwürfe mit Möbeln, die Sie kaufen können. In Entwicklung; die Entwürfe auf dieser Website sind Beispiele.",
    affiliateNote: `Links zu Händlern auf dieser Website sind Affiliate-Links. ${brand} erhält eine Provision für qualifizierte Käufe, die über sie getätigt werden. An Ihrem Preis ändert das nichts.`,
    legalHeading: "Rechtliches",
    legal: {
      privacy: "Datenschutzerklärung",
      terms: "Nutzungsbedingungen",
      cookies: "Cookie-Richtlinie",
      "affiliate-disclosure": "Hinweis zu Affiliate-Links",
      imprint: "Impressum",
    },
    siteHeading: "Website",
    companyHeading: "Betreiber",
    operatedBy: "Betrieben von",
  },
};
