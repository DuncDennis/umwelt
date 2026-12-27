import type { Texts } from "./en";

const number = (value: number, digits = 0) =>
  value.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const dayOfYear = (day: string) =>
  new Date(`2028-${day}T12:00`).toLocaleDateString("de-DE", { day: "numeric", month: "long" });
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
    tabs: { world: "Welt", story: "Geschichte", finds: "Funde" },
    main: "Hauptmenü",
    addFind: "Neuer Fund",
    yourState: "Dein Bundesland",
    tree: "Baum des Lebens",
    backOut: "Zurück nach außen",
    testOn: "Test: alle Regionen freischalten",
    testOff: "Test: zurück zu meiner Welt",
    chapter: (count, title) => `Kapitel ${count}: ${title}`,
    you: "Du",
    level: (level) => `Level ${level}`,
    xpOf: (xp, next) => `${number(xp)} von ${number(next)} XP`,
    xp: (xp) => `${number(xp)} XP`,
  },

  world: {
    branches: "Zweige",
    found: "gefunden",
    notFound: "noch nicht gefunden",
    more: (count) => `${number(count)} weitere`,
    legend: "Ein Sechseck ist eine Art. Eine gefundene Art schaltet alle Gruppen frei, zu denen sie gehört, und sonst nichts. Die anderen Gebiete bleiben dunkel und namenlos.",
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
    back: (rank, name) => `Zurück zu ${rank}: ${name}`,
  },

  storyPage: {
    label: "Geschichte",
    done: "geschafft",
    goalDone: "Geschafft",
    stillDark: "Noch dunkel",
    end: "Hier endet der markierte Weg. Den Rest der Welt bringst du selbst zum Leuchten.",
    anyFind: "Jeder Fund zählt, ob geplant oder nicht. Eine Amsel auf dem Weg zu deiner ersten Birke wartet auf ihr Kapitel.",
    mostReported: (place) => `Am häufigsten gemeldet ${place}`,
    tapForPhoto: "Tippe eine Art an, um ihr Foto zu sehen.",
  },

  add: {
    yourWorld: "Deine Welt",
    howTo: "Deine Welt wächst aus deinen öffentlichen Beobachtungen auf iNaturalist. Alle zählen, auch alte. Dein Benutzername genügt, und dieses Gerät merkt ihn sich.",
    username: "Dein Benutzername bei iNaturalist",
    open: "Öffnen",
    reading: "Liest ein",
    asking: "iNaturalist wird gefragt…",
    progress: (done, all) => `${number(done)} von ${number(all)} Beobachtungen eingelesen.`,
    offline: "Diese Vorschau erreicht iNaturalist nicht. In der App genügt dein Benutzername, um deine Welt zu öffnen.",
    failed: "iNaturalist hat nicht geantwortet. Prüfe deine Verbindung und versuch es noch einmal.",
    unknown: (login) => `Bei iNaturalist gibt es niemanden namens ${login}. Prüfe die Schreibweise.`,
    worldOf: (login) => `Die Welt von ${login}`,
    none: "In Deutschland gibt es noch keine bestimmten Beobachtungen wilder Lebewesen.",
    result: (records, species) =>
      `${number(records)} ${records === 1 ? "Beobachtung" : "Beobachtungen"} in Deutschland, ${number(species)} ${species === 1 ? "Art" : "Arten"}.`,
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

  seasons: {
    label: "Diese Jahreszeit",
    all: "Alle Jahreszeiten",
    until: (day) => `Offen bis zum ${date(day)}.`,
    window: (from, to) => (to === "02-29" ? `${dayOfYear(from)} bis Ende Februar` : `${dayOfYear(from)} bis ${dayOfYear(to)}`),
    rule: "Es zählt der Tag der Beobachtung. Die Aufgabe kommt jedes Jahr wieder, und vergangene Jahre zählen auch.",
    won: (count) => `${number(count)}× geschafft`,
    wonIn: (years) => `Geschafft: ${years.join(", ")}.`,
    texts: {
      "winter-birds": { title: "Zehn Wintervögel", hint: "Kahle Bäume verstecken nichts. Fang an einem Futterhaus an oder an einem See, an dem Vögel aus dem Norden überwintern." },
      "early-bloomers": { title: "Fünf Frühblüher", hint: "Buschwindröschen, Veilchen, Primeln und Lungenkraut blühen, bevor sich das Laub der Bäume über ihnen schließt. Es zählen fünf verschiedene Gattungen." },
      "summer-butterflies": { title: "Sechs Tagfalter im Sommer", hint: "Schau an warmen, windstillen Tagen auf Blüten. Nachtfalter zählen hier nicht." },
      "autumn-mushrooms": { title: "Fünf Herbstpilze", hint: "Fünf verschiedene Gattungen, am besten ein paar Tage nach dem Regen. Fotografiere auch die Unterseite und lass den Pilz stehen." },
    },
  },

  reveal: {
    label: (name) => `Neuer Fund: ${name}`,
    new: "neu",
    unlisted: "Diese Art fehlt in unserer Liste für Deutschland und hat deshalb kein Sechseck. Ihre Gruppen schaltet sie trotzdem frei.",
    branches: (count) => `${count} ${count === 1 ? "neuer Zweig" : "neue Zweige"}`,
    rarity: "Seltenheit",
    again: "Wiedergesehen",
    goals: (count) => (count === 1 ? "Ziel der Geschichte" : "Ziele der Geschichte"),
    chapters: () => "Kapitel geschafft",
    season: "Aufgabe der Jahreszeit",
    waiting: "XP gibt es, sobald die iNaturalist-Community den Fund bestätigt.",
    goalReached: "Ziel erreicht:",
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
    unlisted: (count) => `${number(count)} ${count === 1 ? "Beobachtung" : "Beobachtungen"} von Arten ohne Sechseck`,
    unlistedWhy: "Diese Arten fehlen in unserer Liste für Deutschland. Sie schalten ihre Gruppen frei, fehlen aber in der Zahl der Arten.",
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
      `Typisch für ${place}: Die Art wird hier ${number(times, 1)}-mal so oft gemeldet wie im ganzen Land.`,
  },

  locked: {
    species: "Du hast diese Art noch nicht gefunden. Ein Fund schaltet sie und alle ihre Gruppen frei.",
    group: (rank) =>
      `${["Dieses Reich", "Dieser Stamm", "Diese Klasse", "Diese Ordnung", "Diese Familie", "Diese Gattung"][rank]} ist noch gesperrt. Eine einzige Art daraus genügt zum Freischalten.`,
    recorded: (count, place) =>
      `${number(count)} ${count === 1 ? "Art daraus wurde" : "Arten daraus wurden"} ${place} schon gemeldet.`,
    nobody: (place) => `Bisher gibt es ${place} keine bestätigte Beobachtung daraus.`,
  },

  group: {
    allLife: "Tiere, Pflanzen und Pilze sind die drei Reiche im Spiel. Jeder Kontinent ist eines davon.",
    more: "Mehr",
    adapted: "Gekürzt aus",
    translated: "Übersetzt und gekürzt aus",
    article: "diesem Wikipedia-Artikel",
    noText: (rank) => `Zu ${["diesem Reich", "diesem Stamm", "dieser Klasse", "dieser Ordnung", "dieser Familie", "dieser Gattung"][rank]} gibt es noch keinen deutschen Text.`,
    instead: (rank, name) => `Die Gruppe gehört ${["zum Reich", "zum Stamm", "zur Klasse", "zur Ordnung", "zur Familie", "zur Gattung"][rank]} ${name}:`,
    failed: "Der Text konnte nicht geladen werden. Prüfe deine Verbindung.",
    reported: (species, genera) =>
      genera === 0
        ? `${number(species)} ${species === 1 ? "Art" : "Arten"} in Deutschland gemeldet.`
        : `${number(species)} ${species === 1 ? "Art" : "Arten"} aus ${number(genera)} ${genera === 1 ? "Gattung" : "Gattungen"} in Deutschland gemeldet.`,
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
    across: "In ganz Deutschland",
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

  chapters: {
    "trees": {
      title: "Die still stehen",
      intro: "Du bist ein Krümel in einer Wiese. Alles ist dunkel. Fang mit den größten Lebewesen um dich herum an, denn sie laufen nicht weg.",
    },
    "ground": {
      title: "Zu deinen Füßen",
      intro: "Stämme erkennst du jetzt. Schau nach unten. Die meisten Pflanzen sind kleiner als dein Schuh.",
    },
    "third-kingdom": {
      title: "Weder Pflanze noch Tier",
      intro: "Nicht alles, was still steht, ist eine Pflanze. Pilze sind mit dir näher verwandt als mit jedem Baum.",
    },
    "movers": {
      title: "Etwas bewegt sich",
      intro: "Bisher hat alles auf dich gewartet. Das nächste Reich schaut zurück.",
    },
    "birds": {
      title: "Federn",
      intro: "Jetzt hast du Ohren. Vögel findest du am leichtesten, wenn du stehen bleibst.",
    },
    "insects": {
      title: "Sechs Beine",
      intro: "Vier von fünf Tierarten, die in Deutschland gemeldet wurden, sind Insekten. Hier hat der Baum mehr Zweige, als du zählen kannst.",
    },
    "home": {
      title: "Nur hier",
      intro: "Was häufig und was selten ist, hängt davon ab, wo du stehst. Finde heraus, was dein Bundesland vom Rest des Landes unterscheidet.",
    },
    "far-branches": {
      title: "Ferne Zweige",
      intro: "Du kennst jetzt viele Zweige, aber die meisten wachsen dicht beieinander. Wende dich den Zweigen zu, die niemand beachtet.",
    },
    "whole-eye": {
      title: "Die ganze Welt",
      intro: "Bis hierher ist der Weg markiert. Von nun an siehst du weiter, als die meisten Menschen je schauen.",
    },
  },

  goals: {
    "birch": { title: "Hänge-Birke", hint: "Weiße Rinde mit schwarzen, rautenförmigen Rissen nahe am Boden. Dünne Zweige hängen herab. Auch im Winter leicht zu erkennen." },
    "beech": { title: "Rotbuche", hint: "Glatte, silbergraue Rinde, selbst bei alten Bäumen, und lange, spitze Knospen. Junge Buchen behalten ihr trockenes braunes Laub den ganzen Winter." },
    "conifer": { title: "Ein Nadelbaum", hint: "Nadeln oder Schuppen statt flacher Blätter. Lärchen werfen ihre im Winter ab." },
    "five-trees": { title: "Fünf Baumgattungen", hint: "Zum Beispiel Eiche, Ahorn oder Weide. Geh in einen Wald oder an seinen Rand: Gepflanzte Bäume an Straßen und in Parks gelten bei iNaturalist nicht als wild und zählen deshalb nicht." },
    "daisy": { title: "Gänseblümchen", hint: "Eine flache Rosette aus löffelförmigen Blättern im kurzen Gras. Es kann in fast jedem Monat blühen." },
    "nettle": { title: "Große Brennnessel", hint: "Gezähnte Blätter, die sich paarweise gegenüberstehen, und feine Brennhaare. Sie mag nährstoffreichen Boden an Wegen und Höfen." },
    "moss": { title: "Ein Moos", hint: "Weiche grüne Polster auf Mauern, Rinde und Steinen. Moose bleiben im Winter grün." },
    "herbs": { title: "Fünf Pflanzenfamilien", hint: "Bäume zählen hier nicht. Süßgräser, Korbblütler, Brennnesselgewächse und Rosengewächse sind vier verschiedene Familien." },
    "orange-lichen": { title: "Gewöhnliche Gelbflechte", hint: "Gelborange Flecken auf Rinde, Dächern und Mauern, im Schatten eher grünlich. Eine Flechte ist ein Pilz, der mit Algen zusammenlebt." },
    "mushroom": { title: "Ein Hutpilz oder Baumpilz", hint: "Baumpilze wachsen an totem Holz und sind das ganze Jahr über zu finden." },
    "fungi": { title: "Drei Pilzfamilien", hint: "Flechten zählen zu den Pilzen. Ein einziger alter Baum kann drei Familien tragen." },
    "blackbird": { title: "Amsel", hint: "Männchen sind schwarz mit orangegelbem Schnabel, Weibchen braun. Unter Hecken wenden sie das Laub." },
    "snail": { title: "Eine Schnecke", hint: "Such nach dem Regen oder unter Holz, mit oder ohne Haus. Im Winter ist auch ein leeres Schneckenhaus ein gültiger Fund." },
    "spider": { title: "Eine Spinne", hint: "Acht Beine, zwei Körperabschnitte. An Fensterrahmen und in Kellern findest du sie das ganze Jahr." },
    "insect": { title: "Ein Insekt", hint: "Sechs Beine, drei Körperabschnitte. Schau an milden Wintertagen an beleuchteten Wänden und Baumstämmen nach." },
    "great-tit": { title: "Kohlmeise", hint: "Schwarzer Kopf, weiße Wangen und ein schwarzer Streifen auf dem gelben Bauch." },
    "mallard": { title: "Stockente", hint: "Beide Geschlechter haben ein blaues Feld im Flügel. Männchen tragen fast das ganze Jahr einen grünen Kopf." },
    "bird-species": { title: "Acht Vogelarten", hint: "An einem See im Winter schaffst du acht in einer Stunde." },
    "bird-orders": { title: "Vier Vogelordnungen", hint: "Singvögel gehören alle zu einer Ordnung. Enten, Tauben, Möwen und Spechte gehören jeweils zu einer anderen." },
    "ladybird": { title: "Siebenpunkt-Marienkäfer", hint: "Drei schwarze Punkte auf jedem roten Flügel und einer, der auf beiden liegt." },
    "bumblebee": { title: "Eine Hummel", hint: "Rund und pelzig. Die Königinnen fliegen schon an den ersten warmen Tagen des Jahres." },
    "butterfly": { title: "Ein Schmetterling", hint: "Nachtfalter zählen auch und sind weit in der Überzahl. Eine beleuchtete Wand in einer milden Nacht lockt sie an." },
    "insect-orders": { title: "Fünf Insektenordnungen", hint: "Käfer, Fliegen, Bienen, Wanzen, Schmetterlinge, Libellen und Heuschrecken gehören zu sieben verschiedenen." },
    "typical": { title: "Eine Art, die für ihr Bundesland typisch ist", hint: "Sie wird in dem Bundesland, in dem du sie findest, mindestens doppelt so oft gemeldet wie in ganz Deutschland." },
    "uncommon": { title: "Fünf Arten, die nicht häufig sind", hint: "In dem Bundesland, in dem du sie findest, höchstens gelegentlich gemeldet. Schau dir kleine und unscheinbare Dinge genau an, an denen andere vorbeigehen." },
    "fifty": { title: "Fünfzig Arten insgesamt", hint: "Alles Lebendige zählt." },
    "mammal": { title: "Ein Säugetier", hint: "Spuren, Kot und Maulwurfshügel gelten auch als Fund." },
    "frog-or-lizard": { title: "Ein Amphib oder Reptil", hint: "Teiche im Vorfrühling, sonnige Mauern im Sommer. Schau hin, aber heb sie nicht auf." },
    "many-legs": { title: "Mehr als acht Beine", hint: "Asseln, Hundertfüßer und Tausendfüßer leben unter fast jedem Baumstamm. Leg den Stamm wieder zurück." },
    "fern": { title: "Ein Farn oder Schachtelhalm", hint: "Schattige Mauern und feuchte Wälder. Einige Farne bleiben im Winter grün." },
    "hundred": { title: "Hundert Arten", hint: "Jede Art zählt einmal, egal wie oft du sie triffst." },
    "orders": { title: "Dreißig Ordnungen", hint: "Breite zählt mehr als Menge. Such nach etwas, das mit keinem deiner bisherigen Funde verwandt ist." },
    "animal-phyla": { title: "Vier Tierstämme", hint: "Gliederfüßer, Chordatiere und Weichtiere sind drei davon. Ein Regenwurm ist der vierte." },
  },
};
