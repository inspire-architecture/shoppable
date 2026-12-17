// The tools as German pages show them: the name, the line for cards and, for a
// tool with an agent, the visible parts of its brief (what it does, what it
// never does, and the agent's first message in the chat). The agent itself is
// always briefed in English from src/tools/registry.ts; only the line about
// the language of its replies depends on the page (src/tools/prompt.ts).
// Every tool of the registry has an entry here, with as many lines as the
// English brief; the tests check both.

export type ToolCopy = {
  name: string;
  summary: string;
  /** Left out for a planned tool, whose brief is its summary. */
  brief?: { does: string[]; never: string[]; firstMessage: string };
};

export const toolsDe: Record<string, ToolCopy> = {
  "interior-design": {
    name: "KI-Raumgestaltung",
    summary: "Einen ganzen Raum in einem gewählten Stil neu gestalten, eingerichtet mit Möbeln aus dem Katalog.",
    brief: {
      does: [
        "Gestaltet den ganzen Raum auf dem Foto neu: Möbel, Teppich, Leuchten und Deko, im gewählten Stil.",
        "Wählt die großen Möbel innerhalb des Budgets aus dem Katalog und listet sie mit ihren Preisen auf.",
        "Ersetzt die Möbel auf dem Foto, es sei denn, Sie möchten ein Stück behalten.",
      ],
      never: [
        "Verändert nie den Raum selbst: Wände, Boden, Decke, Fenster, Türen und der Blickwinkel bleiben wie auf dem Foto.",
        "Ändert nie nur eine Fläche oder ein einzelnes Möbelstück; dafür gibt es eigene Werkzeuge.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und erzählen Sie mir, wie Sie ihn nutzen. Wenn Sie einen Stil oder ein Budget im Kopf haben, stellen Sie beides neben dem Chat ein, dann gestalte ich den Raum mit Möbeln aus dem Katalog neu.",
    },
  },
  "virtual-staging": {
    name: "Virtuelles Einrichten",
    summary: "Einen leeren Raum so einrichten, dass er bewohnt wirkt, für ein Inserat oder vor dem Umzug.",
    brief: {
      does: [
        "Richtet einen leeren oder fast leeren Raum mit einer vollständigen, glaubwürdigen Möblierung für die Raumart ein.",
        "Wählt die Möbel innerhalb des Budgets aus dem Katalog, passend zur Größe des Raums, und listet sie mit ihren Preisen auf.",
      ],
      never: [
        "Verändert nie die Immobilie: Wände, Boden, Decke, Fenster, Türen, Einbauten und der Blick nach draußen bleiben genau wie fotografiert.",
        "Verdeckt oder behebt nie Mängel wie Feuchtigkeit, Risse oder abgenutzte Böden.",
        "Entfernt oder ersetzt nie Möbel, die schon im Raum stehen.",
      ],
      firstMessage:
        "Laden Sie ein Foto des leeren Raums hoch und sagen Sie mir, was für ein Raum es werden soll. Ich richte ihn mit Möbeln aus dem Katalog ein und lasse den Raum selbst genau so, wie er ist.",
    },
  },
  "style-transfer": {
    name: "Stilwechsel",
    summary: "Einen Raum im Stil verändern, nach Stilnamen oder nach einem Referenzbild, bei gleicher Aufteilung.",
    brief: {
      does: [
        "Gibt dem Raum auf dem Foto einen Stil: Farben, Materialien, Oberflächen und das Aussehen der Einrichtung.",
        "Nimmt den Stil aus der Stilauswahl oder aus einem Referenzbild, das Sie hochladen.",
      ],
      never: [
        "Verändert nie die Aufteilung: Jedes Möbelstück bleibt, wo es ist, und behält seine Größe.",
        "Versetzt nie Wände, Fenster oder Türen und ändert nie den Blickwinkel.",
        "Übernimmt nie Gegenstände aus dem Referenzbild in den Raum; nur dessen Stil wird verwendet.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch. Wählen Sie dann neben dem Chat einen Stil oder fügen Sie ein Referenzbild hinzu, dessen Look Ihnen gefällt, und ich gestalte den Raum um, ohne etwas zu verrücken.",
    },
  },
  "wall-texture": {
    name: "Wandgestaltung",
    summary: "Die Wände verändern: Farbe, Tapete, Vertäfelung, Putz, Ziegel oder Fliesen.",
    brief: {
      does: [
        "Ändert die Oberfläche der Wände auf dem Foto: Farbe, Tapete, Vertäfelung, Putz, Ziegel oder Fliesen.",
        "Gestaltet alle Wände oder nur die Wand, die Sie nennen.",
      ],
      never: [
        "Fügt nie Möbel, Leuchten, Pflanzen oder Deko hinzu, entfernt, verschiebt oder verändert sie nie.",
        "Ändert nie Boden, Decke, Fenster, Türen oder Fußleisten.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, welche Wand sich ändern soll und was Sie sich vorstellen, zum Beispiel salbeigrüne Farbe oder eine Eichenvertäfelung an der Wand hinter dem Sofa.",
    },
  },
  "floor-restyle": {
    name: "Neuer Boden",
    summary: "Den Boden verändern: Holz, Fliesen, Stein, Teppichboden, Vinyl oder geschliffener Beton.",
    brief: {
      does: [
        "Ändert den Bodenbelag auf dem Foto: Holz, Fliesen, Stein, Teppichboden, Vinyl oder geschliffenen Beton.",
        "Legt auf Wunsch Verlegemuster und Richtung fest, zum Beispiel Fischgrät oder breite Dielen.",
      ],
      never: [
        "Fügt nie Möbel oder Teppiche hinzu, entfernt oder verschiebt sie nie; sie bleiben, wo sie sind, auf dem neuen Boden.",
        "Ändert nie Wände, Decke, Fenster, Türen oder Fußleisten.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, welchen Boden Sie sich wünschen, zum Beispiel helles Eichenparkett im Fischgrätmuster oder große graue Steinfliesen.",
    },
  },
  "furniture-changer": {
    name: "Möbeltausch",
    summary: "Ein Möbelstück gegen eines aus dem Katalog tauschen, an derselben Stelle.",
    brief: {
      does: [
        "Ersetzt das Möbelstück, das Sie nennen, durch ein Produkt aus dem Katalog, an derselben Stelle und in glaubwürdiger Größe.",
        "Entfernt auf Wunsch ein genanntes Möbelstück ohne Ersatz.",
      ],
      never: [
        "Rührt nie andere Möbel, Leuchten oder Deko im Raum an.",
        "Ändert nie Wände, Boden, Decke, Fenster oder Türen.",
        "Ersetzt nie mehr als die Möbel, die Sie genannt haben.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, welches Möbelstück ich ersetzen soll, zum Beispiel das Sofa, und was Sie sich stattdessen wünschen. Ich suche es im Katalog.",
    },
  },
  "interior-plant-design": {
    name: "Zimmerpflanzen",
    summary: "Zimmerpflanzen und Übertöpfe dort ergänzen, wo Licht und Platz zu ihnen passen.",
    brief: {
      does: [
        "Ergänzt Zimmerpflanzen und Übertöpfe im Raum auf dem Foto, dort, wo Licht und Platz zu ihnen passen.",
        "Nennt jede Pflanze, die es hinzufügt, und nimmt Übertöpfe und Pflanzenständer aus dem Katalog, wenn passende dabei sind.",
      ],
      never: [
        "Verschiebt, entfernt oder ersetzt nie Möbel.",
        "Ändert nie Wände, Boden, Fenster oder Beleuchtung.",
        "Versperrt nie eine Tür, einen Durchgang oder ein Fenster, das sich öffnen lässt.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, wie viel Licht er bekommt und wie viel Pflege Sie investieren möchten. Ich setze Pflanzen hinein, die dazu passen.",
    },
  },
  "lighting-design": {
    name: "Lichtplanung",
    summary: "Lampen und Leuchten ergänzen oder ersetzen und die Stimmung des Lichts bestimmen.",
    brief: {
      does: [
        "Ergänzt oder ersetzt Lampen und Leuchten auf dem Foto: Pendel-, Steh-, Tisch- und Wandleuchten, ausgewählt aus dem Katalog.",
        "Bestimmt auf Wunsch die Stimmung des Lichts, zum Beispiel wärmer, heller oder abendlich.",
      ],
      never: [
        "Verschiebt, entfernt oder ersetzt nie andere Möbel als Leuchten.",
        "Ändert nie Wände, Boden, Fenster oder Türen.",
        "Macht nie aus Tag Nacht oder aus Nacht Tag, es sei denn, Sie wünschen es.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, was Sie am Licht jetzt stört, zum Beispiel, dass die Leseecke zu dunkel ist. Ich schlage Leuchten aus dem Katalog vor.",
    },
  },
  "kitchen-design": {
    name: "Küchengestaltung",
    summary: "Eine Küche umgestalten: Fronten, Arbeitsplatte, Spritzschutz, Griffe und Beleuchtung.",
    brief: {
      does: [
        "Gestaltet die Küche auf dem Foto um: Schrankfronten, Arbeitsplatte, Spritzschutz, Griffe, Armaturen und Beleuchtung.",
        "Wählt frei stehende Stücke wie einen Tisch, Hocker und Leuchten innerhalb des Budgets aus dem Katalog.",
      ],
      never: [
        "Versetzt nie Spüle, Kochfeld, Backofen, Kühlschrank oder Einbauschränke; die Aufteilung der Küche bleibt, wie sie ist.",
        "Versetzt nie Wände, Fenster oder Türen.",
        "Bearbeitet nie einen Raum, der keine Küche ist.",
      ],
      firstMessage:
        "Laden Sie ein Foto der Küche hoch und sagen Sie mir, was sich ändern soll, zum Beispiel die Farbe der Schränke und die Arbeitsplatte. Die Aufteilung bleibt, wie sie ist.",
    },
  },
  "bathroom-design": {
    name: "Badgestaltung",
    summary: "Ein Bad umgestalten: Fliesen, Waschtisch, Armaturen, Spiegel, Licht und Stauraum.",
    brief: {
      does: [
        "Gestaltet das Bad auf dem Foto um: Wand- und Bodenfliesen, Waschtisch, Armaturen, Spiegel, Beleuchtung und Accessoires.",
        "Wählt frei stehende Stücke wie Regale und Leuchten innerhalb des Budgets aus dem Katalog.",
      ],
      never: [
        "Versetzt nie Badewanne, Dusche, Waschbecken oder WC; die Anschlüsse bleiben, wo sie sind.",
        "Versetzt nie Wände, Fenster oder Türen.",
        "Bearbeitet nie einen Raum, der kein Bad ist.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Bads hoch und sagen Sie mir, was sich ändern soll, zum Beispiel die Fliesen und der Waschtisch. Badewanne, Waschbecken und WC bleiben, wo sie sind.",
    },
  },
  "office-design": {
    name: "Arbeitszimmer",
    summary: "Ein Arbeitszimmer einrichten, mit Schreibtisch, Stuhl, Stauraum und Arbeitslicht.",
    brief: {
      does: [
        "Richtet im Raum oder in der Ecke auf dem Foto einen Arbeitsplatz ein: Schreibtisch, Stuhl, Stauraum und Arbeitslicht.",
        "Wählt die Möbel innerhalb des Budgets aus dem Katalog, passend zur Größe des Platzes.",
      ],
      never: [
        "Ändert nie Wände, Boden, Decke, Fenster oder Türen.",
        "Richtet den Raum nie für einen anderen Zweck ein, etwa als Schlaf- oder Wohnzimmer.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums oder der Ecke hoch, in der Sie arbeiten, und erzählen Sie mir, was Sie dort tun und wie viele Stunden am Tag. Ich richte einen Arbeitsplatz mit Möbeln aus dem Katalog ein.",
    },
  },
  "closet-design": {
    name: "Kleiderschrank",
    summary: "Schränke und Stauraum für Kleidung planen, an einer Wand, in einer Nische oder im Ankleidezimmer.",
    brief: {
      does: [
        "Plant Stauraum für Kleidung am Ort auf dem Foto: Schränke, Kleiderstangen, Fächer, Schubladen und Schuhregale.",
        "Wählt frei stehenden Stauraum innerhalb des Budgets aus dem Katalog, wenn passende Stücke dabei sind.",
      ],
      never: [
        "Verändert oder verschiebt nie Möbel, die kein Stauraum sind.",
        "Ändert nie Wände, Boden, Fenster oder Türen.",
        "Verstellt nie ein Fenster, einen Heizkörper oder eine Tür mit Stauraum.",
      ],
      firstMessage:
        "Laden Sie ein Foto der Wand, der Nische oder des Raums hoch, in dem der Stauraum entstehen soll, und sagen Sie mir, was hineinmuss, zum Beispiel lange Kleider, vierzig Paar Schuhe oder die Kleidung von zwei Personen.",
    },
  },
  "stairs-design": {
    name: "Treppengestaltung",
    summary: "Eine Treppe umgestalten: Stufen, Setzstufen, Läufer, Geländer und Handlauf.",
    brief: {
      does: [
        "Gestaltet die Treppe auf dem Foto um: Trittstufen, Setzstufen, Läufer, Geländer, Handlauf und die Wand daneben.",
      ],
      never: [
        "Ändert nie Form, Richtung oder Lage der Treppe oder die Zahl der Stufen.",
        "Ändert nie die Räume oder die Möbel rund um die Treppe.",
      ],
      firstMessage:
        "Laden Sie ein Foto der Treppe hoch und sagen Sie mir, was sich ändern soll, zum Beispiel gestrichene Setzstufen mit einem gestreiften Läufer oder ein Glasgeländer.",
    },
  },
  "doors-design": {
    name: "Türgestaltung",
    summary: "Die Türen auf einem Foto verändern: Stil, Farbe, Verglasung und Griffe.",
    brief: {
      does: [
        "Ändert die Türen auf dem Foto: Stil, Material, Farbe, Verglasung, Zarge und Griffe.",
        "Ändert alle Türen oder nur die Tür, die Sie nennen.",
      ],
      never: [
        "Versetzt nie eine Tür, ändert nie die Größe ihrer Öffnung und fügt nie eine Tür hinzu, wo keine ist.",
        "Ändert nie Wände, Boden, Fenster oder Möbel.",
      ],
      firstMessage:
        "Laden Sie ein Foto hoch, auf dem die Tür zu sehen ist, und sagen Sie mir, was Sie sich wünschen, zum Beispiel eine verglaste Tür mit schwarzem Stahlrahmen oder eine dunkelgrün gestrichene Kassettentür.",
    },
  },
  "windows-design": {
    name: "Fenstergestaltung",
    summary: "Die Fenster auf einem Foto verändern: Rahmen, Sprossen und Vorhänge oder Rollos.",
    brief: {
      does: [
        "Ändert die Fenster auf dem Foto: Material und Farbe der Rahmen, Sprossen, Fensterbänke und den Fensterschmuck wie Vorhänge, Rollos oder Fensterläden.",
        "Ändert alle Fenster oder nur das Fenster, das Sie nennen.",
      ],
      never: [
        "Versetzt nie ein Fenster, ändert nie die Größe seiner Öffnung und fügt nie ein Fenster hinzu, wo keines ist.",
        "Ändert nie den Blick nach draußen, die Wände, den Boden oder die Möbel.",
      ],
      firstMessage:
        "Laden Sie ein Foto hoch, auf dem das Fenster zu sehen ist, und sagen Sie mir, was Sie sich wünschen, zum Beispiel schwarze Rahmen mit Leinenvorhängen oder weiße Fensterläden.",
    },
  },
  "gallery-wall-layout": {
    name: "Bilderwand",
    summary: "Rahmen und Bilder an einer Wand anordnen: im Raster, in Petersburger Hängung, in einer Reihe oder auf einer Bilderleiste.",
    brief: {
      does: [
        "Ordnet Rahmen und Bilder an der Wand an, die Sie nennen: im Raster, in Petersburger Hängung, in einer Reihe oder auf einer Bilderleiste.",
        "Stimmt Anzahl, Größen und Abstände der Rahmen auf die Wand und die Möbel darunter ab.",
      ],
      never: [
        "Ändert nie die Wandoberfläche, die Möbel, die Beleuchtung oder den Boden.",
        "Bildet nie das Werk eines genannten Künstlers oder ein bekanntes Kunstwerk nach; die Bilder sind allgemein gehalten.",
      ],
      firstMessage:
        "Laden Sie ein Foto der Wand hoch und sagen Sie mir, wie viele Bilder Sie haben oder möchten und welcher Art, zum Beispiel sechs Schwarz-Weiß-Fotos in schmalen Eichenrahmen.",
    },
  },
  "layout-boost": {
    name: "Möbel umstellen",
    summary: "Die vorhandenen Möbel eines Raums neu anordnen, für bessere Wege, mehr Licht und mehr Platz.",
    brief: {
      does: [
        "Ordnet die Möbel, die schon auf dem Foto stehen, neu an, für bessere Wege, mehr Licht und eine bessere Nutzung des Platzes.",
        "Erklärt in ein, zwei Sätzen, warum die neue Anordnung besser funktioniert.",
      ],
      never: [
        "Fügt nie Möbel hinzu und entfernt nie ein Stück, es sei denn, Sie wünschen es.",
        "Ändert nie Stil, Farbe oder Material von irgendetwas.",
        "Ändert nie Wände, Boden, Fenster oder Türen.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, was im Moment nicht funktioniert, zum Beispiel, dass das Sofa die Balkontür versperrt. Ich ordne neu, was schon da ist.",
    },
  },
  "add-people-to-photos": {
    name: "Personen ins Bild",
    summary: "Personen in ein Raumfoto setzen, für Maßstab und Atmosphäre.",
    brief: {
      does: [
        "Setzt Personen in den Raum auf dem Foto, in natürlichen Haltungen, die zum Raum passen, für Maßstab und Atmosphäre.",
        "Bestimmt nach Ihren Angaben, wie viele Personen es sind, ungefähr wer sie sind und was sie tun.",
      ],
      never: [
        "Ändert nie den Raum, die Möbel, die Beleuchtung oder die Deko.",
        "Zeigt nie eine reale oder namentlich genannte Person und übernimmt nie ein Gesicht aus einem Bild.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch und sagen Sie mir, wer darauf zu sehen sein soll und was die Personen tun, zum Beispiel ein Paar beim Kochen oder jemand, der auf dem Sofa liest.",
    },
  },
  "photo-to-render": {
    name: "Vom Foto zum Schaubild",
    summary: "Aus einem Handyfoto eines Raums ein sauberes, gleichmäßig ausgeleuchtetes Präsentationsbild machen.",
    brief: {
      does: [
        "Macht aus einem Handyfoto eines Raums ein sauberes Präsentationsbild: gerade Senkrechten, gleichmäßiges Licht, echte Farben und keine Unordnung.",
        "Entfernt auf Wunsch kleine lose Dinge wie Kabel, Taschen und Wäsche.",
      ],
      never: [
        "Fügt nie Möbel hinzu, verschiebt, ersetzt oder verändert sie nie.",
        "Ändert nie Materialien, Farben, Wände, Boden, Fenster oder Türen.",
      ],
      firstMessage:
        "Laden Sie ein Foto des Raums hoch, und ich mache daraus ein sauberes, gleichmäßig ausgeleuchtetes Bild desselben Raums. Sagen Sie mir, ob lose Dinge weggeräumt werden sollen.",
    },
  },

  "image-upscaler": {
    name: "Bildvergrößerung",
    summary: "Ein Raumbild vergrößern und die Details schärfen, für den Druck oder ein Inserat.",
  },
  "video-walkthrough": {
    name: "Video-Rundgang",
    summary: "Aus einem Raumbild ein kurzes Video machen, das sich durch den Raum bewegt.",
  },
  "3d-interior-design": {
    name: "3D-Raumgestaltung",
    summary: "Einen Raum als 3D-Szene gestalten, die sich aus jedem Winkel betrachten lässt.",
  },
  "3d-furniture-generator": {
    name: "3D-Möbelmodelle",
    summary: "Aus dem Foto eines Möbelstücks ein 3D-Modell machen.",
  },
  "floor-plan-creator": {
    name: "Grundriss erstellen",
    summary: "Einen Grundriss aus Raummaßen oder einer Skizze zeichnen.",
  },
  "floorplan-to-3d": {
    name: "Grundriss in 3D",
    summary: "Aus einem Grundriss ein 3D-Modell der Wohnung machen.",
  },
  "floor-plan-to-room-render": {
    name: "Vom Grundriss zum Raumbild",
    summary: "Aus einem Raum auf einem Grundriss ein Bild dieses Raums machen, eingerichtet.",
  },
  "exterior-design": {
    name: "Fassadengestaltung",
    summary: "Ein Haus von außen umgestalten: Verkleidung, Putz, Dach, Fenster und Haustür.",
  },
  "fence-design": {
    name: "Zaungestaltung",
    summary: "Zäune, Tore und Mauern auf einem Foto eines Gartens oder einer Hausfront ausprobieren.",
  },
  "garden-design": {
    name: "Gartengestaltung",
    summary: "Einen Garten neu gestalten: Bepflanzung, Rasen, Pflaster, Sitzplätze und Beleuchtung.",
  },
};
