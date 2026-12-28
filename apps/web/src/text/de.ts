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
  failed: "Die Artendaten konnten nicht geladen werden. Prüfe deine Verbindung und lade die Seite neu.",
  switchLanguage: "Switch to English",
  close: "Schließen",

  ranks: ["Reich", "Stamm", "Klasse", "Ordnung", "Familie", "Gattung", "Art"],
  tiers: { common: "häufig", uncommon: "gelegentlich", rare: "selten", epic: "episch", legendary: "legendär" },
  oneIn: {
    3: "Vogelbeobachtungen", 40151: "Säugetierbeobachtungen", 26036: "Reptilienbeobachtungen",
    20978: "Amphibienbeobachtungen", 47178: "Fischbeobachtungen", 47158: "Insektenbeobachtungen",
    47119: "Spinnentierbeobachtungen", 47115: "Weichtierbeobachtungen", 47126: "Pflanzenbeobachtungen",
    47170: "Pilzbeobachtungen", 0: "übrigen Beobachtungen",
  },
  odds: (oneIn, group) => `1 von ${oneIn} ${group}`,
  outOf: (part, whole) => `${number(part)} von ${number(whole)}`,
  speciesOutOf: (part, whole) => `${number(part)} von ${number(whole)} Arten`,
  noPhoto: "Kein Foto",
  photoFree: "Foto: keine Rechte vorbehalten (CC0)",
  photoReserved: (author) => `Foto © ${author}, alle Rechte vorbehalten`,
  photoCredit: (author, licence) => `Foto © ${author}, einige Rechte vorbehalten (${licence})`,

  game: {
    tabs: { world: "Welt", levels: "Level", finds: "Funde" },
    main: "Hauptmenü",
    tree: "Baum des Lebens",
    backOut: "Zurück nach außen",
    next: (level, title) => `Zu Level ${level}: ${title}`,
    you: "Du",
    level: (level) => `Level ${level}`,
    goalsOf: (done, needed) => `${number(done)} von ${number(needed)} Zielen`,
    allLevels: "Alle Level geschafft",
    xp: (xp) => `${number(xp)} XP`,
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

  rankBar: {
    label: "Ebene im Baum des Lebens",
    path: "Weg zu dieser Gruppe",
    back: (rank, name) => `Zurück zu ${rank}: ${name}`,
  },

  levelsPage: {
    label: "Level",
    done: "geschafft",
    goalDone: "Geschafft",
    stillDark: "Noch dunkel",
    end: "Hier endet der markierte Weg. Den Rest der Welt bringst du selbst zum Leuchten.",
    enough: (needed, all, title) => `${number(needed)} dieser ${number(all)} Ziele genügen. Dein nächster Titel: ${title}.`,
    anyFind: "Jeder Fund zählt, ob geplant oder nicht. Eine Amsel auf dem Weg zu deiner ersten Buche wartet auf ihr Level.",
    mostReported: (place) => `Am häufigsten gemeldet ${place}`,
    tapForPhoto: "Tippe eine Art an, um ihr Foto zu sehen.",
  },

  accounts: {
    title: "Konten",
    button: (login) => (login ? `Konten, ${login} ist geöffnet` : "Konten"),
    howTo: "Deine Welt wächst aus deinen öffentlichen Beobachtungen auf iNaturalist. Alle aus Mitteleuropa zählen, auch alte, sobald die Art von der Community bestätigt ist und wenn sie auf der Karte ist. Dein Benutzername genügt.",
    username: "Dein Benutzername bei iNaturalist",
    add: "Benutzernamen von iNaturalist hinzufügen",
    open: "Öffnen",
    asking: "iNaturalist wird gefragt…",
    progress: (login, done, all) => `${login}: ${number(done)} von ${number(all)} Beobachtungen eingelesen.`,
    offline: "Diese Vorschau erreicht iNaturalist nicht. In der App genügt dein Benutzername, um deine Welt zu öffnen.",
    failed: "iNaturalist hat nicht geantwortet. Prüfe deine Verbindung und versuch es noch einmal.",
    unknown: (login) => `Bei iNaturalist gibt es niemanden namens ${login}. Prüfe die Schreibweise.`,
    notRead: "noch nicht eingelesen",
    look: "Nach neuen Funden suchen",
    profile: (login) => `${login} auf iNaturalist öffnen`,
    removeOne: (login) => `${login} entfernen`,
    reallyRemove: (login) => `${login} von diesem Gerät entfernen? Die Funde bleiben auf iNaturalist.`,
    remove: "Entfernen",
    keep: "Behalten",
    practice: "Übungswelt",
    pretendFinds: "mit erfundenen Funden",
  },

  practice: {
    title: "Üben",
    walkText: (count, place) =>
      `Probiere das Spiel vom Sofa aus. Ein Spaziergang zieht ${count} Arten. Je öfter eine Art ${place} gemeldet wird, desto eher triffst du sie.`,
    walk: "Übungsspaziergang machen",
    startOver: "Übungsfunde entfernen",
    pretend: "Oder tu so, als hättest du das gefunden",
    hint: "Name auf Deutsch, Englisch oder Latein",
  },

  info: {
    title: "Über Umwelt",
    placeholder: "Dieser Text ist ein Platzhalter. Hier steht später, was Umwelt ist und wie man es spielt.",
    sources: "Quellen",
    data: "Beobachtungen und Fotos stammen aus dem offenen Datensatz von iNaturalist, Stand November 2026. Die Seltenheit sagt, wie oft eine Art dort im Vergleich zu ihrer eigenen Gruppe gemeldet wird, nicht, wie viele es von ihr gibt.",
    icons: "Die meisten Symbole beruhen auf",
    redrawn: "neu gezeichnet aus Sechsecken.",
    notAffiliated: "Umwelt gehört nicht zu iNaturalist.",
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
    branches: (count) => `${count} ${count === 1 ? "neuer Zweig" : "neue Zweige"}`,
    rarity: "Seltenheit",
    again: "Wiedergesehen",
    goals: (count) => (count === 1 ? "Ziel" : "Ziele"),
    levels: () => "Level geschafft",
    season: "Aufgabe der Jahreszeit",
    goalReached: "Ziel erreicht:",
    next: (count) => `Nächster Fund, noch ${count}`,
    back: "Zurück zur Welt",
  },

  finds: {
    label: "Funde",
    nothing: "Noch nichts gefunden",
    count: (count) => `${number(count)} ${count === 1 ? "Art" : "Arten"} gefunden`,
    empty: "Hier erscheint jede Art, die du findest, sobald sie bei iNaturalist bestätigt ist. Mit dem Kontoknopf oben fügst du deinen Benutzernamen hinzu.",
    more: (left) => `Mehr anzeigen (noch ${number(left)})`,
    onlyPractice: "Das sind Übungsfunde. Füge deinen Benutzernamen bei iNaturalist hinzu, um deine eigene Welt zu sehen.",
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

  levels: {
    "trees": {
      title: "Die still stehen",
      intro: "Du bist ein Krümel in einer Wiese. Alles ist dunkel. Fang mit den größten Lebewesen um dich herum an, denn sie laufen nicht weg.",
      when: "",
      learned: "Bäume sind kein eigener Zweig im Baum des Lebens. Eine Eiche ist mit der Erdbeere näher verwandt als mit der Fichte. Groß zu werden ist eine Lebensweise, und Pflanzen sind viele Male darauf gekommen.",
    },
    "ground": {
      title: "Zu deinen Füßen",
      intro: "Schau nach unten. Die meisten Pflanzen sind kleiner als dein Schuh, und viele ihrer Familien kannst du unterscheiden, bevor du einen einzigen Namen weißt.",
      when: "",
      learned: "Eine Familie teilt einen Bauplan. Ein Gänseblümchen ist nicht eine Blüte, sondern ein Korb voller winziger Blüten. Die meisten Lippenblütler haben einen vierkantigen Stängel und Blüten mit einer Lippe. Moose und Farne kommen ohne Blüten aus und verbreiten sich mit Sporen.",
    },
    "birds": {
      title: "Federn",
      intro: "Jetzt hast du Ohren. Vögel findest du am leichtesten, wenn du stehen bleibst. Bei iNaturalist gilt eine Aufnahme des Gesangs so viel wie ein Foto.",
      when: "",
      learned: "Eine Ordnung ist ein alter Zweig. Mehr als die Hälfte aller Vogelarten der Welt sitzt auf einem einzigen, den Sperlingsvögeln. Enten, Spechte und Greifvögel sitzen auf anderen. Und alle Vögel zusammen sind ein Zweig der Dinosaurier.",
    },
    "fungi": {
      title: "Weder Pflanze noch Tier",
      intro: "Nicht alles, was still steht, ist eine Pflanze. Pilze können nicht von Licht leben. Sie ernähren sich wie du von anderen und sind mit dir näher verwandt als mit jedem Baum.",
      when: "",
      learned: "Was du als Pilz siehst, ist nur der Fruchtkörper. Der eigentliche Pilz ist ein Geflecht aus feinen Fäden im Boden oder im Holz. Eine Flechte ist eine Partnerschaft: Der Pilz bietet Schutz, und die Algen oder Cyanobakterien in ihm machen aus Licht Zucker.",
    },
    "under-wood": {
      title: "Unter dem Holz",
      intro: "Heb ein Stück Holz oder einen Stein an, schau und leg es wieder so hin, wie es lag. Viele der Tiere darunter haben keine Wirbelsäule und sind trotzdem keine Insekten.",
      when: "",
      learned: "Zähl die Beine. Insekten haben sechs, Spinnen acht, Asseln vierzehn, Hundertfüßer und Tausendfüßer noch viel mehr. Schnecken gleiten auf einem einzigen Fuß. Asseln sind Krebstiere, verwandt mit den Krabben, und brauchen deshalb feuchte Luft zum Atmen.",
    },
    "insects": {
      title: "Sechs Beine",
      intro: "Vier von fünf Tierarten auf deiner Karte sind Insekten. Hier hat der Baum mehr Zweige, als du zählen kannst.",
      when: "Am besten von April bis Oktober. Such im Winter an Baumstämmen und beleuchteten Wänden, oder mach im Frühling weiter.",
      learned: "Käfer, Schmetterlinge, Bienen und Fliegen leben zwei Leben: Die Larve frisst und wächst, und in der Puppe wird sie zu etwas anderem umgebaut. Heuschrecken und Wanzen haben keine Puppe. Ihre Jungen ähneln den Erwachsenen nach jeder Häutung ein bisschen mehr.",
    },
    "water": {
      title: "Am Ufer",
      intro: "Bisher bist du den Zweigen gefolgt. Bleib diesmal an einem Ort und schau, wer sich dort trifft. Jeder Teich, See oder ruhige Fluss ist recht.",
      when: "Wasservögel sind das ganze Jahr da. Frösche kommen ab März an die Teiche, und Libellen fliegen von Mai bis September.",
      learned: "Nachbarn müssen nicht verwandt sein. Eine Ente, eine Libelle und ein Schilfhalm stehen im Baum des Lebens weit auseinander, aber alle hängen am selben Wasser. Frösche und Libellen wechseln sogar die Welt: Sie wachsen im Wasser auf und verlassen es als Erwachsene.",
    },
    "webs": {
      title: "Wer von wem lebt",
      intro: "Keine Art lebt allein. Such nach denen, die einander ernähren, bestehlen, jagen oder täuschen.",
      when: "Am besten von April bis September, auf Blüten und an den Unterseiten von Blättern.",
      learned: "Du kennst jetzt vier Arten, mit anderen zu leben. Bienen tragen Pollen und werden mit Nahrung bezahlt, davon haben beide etwas. Gallen und Rostpilze nehmen nur. Viele Marienkäfer jagen Blattläuse. Und Schwebfliegen können nicht stechen, aber viele tragen die Streifen derer, die es können.",
    },
    "home": {
      title: "Alteingesessene und Neue",
      intro: "Was häufig und was selten ist, hängt davon ab, wo du stehst. Und wer hier lebt, ändert sich. Manche Arten sind seit der Eiszeit da. Andere kamen mit Schiffen, Gärten und Pelztierfarmen.",
      when: "",
      learned: "Seit 1492 bringen Menschen Arten von Kontinent zu Kontinent wie nie zuvor. Wer davon heimisch wurde, zählt zu den Neobiota. Die meisten machen wenig Ärger, aber einige verdrängen andere. Und eine Art, die in einer Region jeder kennt, kann in der nächsten eine Seltenheit sein.",
    },
    "whole-world": {
      title: "Die ganze Welt",
      intro: "Bis hierher ist der Weg markiert. Jetzt zählt Breite so viel wie Menge. Such also nach etwas, das mit keinem deiner bisherigen Funde verwandt ist.",
      when: "",
      learned: "Du hast mehr Zweige gesehen, als die meisten Menschen je sehen. Rund zwei Millionen Arten haben einen wissenschaftlichen Namen, und die meisten anderen warten noch auf ihren. Den Rest der Karte bringst du selbst zum Leuchten.",
    },
  },

  goals: {
    "broadleaf": { title: "Ein Laubbaum", hint: "Die Buche hat glatte graue Rinde, die Birke weiße, und unter der Eiche liegen Eicheln. Geh in einen Wald oder an seinen Rand: Gepflanzte Bäume an Straßen und in Parks gelten bei iNaturalist nicht als wild und zählen deshalb nicht." },
    "conifer": { title: "Ein Nadelbaum", hint: "Fichtennadeln sind spitz und sitzen auf kleinen Höckern. Kiefernnadeln wachsen in Büscheln, Tannennadeln sind flach und stumpf. Lärchen werfen ihre im Winter ab." },
    "shrubs": { title: "Ein Strauch oder eine Kletterpflanze", hint: "Efeu bleibt den ganzen Winter grün, die Hasel hängt früh im Jahr ihre Kätzchen heraus, und die Rinde des Holunders ist voller kleiner Warzen." },
    "woody-kinds": { title: "Drei Gattungen mit Holz", hint: "Drei verschiedene Gattungen, ob Baum oder Strauch. Eiche und Buche sind zwei Gattungen, zwei Eichenarten sind nur eine." },
    "composites": { title: "Zwei Korbblütler", hint: "Gänseblümchen, Löwenzahn, Schafgarbe und Disteln gehören alle dazu. Achte auf Köpfe aus vielen winzigen Blüten." },
    "mints": { title: "Ein Lippenblütler", hint: "Fühl am Stängel: Er ist meistens vierkantig. Taubnesseln und Gundermann wachsen an fast jedem Weg, und die Purpurrote Taubnessel blüht oft schon in milden Wintern." },
    "spore-plants": { title: "Ein Moos oder ein Farn", hint: "Beide haben keine Blüten. Schau an schattige Mauern, an Rinde und auf den Waldboden. Die meisten Moose bleiben im Winter grün." },
    "plant-families": { title: "Vier Familien von Blütenpflanzen", hint: "Bäume zählen hier nicht. Gräser, Hahnenfuß, Klee und Brennnesseln gehören zu vier verschiedenen Familien." },
    "songbirds": { title: "Singvögel aus zwei Familien", hint: "Meisen, Drosseln, Finken und Krähen sind vier Familien. Eine Amsel und ein Rotkehlchen genügen." },
    "swimmers": { title: "Ein Vogel am Wasser", hint: "Eine Stockente auf dem nächsten Teich zählt, genauso wie Schwäne, Blässhühner, Möwen und Reiher." },
    "bird-orders": { title: "Drei Vogelordnungen", hint: "Singvögel gehören alle zu einer Ordnung. Enten, Tauben, Spechte und Greifvögel gehören jeweils zu einer anderen." },
    "bird-species": { title: "Fünf Vogelarten", hint: "An einem See im Winter schaffst du fünf in zehn Minuten." },
    "lichens": { title: "Eine Flechte", hint: "Gelborange Flecken auf Rinde und Dächern sind oft die Gewöhnliche Gelbflechte. Flechten findest du das ganze Jahr." },
    "brackets": { title: "Ein Baumpilz", hint: "Zähe Konsolen an totem Holz, die den Winter überdauern. Die Schmetterlings-Tramete hat farbige Ringe." },
    "mushrooms": { title: "Ein Pilz mit Hut", hint: "Am besten ein paar Tage nach dem Regen im Herbst. Fotografiere auch die Unterseite und lass ihn stehen. Iss nie einen Pilz, weil eine App ihn erkannt hat." },
    "fungus-families": { title: "Drei Pilzfamilien", hint: "Flechten zählen zu den Pilzen. Ein einziger alter Baum kann drei Familien tragen." },
    "spiders": { title: "Zwei Spinnenarten", hint: "Acht Beine, zwei Körperabschnitte. An Fensterrahmen und in Kellern findest du sie das ganze Jahr, in Hecken am besten im Spätsommer." },
    "snails": { title: "Eine Schnecke", hint: "Such nach dem Regen oder unter Holz, mit oder ohne Haus. Im Winter zählt auch ein leeres Schneckenhaus." },
    "many-legs": { title: "Mehr als acht Beine", hint: "Asseln, Hundertfüßer und Tausendfüßer leben unter fast jedem Baumstamm. Fotografiere sie von oben, und zwar schnell." },
    "spineless": { title: "Drei Klassen ohne Wirbelsäule", hint: "Insekten zählen hier nicht. Spinnentiere, Schnecken, Asseln, Tausendfüßer und Regenwürmer gehören zu fünf verschiedenen Klassen." },
    "beetles": { title: "Vier Käferfamilien", hint: "Marienkäfer, Laufkäfer, Rüsselkäfer und Bockkäfer sind vier Familien. Die harten Deckflügel treffen sich in einer geraden Linie auf dem Rücken." },
    "moths": { title: "Zwölf Schmetterlinge", hint: "Es zählen die Arten. Nachtfalter sind weit in der Überzahl, und eine beleuchtete Wand in einer milden Nacht lockt sie an." },
    "wasps": { title: "Sechs Bienen, Wespen oder Ameisen", hint: "Sie bilden zusammen eine Ordnung, und die meisten haben eine schmale Taille. Am besten findest du sie auf Blüten in der Sonne, mit einem Schritt Abstand." },
    "insect-orders": { title: "Sieben Insektenordnungen", hint: "Käfer, Fliegen, Schmetterlinge, Bienen, Wanzen, Libellen, Heuschrecken, Florfliegen und Ohrwürmer gehören zu neun verschiedenen." },
    "dragonflies": { title: "Zwei Libellenarten", hint: "Auch die zarten Kleinlibellen zählen. Sie klappen in Ruhe die Flügel zusammen, die meisten Großlibellen breiten sie aus." },
    "amphibians": { title: "Ein Amphib", hint: "Fotografiere es vom Ufer aus und lass es, wo es ist. Auch Laich in einem Teich im März zählt." },
    "waterside": { title: "Drei Pflanzen vom Ufer", hint: "Drei Gattungen, zum Beispiel Schilf, Rohrkolben, Erle, Schwertlilie oder Blutweiderich. Viele erkennst du noch, wenn sie im Winter trocken stehen." },
    "water-birds": { title: "Fünf Arten von Wasservögeln", hint: "Enten, Taucher, Blässhühner, Möwen, Reiher und Kormorane. Seen, die nicht zufrieren, sind im Winter voll davon." },
    "bees": { title: "Drei Bienenarten", hint: "Auch Hummeln sind Bienen. Die Königinnen fliegen ab März, und Weiden und Taubnesseln sind ihre erste Mahlzeit." },
    "hoverflies": { title: "Drei Schwebfliegen", hint: "Sie sehen aus wie kleine Wespen, stehen aber in der Luft still. Eine Fliege hat zwei Flügel, eine Wespe vier, und die Fühler der Schwebfliegen sind viel kürzer." },
    "plant-parasites": { title: "Zwei Gallen, Rost- oder Mehltaupilze", hint: "Runde Kugeln auf Eichenblättern, ein moosiger Schopf an einer Wildrose oder orangefarbener Staub unter einem Blatt. Fotografiere auch die Pflanze, denn sie ist die halbe Antwort." },
    "ladybirds": { title: "Zwei Marienkäferarten", hint: "Zähl die Punkte und schau dir den Schild hinter dem Kopf an. Blätter voller Blattläuse sind ihr Jagdrevier." },
    "newcomers": { title: "Sieben Neue", hint: "Arten, die nach 1492 mit den Menschen hierher kamen, zum Beispiel Nilgans, Asiatischer Marienkäfer, Drüsiges Springkraut und Robinie." },
    "typical": { title: "25 Arten, die für ihre Region typisch sind", hint: "Jede wird in der Region, in der du sie findest, mindestens doppelt so oft gemeldet wie in ganz Mitteleuropa." },
    "uncommon": { title: "50 Arten, die nicht häufig sind", hint: "In der Region, in der du sie findest, höchstens gelegentlich gemeldet. Du musst dafür nicht weit gehen: Schau dir kleine und unscheinbare Dinge genau an, an denen andere vorbeigehen." },
    "mammals": { title: "Vier Säugetierarten", hint: "Spuren, Kot und Maulwurfshügel gelten auch als Fund. Eichhörnchen, Hasen und Rehe siehst du am leichtesten früh am Morgen. Halte Abstand zu Bauen und Jungtieren." },
    "species": { title: "300 Arten", hint: "Jede Art zählt einmal, egal wie oft du sie triffst." },
    "families": { title: "140 Familien", hint: "Such überall nach einer neuen Familie. Ein einziger Garten kann hundert beherbergen." },
    "orders": { title: "65 Ordnungen", hint: "Versuch es mit Gruppen, die kaum jemand anschaut, zum Beispiel Moose, Flechten, Springschwänze und Muscheln." },
    "classes": { title: "16 Klassen", hint: "Vögel, Säugetiere und Insekten sind drei. Lebermoose, Farne, Nadelhölzer, Muscheln, Regenwürmer und Fische bringen weitere." },
  },
};
