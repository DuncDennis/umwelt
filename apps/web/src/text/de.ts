import type { Texts } from "./en";

const number = (value: number, digits = 0) =>
  value.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
const moment = (time: number) =>
  new Date(time).toLocaleString("de-DE", { dateStyle: "long", timeStyle: "short" });

/** Every German text of the app. The compiler checks that none is missing. */
export const de: Texts = {
  number,

  loading: "Das Land steigt aus dem Meer…",
  failed: "Die Artendaten konnten nicht geladen werden. Prüfe deine Verbindung und lade die Seite neu.",
  switchLanguage: "Switch to English",
  switchMode: (dark) => `Zu ${dark ? "heller" : "dunkler"} Ansicht wechseln`,
  close: "Schließen",

  ranks: ["Reich", "Stamm", "Klasse", "Ordnung", "Familie", "Gattung", "Art"],
  tiers: { common: "häufig", uncommon: "gelegentlich", rare: "selten", epic: "episch", legendary: "legendär" },
  odds: (oneIn, kingdom) => `1 von ${oneIn} ${{ 1: "Tierbeobachtungen", 47126: "Pflanzenbeobachtungen", 47170: "Pilzbeobachtungen" }[kingdom]}`,
  outOf: (part, whole) => `${number(part)} von ${number(whole)}`,
  speciesOutOf: (part, whole) => `${number(part)} von ${number(whole)} Arten`,
  noPhoto: "Kein Foto",
  photoFree: "Foto: keine Rechte vorbehalten (CC0)",
  photoReserved: (author) => `Foto © ${author}, alle Rechte vorbehalten`,
  photoCredit: (author, licence) => `Foto © ${author}, einige Rechte vorbehalten (${licence})`,

  game: {
    tabs: { world: "Welt", finds: "Funde", tags: "Merkmale", add: "Eintragen" },
    main: "Hauptmenü",
    beside: "Neben der Karte",
    tree: "Baum des Lebens",
    backOut: "Zurück nach außen",
    home: "Umwelt: zurück zu allem Leben",
  },

  world: {
    branches: "Zweige",
    found: "gefunden",
    notFound: "noch nicht gefunden",
    more: (count) => `${number(count)} weitere`,
    locked: "gesperrt",
    unlocked: "freigeschaltet",
    lockedRegion: "Gesperrtes Gebiet",
    unknownSpecies: "Unbekannte Art",
    oneSpecies: "eine Art schaltet es frei",
    lockedCount: (count) => `${number(count)} ${count === 1 ? "gesperrtes Gebiet" : "gesperrte Gebiete"}`,
    unknownCount: (count) => `${number(count)} unbekannte ${count === 1 ? "Art" : "Arten"}`,
    oneSpeciesEach: "Je eine Art genügt",
    tapAgain: "zum Öffnen nochmal tippen",
  },

  rankBar: {
    label: "Ebene im Baum des Lebens",
    path: "Weg zu dieser Gruppe",
    back: (rank, name) => `Zurück zu ${rank}: ${name}`,
  },

  accounts: {
    title: "Konten",
    button: (login) => (login ? `Konten, ${login} ist geöffnet` : "Konten"),
    howTo: "Deine Welt wächst aus deinen öffentlichen Beobachtungen auf iNaturalist. Alle aus Mitteleuropa zählen, auch alte, sobald die Art von der Community bestätigt ist und wenn sie auf der Karte ist. Dein Benutzername genügt.",
    username: "Dein Benutzername bei iNaturalist",
    add: "Benutzernamen von iNaturalist hinzufügen",
    open: "Öffnen",
    asking: (login) => `iNaturalist wird nach ${login} gefragt…`,
    progress: (login, done, all) => `${login}: ${number(done)} von ${number(all)} Beobachtungen eingelesen.`,
    offline: "Diese Vorschau erreicht iNaturalist nicht. In der App genügt dein Benutzername, um deine Welt zu öffnen.",
    failed: (login) => `iNaturalist hat zu ${login} nicht geantwortet. Prüfe deine Verbindung und versuch es noch einmal.`,
    unknown: (login) => `Bei iNaturalist gibt es niemanden namens ${login}. Prüfe die Schreibweise.`,
    notRead: "noch nicht eingelesen",
    look: (login, last) => `Nach neuen Funden von ${login} suchen${last === null ? "" : `, zuletzt am ${moment(last)}`}`,
    days: (count) => `${count}d`,
    unseen: (count) => `${number(count)} ${count === 1 ? "neuer Fund" : "neue Funde"}`,
    profile: (login) => `${login} auf iNaturalist öffnen`,
    removeOne: (login) => `${login} entfernen`,
    reallyRemove: (login) => `${login} von diesem Gerät entfernen? Die Funde bleiben auf iNaturalist.`,
    remove: "Entfernen",
    keep: "Behalten",
    practice: "Übungswelt",
    pretendFinds: "mit erfundenen Funden",
  },

  practice: {
    title: "Übungsfunde eintragen",
    howTo: "Wähle eine oder mehrere Arten. Sie kommen an wie neue Funde von iNaturalist.",
    search: "Art",
    hint: "Name auf Deutsch, Englisch oder Latein",
    noHit: "Keine Art auf der Karte heißt so.",
    picked: "Ausgewählt",
    unpick: (name) => `${name} von der Liste nehmen`,
    add: (count) => (count === 1 ? "1 Fund eintragen" : `${number(count)} Funde eintragen`),
    all: "Alle Arten",
    unlockHint: "Sieh dir die ganze Karte an, als hättest du alles gefunden. Deine eigenen Übungsfunde bleiben erhalten.",
    unlockAll: (count) => `Alle ${number(count)} Arten freischalten`,
    allUnlocked: "Alle Arten sind freigeschaltet.",
    lockAgain: "Wieder sperren",
    startOver: "Alle Übungsfunde entfernen",
  },

  info: {
    title: "Über Umwelt",
    about: "Mit Umwelt entdeckst du spielerisch die Arten um dich herum. Grundlage sind deine Beobachtungen auf iNaturalist. Jede Art, die du findest, schaltet ihren Zweig im Baum des Lebens frei, auf einer Karte aus Sechsecken.",
    region: "Bisher umfasst Umwelt die Tiere, Pflanzen und Pilze Mitteleuropas: aus Deutschland, Österreich, der Schweiz, Liechtenstein, Luxemburg, Tschechien, Polen, der Slowakei, Ungarn und Slowenien.",
    name: "Die Umwelt eines Tieres ist die Welt, wie dieses Tier sie wahrnimmt. So hat der Biologe Jakob von Uexküll den Begriff geprägt.",
    login: "Anmeldung",
    noLogin: "Du musst dich nicht anmelden. Beobachtungen auf iNaturalist sind öffentlich, also genügt dein Benutzername. Umwelt liest sie nur: Es fragt nie nach deinem Passwort und kann auf iNaturalist nichts ändern. Deshalb kannst du dir auch die Welt aller anderen Nutzer ansehen.",
    faq: "Häufige Fragen",
    questions: [
      {
        question: "Ich habe etwas auf iNaturalist beobachtet. Warum ist es kein neuer Fund?",
        answer: [
          "Drei Dinge müssen stimmen:",
          "1. Die Beobachtung ist bestätigt. Mindestens ein anderer Nutzer muss dir bei der Art zustimmen. iNaturalist gibt ihr dann den Status „Research Grade“.",
          "2. Sie stammt aus Mitteleuropa. Wenn du ihren Ort auf iNaturalist auf privat gestellt hast, kann Umwelt das nicht erkennen und lässt sie weg. Ein verschleierter Ort ist kein Problem.",
          "3. Die Art ist auf der Karte. Dafür braucht sie mindestens 35 bestätigte Beobachtungen aller Nutzer in Mitteleuropa.",
        ],
      },
      {
        question: "Wie wird eine Beobachtung bestätigt?",
        answer: [
          "Sie braucht ein Datum, einen Ort und ein Foto oder eine Tonaufnahme. Scharfe Fotos von mehreren Seiten und dein eigener Vorschlag für die Art helfen anderen, dir zuzustimmen. Sind sich die Nutzer uneinig, müssen mehr als zwei Drittel für dieselbe Art sein.",
          "Das kann dauern. Manche Arten lassen sich auf Fotos nicht unterscheiden, deshalb wird nicht jede Beobachtung bestätigt.",
        ],
      },
      {
        question: "Jetzt ist sie bestätigt. Wann erscheint sie?",
        answer: ["Umwelt sucht nach neuen Funden, wenn du es öffnest oder dorthin zurückkehrst, aber höchstens alle fünf Minuten. Sofort geht es so: Öffne oben die Konten und tippe auf den runden Pfeil neben deinem Namen."],
      },
      {
        question: "iNaturalist zeigt mehr als 35 Beobachtungen einer Art. Warum ist sie nicht auf der Karte?",
        answer: ["Umwelt zählt nur bestätigte Beobachtungen mit einem frei lizenzierten Foto, und zwar bis zu dem Tag, der unten bei „Daten“ steht. iNaturalist zeigt alle, deshalb ist die Zahl dort höher. Hybriden sind nie auf der Karte."],
      },
      {
        question: "Zählen Haustiere, Zootiere und Gartenpflanzen?",
        answer: ["Nein, nur was wild lebt. Beobachtungen, die auf iNaturalist als gefangen oder kultiviert markiert sind, bekommen den Status „Research Grade“ nicht. Eine Wildbiene in deinem Garten zählt aber."],
      },
      {
        question: "Warum ist einer meiner Funde verschwunden?",
        answer: ["Umwelt richtet sich nach iNaturalist. Ein Fund verschwindet, wenn die Beobachtung gelöscht wurde oder sich die Community bei der Art nicht mehr einig ist. Einigt sie sich auf eine andere Art, hast du stattdessen diese gefunden."],
      },
      {
        question: "Kann ich ohne Konto bei iNaturalist spielen?",
        answer: ["Du kannst dich umsehen: Öffne oben die Konten und wähle die Übungswelt. Dort trägst du erfundene Funde ein. Für eigene Funde brauchst du ein Konto bei iNaturalist, das kostenlos ist."],
      },
    ],
    map: "Artenkarte",
    hierarchy: "Jedes Sechseck ist eine Art. Nah verwandte Arten bilden eine Gattung, Gattungen eine Familie, und so geht es weiter über Ordnung, Klasse und Stamm bis zu den drei Reichen: Tiere, Pflanzen und Pilze. Jedes Gebiet, das du öffnest, führt dich eine Ebene tiefer.",
    unlocking: "Am Anfang ist alles gesperrt. Eine gefundene Art schaltet alle Gruppen frei, zu denen sie gehört. Sie verrät dir auch die Namen der anderen Arten ihrer Gattung, aber finden musst du diese noch. Alle anderen Gebiete bleiben gepunktet und tragen ein Schloss statt eines Namens.",
    counts: "Ein Fund zählt, sobald die Community auf iNaturalist die Art bestätigt hat, wenn er aus Mitteleuropa stammt und die Art auf der Karte ist. Auch alte Funde zählen.",
    legend: "Die Helligkeit eines Sechsecks zeigt, wie weit du bist:",
    generated: "Ein Programm hat die Karte gezeichnet. Jedes Reich wurde ein Kontinent, mit Meer um jeden Stamm und jede Klasse. Je mehr Arten eine Gruppe hat, desto mehr Land bekommt sie. Bis hinab zu den Familien ist das Land entlang des evolutionären Stammbaums aus dem Open Tree of Life geteilt, sodass nahe Verwandte nah beieinander liegen. Die Form der Küsten und Grenzen ist Zufall.",
    levels: "Hierarchie",
    icon: "Das Bild in einem Symbol zeigt die Gruppe, sein Rand die Ebene. Mit jeder Ebene bis zur Gattung kommt am Rand etwas dazu, wie hier auf dem Weg zum Rotfuchs:",
    borders: [
      "einfacher Rand",
      "ein Punkt auf jeder Ecke",
      "eine Linie verbindet die Punkte",
      "eine zweite Linie",
      "ein Punkt zwischen den Ecken",
      "zwei Punkte zwischen den Ecken",
      "Foto im Rahmen der Seltenheit",
    ],
    shared: "Gattungen, Familien und kleine Ordnungen haben kein eigenes Bild und zeigen das der nächsten Gruppe über ihnen.",
    data: "Daten",
    selection: "Die Arten auf der Karte stammen aus dem offenen Datensatz von iNaturalist vom 27. November 2026. Er enthält Beobachtungen aller Nutzer, die ein frei lizenziertes Foto haben. Umwelt verwendet die aus Mitteleuropa, deren Art die Community bestätigt hat („Research Grade“).",
    minimum: (species, animals, plants, fungi) =>
      `Eine Art ist auf der Karte, wenn sie mindestens 35 dieser Beobachtungen hat. Das ergibt ${number(species)} Arten: ${number(animals)} Tiere, ${number(plants)} Pflanzen und ${number(fungi)} Pilze. Rund 20.000 weitere haben weniger und zusammen nur etwa 1 % der Beobachtungen. Die Grenze hält die meisten Irrgäste und Fehlbestimmungen fern, aber auch einige wirklich seltene Arten.`,
    leftOut: "Es fehlt alles Leben, das nicht zu den Tieren, Pflanzen oder Pilzen gehört, etwa Bakterien, Schleimpilze und Braunalgen.",
    rarity: "Seltenheit",
    notNature: "Seltenheit heißt hier, wie selten eine Art auf iNaturalist gemeldet wird, nicht unbedingt, wie selten sie in der Natur ist.",
    rule: (times) =>
      `Jede Art wird mit ihrem eigenen Reich verglichen: Tiere, Pflanzen oder Pilze. Je weniger Beobachtungen sie hat, desto überraschender ist jede einzelne. Maßstab ist die durchschnittliche Überraschung aller Beobachtungen im Reich. Arten bis zu diesem Wert sind häufig. Jede weitere Stufe ist bis zu ${number(times)}-mal so selten wie die vorige.`,
    average: (animals, plants, fungi) =>
      `In Mitteleuropa entspricht der Durchschnitt einer Art mit 1 von ${animals} Tier-, 1 von ${plants} Pflanzen- oder 1 von ${fungi} Pilzbeobachtungen.`,
    frames: { common: "Bronze", uncommon: "Silber", rare: "Gold", epic: "Diamant", legendary: "Kosmisch" },
    rarer: (from, to) => {
      if (from === null) return "Durchschnitt oder öfter";
      if (to === null) return `über ${number(from)}-mal so selten`;
      return from === 1 ? `bis ${number(to)}-mal so selten` : `${number(from)}- bis ${number(to)}-mal so selten`;
    },
    species: (count) => `${number(count)} Arten`,
    formula: (bits) =>
      `In Zahlen: Überraschung = −log₂(Anteil an den Beobachtungen im Reich). Der Durchschnitt ist die Entropie, und eine Stufe ist ${number(bits)} Bit breit.`,
    places: "Die Rahmen in deinen Funden und auf der Weltkarte um die Arten einer Gattung zeigen die Seltenheit in Mitteleuropa. Auf der Karte einer Art steht sie auch für jedes Land und jede Region, in der du die Art beobachtet hast, genauso berechnet aus den Beobachtungen dort. Der Punkt neben jedem Ort hat die Farbe des Rahmens.",
    sources: "Quellen",
    from: {
      records: "Beobachtungen, Namen, Fotos und Rote Liste",
      relatives: "Evolutionärer Stammbaum",
      texts: "Texte zu den Gruppen, gekürzt, und viele Merkmale",
      plants: "Lebensräume der Pflanzen",
      fungi: "Rollen der Pilze",
      birds: "Rollen und Lebensräume der Vögel",
      land: "Landschaft um die Beobachtungen",
      borders: "Grenzen der Länder und Regionen",
    },
    icons: "Das Logo und die Symbole der Gruppen sind eigene Holzschnitte unter CC BY 4.0.",
    notAffiliated: "Umwelt gehört nicht zu iNaturalist.",
    project: "Datenschutz und GitHub",
    open: "Der Quellcode ist öffentlich, und Ideen sind dort willkommen.",
    code: "Umwelt auf GitHub",
    version: (version, beta) => `Version ${version}${beta ? ", eine Beta. Manches kann sich noch ändern oder nicht funktionieren." : "."}`,
  },

  install: {
    title: "Umwelt auf den Startbildschirm legen",
    why: "Dann öffnet es sich wie eine App, ohne die Leisten des Browsers. Aus einem Store musst du nichts laden.",
    now: "Installieren",
    steps: {
      safari27: ["Tippe auf den Knopf links in der Adressleiste und dann auf „Teilen“.", "Wähle „Zum Home-Bildschirm“. Wenn du es nicht siehst, scrolle nach unten oder lass dir mehr Aktionen anzeigen.", "Lass „Als Web-App öffnen“ eingeschaltet und tippe auf „Hinzufügen“."],
      safari26: ["Tippe auf die drei Punkte neben der Adressleiste und dann auf „Teilen“. Wenn du das Teilen-Symbol siehst, ein Quadrat mit Pfeil, tippe stattdessen darauf.", "Wähle „Zum Home-Bildschirm“. Wenn du es nicht siehst, scrolle nach unten oder lass dir mehr Aktionen anzeigen.", "Lass „Als Web-App öffnen“ eingeschaltet und tippe auf „Hinzufügen“."],
      safari: ["Tippe auf das Teilen-Symbol, ein Quadrat mit Pfeil.", "Wähle „Zum Home-Bildschirm“. Wenn du es nicht siehst, scrolle nach unten.", "Tippe auf „Hinzufügen“."],
      chromeIos: ["Tippe auf das Teilen-Symbol in der Adressleiste, ein Quadrat mit Pfeil.", "Wähle „Zum Home-Bildschirm“. Wenn du es nicht siehst, scrolle nach unten oder lass dir mehr Aktionen anzeigen.", "Tippe auf „Hinzufügen“."],
      otherIos: ["Öffne das Menü des Browsers und tippe auf „Teilen“.", "Wähle „Zum Home-Bildschirm“. Wenn es fehlt, öffne diese Seite in Safari.", "Tippe auf „Hinzufügen“."],
      insideIos: ["Diese Seite ist innerhalb einer anderen App geöffnet. Öffne deren Menü und wähle, dass die Seite in Safari geöffnet wird.", "Dort erscheinen dann die Schritte für Safari."],
      chrome: ["Tippe oben rechts auf die drei Punkte.", "Wähle „Zum Startbildschirm hinzufügen“ oder „App installieren“.", "Bestätige mit „Installieren“."],
      samsung: ["Öffne das Menü mit den drei Strichen.", "Wähle „Hinzufügen zu“ oder „Seite hinzufügen zu“ und dann „Startbildschirm“.", "Bestätige."],
      otherAndroid: ["Öffne das Menü des Browsers.", "Wähle „Zum Startbildschirm hinzufügen“ oder „Installieren“.", "Bestätige."],
      insideAndroid: ["Diese Seite ist innerhalb einer anderen App geöffnet. Öffne deren Menü und wähle, dass die Seite in deinem Browser geöffnet wird.", "Dort erscheinen dann die Schritte für diesen Browser."],
    },
    separate: "Gib deinen Benutzernamen von iNaturalist danach in der App ein. Sie übernimmt nicht, was du im Browser einträgst.",
    later: "Diese Schritte findest du später hinter dem Info-Knopf oben.",
    browser: "Im Browser weitermachen",
  },

  legal: {
    title: "Datenschutz",
    withNotice: "Impressum und Datenschutz",
    operator: "Betreiber dieser Seite",
    privacy: [
      { title: "Kurz gesagt", text: "Umwelt hat keine Anmeldung, keine Cookies, keine Werbung und keine Besucherstatistik. Der Betreiber erhält keine Daten aus deinem Spiel." },
      { title: "Aufruf der Seite", text: "Die Seite liegt bei GitHub Pages, einem Dienst der GitHub, Inc. in den USA. GitHub protokolliert aus Sicherheitsgründen die IP-Adresse aller Besucher. Ohne sie kann die Seite nicht ausgeliefert werden. Rechtsgrundlage ist das berechtigte Interesse am sicheren Betrieb der Seite (Art. 6 Abs. 1 Buchst. f DSGVO)." },
      { title: "Funde und Fotos", text: "Wenn du einen Benutzernamen hinzufügst, fragt dein Browser bei iNaturalist in den USA nach dessen öffentlichen Beobachtungen. Fotos kommen von iNaturalist und aus dessen Speicher bei Amazon Web Services, auch bei Übungsfunden. Tonaufnahmen kommen von iNaturalist, sobald du sie abspielst. Beide Dienste erhalten deine IP-Adresse, iNaturalist auch den Benutzernamen. Das geschieht, weil du diese Funde angefordert hast (Art. 6 Abs. 1 Buchst. f DSGVO)." },
      { title: "Auf deinem Gerät", text: "Dein Browser speichert die Artdaten des Spiels, die Sprache, deine Wahl von hell oder dunkel, die Benutzernamen, eine Kopie ihrer öffentlichen Beobachtungen, Links zu Profilbildern und Artfotos mit den Namen der Fotografen, Übungsfunde und ob du die Schritte zum Installieren schon gesehen hast. Das ist für das Spiel nötig und bleibt auf deinem Gerät. Wenn du ein Konto entfernst, wird seine Kopie gelöscht. Wenn du die Websitedaten im Browser löschst, ist alles weg." },
      { title: "Deine Rechte", text: "Du kannst vom Betreiber Auskunft, Berichtigung, Löschung, Einschränkung und Datenübertragbarkeit verlangen und der Verarbeitung widersprechen. Du kannst dich auch bei einer Datenschutzbehörde beschweren." },
    ],
    contact: "Kontakt",
    contactHow: "Fragen und Anliegen gehören auf die Projektseite bei GitHub. Alles dort ist öffentlich, also lass private Angaben weg.",
    issues: "Issues von Umwelt öffnen",
    policies: "Datenschutzerklärungen der Dienste",
  },

  reveal: {
    label: (name) => `Neuer Fund: ${name}`,
    new: "neu",
    count: (count) => `${number(count)} ${count === 1 ? "neuer Fund" : "neue Funde"}`,
    others: (count) => `${number(count)} weitere ${count === 1 ? "Art" : "Arten"}`,
    unlocked: (groups) =>
      groups === 0 ? "Eine neue Art für dich." : `Eine neue Art für dich. Sie schaltet ${number(groups)} ${groups === 1 ? "Gruppe" : "Gruppen"} frei.`,
    groups: "Freigeschaltete Gruppen",
    again: "Diese Art hattest du schon gefunden.",
    observations: (count) => `${number(count)} neue Beobachtungen.`,
    toSpecies: "Zum Steckbrief",
  },

  tags: {
    title: "Merkmale",
    choose: "Ein Merkmal auf der Karte aufleuchten lassen",
    chosen: (name) => `${name} leuchtet auf der Karte. Ein anderes Merkmal wählen`,
    shut: "Merkmale schließen",
    none: "Keins gewählt",
    clear: "Licht löschen",
    layers: {
      role: { title: "Rollen", one: "Rolle", rule: "Wovon eine Art lebt. Jede hat nur eine." },
      habitat: { title: "Lebensräume", one: "Lebensraum", rule: "Wo man sie sucht. Einer oder zwei pro Art." },
      badge: { title: "Abzeichen", one: "Abzeichen", rule: "Etwas Besonderes. Viele Arten haben keines." },
    },
    names: {
      producer: "Erzeuger", eater: "Pflanzenfresser", predator: "Räuber", omnivore: "Allesfresser", recycler: "Verwerter", parasite: "Parasit", partner: "Symbiosepartner",
      forest: "Wald", meadow: "Wiese", freshwater: "Süßwasser", wetland: "Moor & Sumpf", coast: "Küste", mountains: "Gebirge", rock: "Fels", town: "Stadt & Feld",
      poisonous: "Giftig", venomous: "Giftbiss & Stich", pollinator: "Bestäuber", nocturnal: "Nachtaktiv", migratory: "Zieht", carnivorous: "Fleischfressend", threatened: "Bedroht", introduced: "Eingeschleppt",
    },
    meanings: {
      producer: "Macht seine Nahrung selbst, aus Licht, Wasser und Luft. Fast jede Nahrungskette beginnt hier.",
      eater: "Lebt vor allem von Pflanzen: von Blättern, Saft, Samen, Nektar oder Pollen. Wer Algen oder Pilze abweidet, gehört auch dazu.",
      predator: "Lebt vor allem von Tieren, die er fängt.",
      omnivore: "Frisst Pflanzen und Tiere.",
      recycler: "Lebt von Totem: Holz, Laub, Dung oder Aas. So kommen die Nährstoffe zurück in den Boden.",
      parasite: "Holt sich seine Nahrung von einem lebenden Wirt und gibt nichts zurück. Die Mistel und einige andere grüne Pflanzen sind nur halbe Parasiten, weil sie auch das Licht nutzen.",
      partner: "Ein Pilz, der in enger Partnerschaft mit einer Pflanze oder Alge lebt. Beide Seiten ernähren einander.",
      forest: "Wälder, ihre Ränder und Lichtungen.",
      meadow: "Wiesen, Weiden, trockene Heiden und anderes offenes Grasland.",
      freshwater: "Flüsse, Bäche, Seen und Teiche mit ihren Ufern.",
      wetland: "Moore, Sümpfe und feuchte Heiden.",
      coast: "Strände, Dünen, Watt und Felsen am Meer, und das Meer selbst.",
      mountains: "Das Hochgebirge, um die Baumgrenze und darüber.",
      rock: "Felsen, Geröll, Steinbrüche und alte Mauern.",
      town: "Wo Menschen das Land prägen: Gärten, Parks, Dörfer, Felder und Hecken.",
      poisonous: "Schadet Menschen, die sie essen oder berühren.",
      venomous: "Hat einen Biss oder Stich mit Gift, den Menschen spüren.",
      pollinator: "Trägt Pollen von Blüte zu Blüte.",
      nocturnal: "Vor allem nachts unterwegs.",
      migratory: "Wandert weit zwischen Regionen, mit den Jahreszeiten oder einmal im Leben.",
      carnivorous: "Eine Pflanze, die Tiere fängt, um an Nährstoffe zu kommen.",
      threatened: "Weltweit gefährdet, stark gefährdet oder vom Aussterben bedroht, laut Roter Liste der IUCN.",
      introduced: "Von Menschen nach Mitteleuropa gebracht.",
    },
    cautions: {
      poisonous: "Iss nie eine Art, nur weil dieses Abzeichen fehlt. Vielleicht erwähnen unsere Quellen das Gift bloß nicht.",
      venomous: "Auch eine Art ohne dieses Abzeichen kann stechen oder beißen.",
      threatened: "Die meisten Insekten und Pilze hat die IUCN nicht bewertet. Ihr Abzeichen kann schon deshalb fehlen. Eine Art kann auch hier selten und anderswo häufig sein.",
    },
    unknown: { role: "Rolle noch nicht bekannt", habitat: "Lebensraum noch nicht bekannt" },
    typical: (what, rank, name) => `${what}: typisch für ${rank === 0 ? "das" : rank === 1 ? "den" : "die"} ${de.ranks[rank]} ${name}.`,
    fromRecords: "Lebensraum: aus den Orten abgeleitet, an denen die Art gemeldet wurde.",
    clues: "Hinweise",
    clueText: "Die Merkmale verraten, wonach du suchen musst.",
    found: (part, whole) => `${number(part)} von ${number(whole)} gefunden`,
    nothing: "hier keine",
    onMap: "Auf der Karte aufleuchten lassen",
    known: "Gefunden",
    missing: "Noch zu finden",
    missingFirst: "Die am häufigsten gemeldeten stehen vorn.",
    more: (left) => `Mehr zeigen (noch ${number(left)})`,
    notFound: "Noch nicht gefunden",
    how: "Woher die Merkmale kommen",
    sources: "Rollen, Lebensräume und Abzeichen stammen aus veröffentlichten Listen für Pflanzen, Pilze und Vögel und aus der Wikipedia. Wo es zur Art selbst nichts gibt, zählt ihre Gattung oder Familie, aber nur, wenn sich deren Mitglieder gleichen. Manche Lebensräume sind aus der Landschaft um die Fundorte abgeleitet, und davon ist etwa jeder zehnte falsch. Die Karte der Art sagt das jeweils dazu. Was nicht bekannt ist, hat kein Merkmal.",
  },

  finds: {
    label: "Funde",
    nothing: "Noch nichts gefunden",
    count: (count) => `${number(count)} ${count === 1 ? "Art" : "Arten"} gefunden`,
    sortBy: "Sortieren nach",
    orders: { level: "Ebene", time: "Zeit", place: "Ort", rarity: "Seltenheit" },
    month: (month) => new Date(`${month}-01T12:00`).toLocaleDateString("de-DE", { month: "long", year: "numeric" }),
    noRegion: "Region unbekannt",
    tagged: (part, whole) => `${number(part)} deiner ${number(whole)} Funde`,
    noneTagged: "Keiner deiner Funde hier",
    showAll: "Alle Funde zeigen",
    empty: "Hier erscheint jede Art, die du findest, sobald sie bei iNaturalist bestätigt ist. Mit dem Kontoknopf oben fügst du deinen Benutzernamen hinzu.",
    emptyPractice: "Hier erscheint jede Art, die du einträgst.",
    toAdd: "Übungsfunde eintragen",
    more: (left) => `Mehr anzeigen (noch ${number(left)})`,
    onlyPractice: "Das sind Übungsfunde. Füge deinen Benutzernamen bei iNaturalist hinzu, um deine eigene Welt zu sehen.",
  },

  card: {
    pictures: "Fotos",
    previous: "Voriges Foto",
    next: "Nächstes Foto",
    defaultPhoto: "Artfoto auf iNaturalist",
    toMap: "Auf der Karte ansehen",
    speciesPage: "Seite der Art auf iNaturalist",
    observations: (count) => (count === 1 ? "Deine Beobachtung" : `Deine ${number(count)} Beobachtungen`),
    on: date,
    noDate: "Datum verborgen",
    noPlace: "Ort verborgen",
    rough: (place) => `${place} (ungefährer Ort)`,
    play: "Abspielen",
    pause: "Anhalten",
    position: "Stelle in der Aufnahme",
    noSound: "Die Aufnahme ließ sich nicht abspielen.",
    soundCredit: (author, licence) =>
      licence === "CC0" ? "Aufnahme: keine Rechte vorbehalten (CC0)" : `Aufnahme © ${author}, ${licence === null ? "alle Rechte vorbehalten" : `einige Rechte vorbehalten (${licence})`}`,
    showAll: (count) => `Alle ${number(count)} anzeigen`,
    notYet: "Du hast diese Art noch nicht gefunden.",
    found: (count, first) => {
      const often = count === 1 ? "Einmal" : `${number(count)}-mal`;
      return first === null ? `${often} gefunden.` : `${often} gefunden, zuerst am ${date(first)}.`;
    },
    practiceOnly: "Nur zur Übung.",
    branch: "Ihr Zweig",
    neverRecorded: "nie gemeldet",
    typical: (place, times) =>
      `Typisch für ${place}: Die Art wird hier ${number(times, 1)}-mal so oft gemeldet wie in ganz Mitteleuropa.`,
  },

  locked: {
    species: "Du hast diese Art noch nicht gefunden. Ein Fund schaltet sie und alle ihre Gruppen frei.",
    namedSpecies: "Du hast diese Art noch nicht gefunden. Du kennst ihren Namen, weil du eine andere Art ihrer Gattung gefunden hast.",
    group: (rank) =>
      `${["Dieses Reich", "Dieser Stamm", "Diese Klasse", "Diese Ordnung", "Diese Familie", "Diese Gattung"][rank]} ist noch gesperrt. Eine einzige Art daraus genügt zum Freischalten.`,
    recorded: (count, place) =>
      `${number(count)} ${count === 1 ? "Art daraus wurde" : "Arten daraus wurden"} ${place} schon gemeldet.`,
  },

  life: {
    kingdoms: "Die Reiche des Lebens",
    sorted: "Alle Lebewesen sind miteinander verwandt. Die Biologie ordnet sie in große Gruppen, die Reiche.",
    inPlay: "Drei Reiche sind im Spiel:",
    others: "Die anderen Reiche",
    notInPlay: "iNaturalist führt fünf weitere: Bakterien, Archaeen, Protozoen wie die Schleimpilze, Chromisten wie Braunalgen und Kieselalgen, und Viren. Die meisten davon lassen sich schwer fotografieren, deshalb sind sie nicht im Spiel.",
    unsettled: "Wie viele Reiche es gibt, ist nicht abschließend geklärt. Schulbücher zählen je nach Land fünf oder sechs, und viele Fachleute zählen Viren nicht zu den Lebewesen.",
    page: "Seite zu allem Leben auf iNaturalist",
  },

  group: {
    about: (name) => `Info: ${name}`,
    adapted: "Gekürzt aus",
    translated: "Übersetzt und gekürzt aus",
    article: "diesem Wikipedia-Artikel",
    noText: (rank) => `Zu ${["diesem Reich", "diesem Stamm", "dieser Klasse", "dieser Ordnung", "dieser Familie", "dieser Gattung"][rank]} gibt es noch keinen deutschen Text.`,
    instead: (rank, name) => `Die Gruppe gehört ${["zum Reich", "zum Stamm", "zur Klasse", "zur Ordnung", "zur Familie", "zur Gattung"][rank]} ${name}:`,
    failed: "Der Text konnte nicht geladen werden. Prüfe deine Verbindung.",
    reported: (species, genera) =>
      genera === 0
        ? `${number(species)} ${species === 1 ? "Art" : "Arten"} in Mitteleuropa gemeldet.`
        : `${number(species)} ${species === 1 ? "Art" : "Arten"} aus ${number(genera)} ${genera === 1 ? "Gattung" : "Gattungen"} in Mitteleuropa gemeldet.`,
    found: (count) => (count === 0 ? "Du hast noch keine Art daraus gefunden." : `Du hast ${number(count)} davon gefunden.`),
    branch: "Ihr Zweig",
    page: "Seite der Gruppe auf iNaturalist",
    what: [
      { title: "Was ist ein Reich?", text: "Reiche sind die größten Gruppen des Lebens im Spiel. Alle Tiere bilden eines, alle Pflanzen ein zweites und alle Pilze ein drittes." },
      { title: "Was ist ein Stamm?", text: "Ein Stamm fasst Klassen mit demselben Grundbauplan zusammen. Gliederfüßer, Weichtiere und Chordatiere sind Stämme der Tiere. Bei Pflanzen und Pilzen heißt diese Ebene auch Abteilung." },
      { title: "Was ist eine Klasse?", text: "Klassen sind die großen Gruppen innerhalb eines Stamms. Vögel, Säugetiere und Insekten sind je eine Klasse." },
      { title: "Was ist eine Ordnung?", text: "Eine Ordnung fasst verwandte Familien zusammen. Käfer, Eulen und Webspinnen sind je eine Ordnung. Wie groß eine Ordnung ist, ist sehr verschieden: Manche haben eine einzige Art, andere Hunderttausende." },
      { title: "Was ist eine Familie?", text: "Eine Familie fasst nah verwandte Gattungen zusammen. Mit etwas Übung erkennst du viele Familien auf den ersten Blick, zum Beispiel Marienkäfer oder Meisen. Wissenschaftliche Familiennamen enden bei Tieren auf -idae, bei Pflanzen und Pilzen auf -aceae." },
      { title: "Was ist eine Gattung?", text: "Eine Gattung fasst die Arten zusammen, die am engsten miteinander verwandt sind. Sie gibt ihnen den ersten Teil ihres wissenschaftlichen Namens: Die Kohlmeise heißt Parus major und gehört zur Gattung Parus." },
    ],
  },
};
