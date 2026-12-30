"""Finds out which habitats a Wikipedia article gives for a species. Used by tags.py."""

import re

WORDS = {
    "de": {
        "forest": r"\w*w[aä]ld(?:er|ern|es|e|rand|r[aä]nder\w*|lichtung\w*|weg\w*|saum|säum\w*)?\b|\bgehölz\w*|\w*gebüsch\w*|\bforst\w*|totholz\w*|\bunterholz",
        "meadow": r"\w*wiesen?\b|\w*rasen\b|\bweideland\w*|\bviehweiden?|grünland\w*|grasland\w*|\w*steppen?\b|\w*heiden?\b|\boffenland\w*|\btriften\b|grasig\w*",
        "freshwater": r"\w*gewässer\w*|\bteich\w*|\bweiher\w*|\btümpel\w*|\bseen\b|\bfl(?:u|ü)ss\w*|\bb[aä]ch\w*|\bufer\w*|\w*ufer\b|\bquell\w*|\bgräben\b|\bsüßwasser\w*|\bstr[oö]me[ns]?\b",
        "wetland": r"\w*moore?n?\b|\w*moorig\w*|\bs[uü]mpf\w*|\bfeuchtgebiet\w*|\w*röhricht\w*|\bschilf\w*|\bried\w*|\bfeuchtheide\w*|\bbruchw\w*",
        "coast": r"\bküste\w*|\bstr[aä]nd\w*|\bdünen?\b|\bsalzwiesen?\b|\bwatt\w*|\bmeeres\w*|\bmeer\b",
        "mountains": r"\bhochgebirg\w*|\b(?:sub)?alpine?[nrs]?\b|\balmen\b|\bbaumgrenze\b|\bhochlagen\b|\bgebirgslagen\b|\bmatten\b",
        "rock": r"\bfels\w*|\w*geröll\w*|\bschutt(?!pl)\w*|\w*mauern?\b|\bsteinbr\w*|\bblockhald\w*",
        "town": r"\w*g[aä]rten\b|\bgarten\b|\bparks?\b|\bparkanlagen\b|\bsiedlung\w*|\b[aä]cker\w*|\bfelder[n]?\b|\bruderal\w*|\bweg(?:r|es)\w*|\bhecken?\b|\bkultur(?:land|folger|flächen)\w*|\bst[aä]dt\w*|\bgebäude\w*|\bhäuser[n]?\b|\bschuttpl\w*|\bstraßenr\w*|\bbrach\w*|\bwohnung\w*|\bst[aä]lle\w*",
    },
    "en": {
        "forest": r"\b(?:\w*forests?|wood(?:s|lands?|land)|\w*wood edges?|deciduous|coniferous|scrub|dead wood|groves?)\b",
        "meadow": r"\b(?:meadows?|\w*grasslands?|pastures?|steppes?|heaths?|heathlands?|grassy|downland|lawns?|open country)\b",
        "freshwater": r"\b(?:rivers?|streams?|lakes?|ponds?|fresh ?water|ditches|creeks?|river ?banks?|springs|canals?)\b",
        "wetland": r"\b(?:bogs?|fens?|marsh(?:es|y)?|swamps?|wetlands?|mires?|reed ?beds?|peat\w*|moorlands?)\b",
        "coast": r"\b(?:coasts?|coastal|beach(?:es)?|dunes?|salt ?marsh(?:es)?|intertidal|mudflats?|estuar\w+|seashore|marine)\b",
        "mountains": r"\b(?:alpine|subalpine|high mountains?|tree ?line|montane)\b",
        "rock": r"\b(?:rocks?|rocky|cliffs?|scree|quarr(?:y|ies)|crevices|stone walls?|walls?|boulders?)\b",
        "town": r"\b(?:gardens?|parks?|urban|cities|villages|fields|farmland|arable|hedges?|hedgerows?|roadsides?|waste ?(?:ground|places|land)|disturbed|agricultural|cultivated|houses|buildings?|orchards?|suburban)\b",
    },
}
WORDS = {language: {habitat: re.compile(words, re.I) for habitat, words in all_words.items()} for language, all_words in WORDS.items()}

