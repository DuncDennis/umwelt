import type { Texts } from "./en";

const number = (value: number, digits = 0) =>
  value.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });

/** Every German text of the app. The compiler checks that none is missing. */
export const de: Texts = {
  number,

  loading: "Das Land steigt aus dem Meer…",
  loadingAtlas: "Der Baum des Lebens lädt…",
  failed: "Die Artendaten konnten nicht geladen werden. Prüfe deine Verbindung und lade die Seite neu.",
  switchLanguage: "Switch to English",
  close: "Schließen",

  ranks: ["Reich", "Stamm", "Klasse", "Ordnung", "Familie", "Gattung", "Art"],
  tiers: { common: "häufig", uncommon: "gelegentlich", rare: "selten", epic: "episch", legendary: "legendär" },
  groups: {
    3: "Vögel", 40151: "Säugetiere", 26036: "Reptilien", 20978: "Amphibien", 47178: "Fische", 47158: "Insekten",
    47119: "Spinnentiere", 47115: "Weichtiere", 47126: "Pflanzen", 47170: "Pilze", 0: "Alles andere",
  },
  oneIn: {
    3: "Vogelbeobachtungen", 40151: "Säugetierbeobachtungen", 26036: "Reptilienbeobachtungen",
    20978: "Amphibienbeobachtungen", 47178: "Fischbeobachtungen", 47158: "Insektenbeobachtungen",
    47119: "Spinnentierbeobachtungen", 47115: "Weichtierbeobachtungen", 47126: "Pflanzenbeobachtungen",
    47170: "Pilzbeobachtungen", 0: "übrigen Beobachtungen",
  },
  odds: (oneIn, group) => `1 von ${oneIn} ${group}`,
  outOf: (part, whole) => `${number(part)} von ${number(whole)}`,
  speciesOutOf: (part, whole) => `${number(part)} von ${number(whole)} Arten`,
  photoFree: "Foto: keine Rechte vorbehalten (CC0)",
  photoReserved: (author) => `Foto © ${author}, alle Rechte vorbehalten`,
  photoCredit: (author, licence) => `Foto © ${author}, einige Rechte vorbehalten (${licence})`,
  openOnINaturalist: "Auf iNaturalist öffnen",

  game: {
    tabs: { world: "Welt", finds: "Funde" },
    main: "Hauptmenü",
    addFind: "Neuer Fund",
    tree: "Baum des Lebens",
    backOut: "Zurück nach außen",
    testOn: "Test: alle Regionen freischalten",
    testOff: "Test: zurück zu meiner Welt",
  },

  world: {
    branches: "Zweige",
    found: "gefunden",
    notFound: "noch nicht gefunden",
    more: (count) => `${number(count)} weitere`,
    legend: "Ein Sechseck ist eine Art. Eine gefundene Art schaltet alle Gruppen frei, zu denen sie gehört, und sonst nichts. Die anderen Gebiete bleiben gestreift und namenlos.",
    locked: "gesperrt",
    unlocked: "freigeschaltet",
    lockedRegion: "Gesperrtes Gebiet",
    unknownSpecies: "Unbekannte Art",
    oneSpecies: "eine Art schaltet es frei",
    lockedCount: (count) => `${number(count)} ${count === 1 ? "gesperrtes Gebiet" : "gesperrte Gebiete"}`,
    unknownCount: (count) => `${number(count)} unbekannte ${count === 1 ? "Art" : "Arten"}`,
    oneSpeciesEach: "Je eine Art genügt",
    tapAgain: "Zum Öffnen nochmal tippen",
  },

  levelBar: {
    label: "Ebene im Baum des Lebens",
    path: "Weg zu dieser Gruppe",
    back: (rank, name) => `Zurück zu ${rank}: ${name}`,
  },

  add: {
    yourWorld: "Deine Welt",
    howTo: "Deine Welt wächst aus deinen öffentlichen Beobachtungen auf iNaturalist. Alle aus Mitteleuropa zählen, auch alte, wenn ihre Art auf der Karte ist. Dein Benutzername genügt, und dieses Gerät merkt ihn sich.",
    username: "Dein Benutzername bei iNaturalist",
    open: "Öffnen",
    reading: "Liest ein",
    asking: "iNaturalist wird gefragt…",
    progress: (done, all) => `${number(done)} von ${number(all)} Beobachtungen eingelesen.`,
    offline: "Diese Vorschau erreicht iNaturalist nicht. In der App genügt dein Benutzername, um deine Welt zu öffnen.",
    failed: "iNaturalist hat nicht geantwortet. Prüfe deine Verbindung und versuch es noch einmal.",
    unknown: (login) => `Bei iNaturalist gibt es niemanden namens ${login}. Prüfe die Schreibweise.`,
    worldOf: (login) => `Die Welt von ${login}`,
    none: "In Mitteleuropa gibt es noch keine bestimmten Beobachtungen wilder Lebewesen.",
    result: (records, species) =>
      `${number(records)} ${records === 1 ? "Beobachtung" : "Beobachtungen"} in Mitteleuropa, ${number(species)} ${species === 1 ? "Art" : "Arten"} auf der Karte.`,
    next: "Fotografiere etwas Lebendiges mit der iNaturalist-App. Nach dem Hochladen erscheint es hier.",
    look: "Nach neuen Funden suchen",
    leave: "Anderen Benutzernamen verwenden",
    practice: "Üben",
    walkText: (count, place) =>
      `Probiere das Spiel vom Sofa aus. Ein Spaziergang zieht ${count} Arten. Je öfter eine Art ${place} gemeldet wird, desto eher triffst du sie.`,
    walk: "Übungsspaziergang machen",
    pretend: "Oder tu so, als hättest du das gefunden",
    pretendHint: "Name auf Deutsch, Englisch oder Latein",
  },

  reveal: {
    label: (name) => `Neuer Fund: ${name}`,
    new: "neu",
    next: (count) => `Nächster Fund, noch ${count}`,
    back: "Zurück zur Welt",
  },

  finds: {
    label: "Funde",
    nothing: "Noch nichts gefunden",
    count: (count) => `${number(count)} ${count === 1 ? "Art" : "Arten"} gefunden`,
    empty: "Hier erscheint jedes Lebewesen, das du bestimmst.",
    waiting: (count) => `${number(count)} ${count === 1 ? "Beobachtung wartet" : "Beobachtungen warten"} auf Bestätigung bei iNaturalist.`,
    more: "Mehr anzeigen",
    unlisted: (count) => `${number(count)} ${count === 1 ? "Beobachtung" : "Beobachtungen"} von Arten, die nicht auf der Karte sind`,
    unlistedWhy: (species) => `Auf der Karte sind die ${number(species)} Arten mit mindestens 35 bestätigten Beobachtungen in Mitteleuropa. Andere schalten nichts frei.`,
    groupsOnly: (count) => `${number(count)} ${count === 1 ? "Beobachtung" : "Beobachtungen"} ohne Art`,
    groupsOnlyWhy: "Auf iNaturalist ist bisher nur die Gruppe bestimmt. Erst mit einer Art wird etwas freigeschaltet.",
    onlyPractice: "Das sind Übungsfunde. Gib deinen Benutzernamen bei iNaturalist ein, um deine eigene Welt zu sehen.",
    startOver: "Übungsfunde entfernen",
    atlas: "Den ganzen Atlas ohne Sperren öffnen",
    about: "Die Seltenheit sagt, wie oft eine Art im Vergleich zu ihrer eigenen Gruppe auf iNaturalist gemeldet wird, nicht, wie viele es von ihr gibt. Beobachtungen und Fotos stammen aus dem offenen Datensatz von iNaturalist, Stand November 2026.",
    icons: "Die meisten Symbole beruhen auf",
    redrawn: "neu gezeichnet aus Sechsecken.",
    notAffiliated: "Umwelt gehört nicht zu iNaturalist.",
  },

  card: {
    pictures: "Fotos",
    previous: "Voriges Foto",
    next: "Nächstes Foto",
    defaultPhoto: "Artfoto auf iNaturalist",
    speciesPage: "Seite der Art auf iNaturalist",
    observations: (count) => (count === 1 ? "Deine Beobachtung" : `Deine ${number(count)} Beobachtungen`),
    on: date,
    noDate: "Datum verborgen",
    noPlace: "Ort verborgen",
    rough: (place) => `${place} (ungefährer Ort)`,
    unconfirmed: "noch nicht bestätigt",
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
    group: (rank) =>
      `${["Dieses Reich", "Dieser Stamm", "Diese Klasse", "Diese Ordnung", "Diese Familie", "Diese Gattung"][rank]} ist noch gesperrt. Eine einzige Art daraus genügt zum Freischalten.`,
    recorded: (count, place) =>
      `${number(count)} ${count === 1 ? "Art daraus wurde" : "Arten daraus wurden"} ${place} schon gemeldet.`,
  },

  group: {
    allLife: "Tiere, Pflanzen und Pilze sind die drei Reiche im Spiel. Jedes hat auf der Karte seine eigene Farbe.",
    more: "Mehr",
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

  atlas: {
    region: "Region",
    back: "Zurück",
    backTo: (name) => `Zurück zu ${name}`,
    species: (count) => `${number(count)} ${count === 1 ? "Art" : "Arten"}`,
    // All five words take the same ending.
    speciesOf: (count, tier) => `${number(count)} ${de.tiers[tier]}e ${count === 1 ? "Art" : "Arten"}`,
    nothing: (place) => `Aus diesem Zweig gibt es ${place} keine bestätigten Beobachtungen.`,
    more: (count) => `${number(count)} weitere`,
    list: "Liste",
    branches: "Zweige",
    allSpecies: "Alle Arten",
    order: "Reihenfolge",
    commonFirst: "Häufigste zuerst",
    rarestFirst: "Seltenste zuerst",
    showMore: (left) => `Mehr anzeigen (noch ${number(left)})`,
    oneRarity: "Nur eine Seltenheit zeigen",
    search: "Suche",
    searchHint: "Art oder Gruppe suchen",
    noHits: "Unter diesem Namen gibt es hier keine Beobachtungen.",
    records: (oneIn, group, records) =>
      `Etwa 1 von ${oneIn} ${group}, berechnet aus ${number(records)} ${records === 1 ? "Beobachtung" : "Beobachtungen"}.`,
    noRecords: (place) => `Noch keine bestätigten Beobachtungen ${place}.`,
    noRecordsShort: "keine Beobachtungen",
    across: "In ganz Mitteleuropa",
    placeInTree: "Platz im Baum",
    method: "Was häufig und selten hier bedeuten",
    methodTiers: "Die Stufe sagt, wie oft eine Art in der gewählten Region unter den Beobachtungen ihrer eigenen Gruppe vorkommt, zum Beispiel unter den Vögeln oder den Pflanzen. Häufige Arten machen etwa 80 % der Beobachtungen einer Gruppe aus, gelegentliche die nächsten 15 %, seltene 4 %, epische 0,9 % und legendäre die letzten 0,1 %.",
    methodMeaning: "Gemessen wird, wie oft eine Art gemeldet wird, nicht, wie viele es von ihr gibt. Auffällige Arten werden öfter gemeldet, kleine und nachtaktive seltener. Eine legendäre Art kann auch ein verirrter Zugvogel, ein entflohenes Haustier oder eine falsche Bestimmung sein.",
    basedOn: "Grundlage sind Beobachtungen mit Forschungsqualität und frei lizenziertem Foto aus dem",
    dataset: "offenen Datensatz von iNaturalist",
    asOf: "Stand November 2026. Umwelt gehört nicht zu iNaturalist.",
    icons: "Die meisten Symbole stammen von Lorc, Delapouite und anderen auf",
    under: "unter",
  },
};