#: Only sentences with one of these words say where a species lives.
CUE = {
    "de": re.compile(r"lebensraum|lebensräum|habitat|biotop|standort|vorkommen|kommt\b.*\bvor\b|kommen\b.*\bvor\b|findet man|zu finden|wächst|wachsen|besiedel|bewohn|lebt|leben|bevorzug|anzutreffen|gedeiht|brütet|fliegt|fliegen|angetroffen|fruktif|erschein", re.I),
    "en": re.compile(r"habitat|found (?:in|on|near|at|along)|inhabit|lives? (?:in|on|near|along)|grows?|growing|occurs?|prefers?|frequents?|breeds? in|nests? in|common in|associated with|occup(?:y|ies)|fruit", re.I),
}
ABOUT_HABITAT = re.compile("lebensr|habitat|standort", re.I)
SKIPPED = {
    "de": re.compile("einzelnachweise|literatur|weblinks|quellen|etymologie|namen|systematik|taxonomie|merkmale|beschreibung|ähnliche", re.I),
    "en": re.compile("references|external|further reading|taxonomy|etymology|gallery|see also|description|similar|notes", re.I),
}
#: Names of regions that only sound like a habitat.
PLACES = re.compile(
    r"\b(?:Bayerische[rnm]?|Bayrische[rnm]?|Thüringer|Teutoburger|Pfälzer|Oberpfälzer|Wiener|Böhmische[rnm]?|Kaufunger) W[aä]ld(?:es|e)?\b"
    r"|\b(?:Böhmer|Schwarz|Oden|Wester|Wiener|Franken|Pfälzer|Spree|Hunsrück|Weinsberger|Bregenzer)wald(?:es|e)?\b"
    r"|\b(?:Black|Bavarian|Bohemian|Thuringian|New) Forest\b|\bVienna Woods\b|\bRocky Mountains?\b|\bRocky Mountain\b"
    r"|\b(?:Lüneburger|Dübener) Heide\b|\bSchwarze[nms]? Meer(?:es)?\b|\bKaspische[nms]? Meer(?:es)?\b"
)


def clean(text: str) -> str:
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"<ref[^>/]*/>", "", text)
    text = re.sub(r"<ref.*?</ref>", "", text, flags=re.S | re.I)
    for _ in range(6):
        shorter = re.sub(r"\{\{[^{}]*\}\}", " ", text)
        if shorter == text:
            break
        text = shorter
    text = re.sub(r"\{\|.*?\|\}", "", text, flags=re.S)
    text = re.sub(r"\[\[(?:File|Image|Datei|Bild|Category|Kategorie):[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]", "", text, flags=re.I)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", text)
    text = re.sub(r"\[https?:\S+ ?([^\]]*)\]", r"\1", text)
    text = re.sub(r"<[^>]+>", " ", text)
    return PLACES.sub(" ", text.replace("'''", "").replace("''", "").replace("&nbsp;", " "))


def sentences(text: str, language: str) -> list[tuple[str, str]]:
    """All sentences outside the sections on looks, names and sources, each with the title of its section."""
    found = []
    for section in re.split(r"\n(?==)", clean(text)):
        title = re.match(r"=+\s*(.*?)\s*=+", section)
        heading = title.group(1) if title else ""
        if SKIPPED[language].match(heading):
            continue
        for sentence in re.split(r"(?<=[a-zäöüß)\d][.!?])\s+(?=[A-ZÄÖÜ])|\n", section[title.end():] if title else section):
            if sentence.strip():
                found.append((heading, re.sub(r"\s+", " ", sentence).strip()))
    return found


def habitats(text: str, language: str) -> dict[str, int]:
    """How often the article mentions each habitat. Many words in one sentence count as three at most."""
    counts: dict[str, int] = {}
    for heading, sentence in sentences(text, language):
        if CUE[language].search(sentence) or ABOUT_HABITAT.search(heading):
            for habitat, words in WORDS[language].items():
                if mentions := len({word.lower() for word in words.findall(sentence)}):
                    counts[habitat] = counts.get(habitat, 0) + min(mentions, 3)
    return counts


NIGHT = re.compile(r"nachtaktiv|nachts aktiv|nocturnal|(?:flies|fly|active) (?:at|by) night|fliegen nachts|künstliche\w* licht|lichtquellen|attracted to light|comes? to light|light trap", re.I)
DAY = re.compile(r"tagaktiv|tagsüber aktiv|tag- und|diurnal|day.?flying|flies? (?:by|during the) day|fl(?:y|ies) in (?:the )?(?:sun|daytime)|fliegen (?:auch )?(?:am tage?|tagsüber)|active (?:by|during the) day|am tage? (?:aktiv|flieg)|flies by day|by day and|day and night", re.I)
YOUNG = re.compile(r"raupe|larve|caterpillar|larva", re.I)


def flies_at_night(text: str, language: str) -> bool | None:
    """True if a moth is said to fly at night or to come to lamps, False if it is said to fly by day, else None."""
    night = None
    for _, sentence in sentences(text, language):
        if YOUNG.search(sentence):
            continue
        if DAY.search(sentence):
            return False
        if NIGHT.search(sentence):
            night = True
    return night
