"""Step 4: a short text on every group, from kingdom to genus, in English and German.

iNaturalist keeps the introduction of the Wikipedia article on each taxon. This step asks its API
for them, checks that an article is really about the group, and shortens it to a few sentences.
German articles that iNaturalist does not know are looked up on German Wikipedia.
text_choices.json fills gaps in German with sentences translated from the English article, and
lists texts to accept or to leave out. Groups without a text are left out of the files too.

The texts are adapted from Wikipedia and stay under CC BY-SA 4.0. Each one keeps the title of its
article, which the app links to, because its history names the authors.
"""

import argparse
import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from build import RANKS, write

API = "https://api.inaturalist.org/v2/taxa"
FIELDS = "(id:!t,wikipedia_url:!t,wikipedia_summary:!t)"
LANGUAGES = ("en", "de")
# Animals, plants and fungi, as KINGDOMS in apps/web/src/data/country.ts.
KINGDOMS = (1, 47126, 47170)
# The articles behind the card on all life. 48460 is the taxon of iNaturalist above the kingdoms, which has no
# row in CE.json. What a kingdom is has no taxon.
OVERVIEW = {
    48460: {"en": "Life", "de": "Lebewesen"},
    "kingdoms": {"en": "Kingdom (taxonomy)", "de": "Reich (Biologie)"},
}
BATCH = 30
# iNaturalist knows only some of the German articles.
WIKIPEDIA = "https://{}.wikipedia.org/w/api.php"
# The most titles and the most introductions in one answer of Wikipedia. Most titles have no article.
TITLES = 50
ARTICLES = 20
# Lines about a group on a German page that lists the meanings of a word.
GROUP_LINE = re.compile(r"[Gg]attung|[Ff]amilie der|[Oo]rdnung|[Kk]lasse|[Ss]tamm\b|[Aa]bteilung")
AGENT = {"User-Agent": "umwelt-pipeline/1.0 (one request at a time) python-urllib"}
CHOICES = json.loads((Path(__file__).parent / "text_choices.json").read_text("utf-8"))

# A text ends with the first sentence that takes it past ENOUGH, unless that makes it longer than MOST.
ENOUGH = 200
MOST = 420

# How an article on a group calls its rank. Fossil relatives and single species are often described with it too.
RANK_WORDS = {
    "en": ("kingdom", "phylum|division", "class", "order", "famil(?:y|ies)", "genus|genera"),
    "de": ("Reich|reich", "[Ss]tamm|[Aa]bteilung", "[Kk]lasse", "[Oo]rdnung", "[Ff]amilie", "[Gg]attung"),
}
# Pages that list the meanings of a word.
LIST_PAGE = re.compile(
    r"^.{0,80}\b(may|can|could) (also )?refer to|\brefers to:|\b(steht|stehen) für\W|\bist der (Familienn|Vorn)ame"
    r"|^.{0,120}\b(bezeichnet|ist|is|ist der Name|bedeutet)( in)?\W*$"
    # Notes to the authors of Wikipedia.
    r"|^Dieser Artikel|^Die Einteilung der Lebewesen in Systematiken|^Der Titel dieses Artikels", re.I,
)
# An animal can have the same scientific name as a plant or a fungus, but not as another animal.
ANIMAL = re.compile(r"\w+(idae|inae)\b|[Tt]iere?\b|[Tt]ierstamm|\b(animals?|insects?|beetles?|moths?|birds?|spiders?|fly|flies|wasps?|snails?|fish(es)?|mites?|crustaceans?|mammals?|reptiles?|turtles?|amphibians?|millipedes?|centipedes?|rotifers?"
    r"|worms?|bees?|ants?|bugs?|butterfl(y|ies)|mollus[ck]s?|bivalves?|vertebrates?|hoverfl(y|ies)|ungulates?|barnacles?|sponges?|springtails?)\b|Käfer|Insekt|Vogel|Vögel|Falter|Fliege|Spinne|Wespe|Schnecke|[Ff]isch|[Kk]rebs|[Mm]uschel")
NOT_ANIMAL = re.compile(r"\w+(aceae|ales|mycetes)\b|gewächs|Pflanzen?(gattung|familie|art|ordnung)?\b|[Pp]ilze?(gattung|familie|art)?\b|[Mm]oose?\b|[Ff]lechten?\b|\bplants?\b|\bfung(us|i|al)\b|\blichen")
# A full stop after these does not end a sentence.
SHORT = re.compile(
    r"(?:\b(?:[^\W\d_]|ca|bzw|Chr|lat|griech|altgr|sog|Nr|St|Dr|spp|sp|subsp|var|syn|Syn|etc|vgl|evtl|ggf|inkl|incl"
    r"|cf|approx|e\.g|i\.e|Jh|Mio|Mrd|Abb|engl|dt|syn|auct|non|al|Bd|Hrsg|[Gg]en|[Ff]am|bes|usw|männl|weibl|wiss|gr|gen|pl|sing|Sing|Pl|Ex|ex|nom)|\d)$"
)


def ask(data: Path, language: str, wanted: list[int]) -> dict[str, list | None]:
    """The address and introduction of the article on each taxon. Answers are kept in the data folder."""
    path = data / f"wikipedia_{language}.json"
    known = json.loads(path.read_text("utf-8")) if path.exists() else {}
    missing = [taxon for taxon in wanted if str(taxon) not in known]
    for start in range(0, len(missing), BATCH):
        batch = missing[start:start + BATCH]
        query = urllib.parse.urlencode({"per_page": BATCH, "locale": language, "fields": FIELDS})
        with urllib.request.urlopen(f"{API}/{','.join(map(str, batch))}?{query}", timeout=60) as response:
            answer = {one["id"]: one for one in json.load(response)["results"]}
        for taxon in batch:
            one = answer.get(taxon, {})
            known[str(taxon)] = [one.get("wikipedia_url"), one.get("wikipedia_summary")]
        path.write_text(json.dumps(known, ensure_ascii=False), "utf-8")
        # iNaturalist asks for at most about one request per second.
        time.sleep(1)
    return known


def fetch(address: str) -> dict:
    """An answer of Wikipedia. It says how long to wait when it is asked too often."""
    for attempt in range(12):
        try:
            with urllib.request.urlopen(urllib.request.Request(address, headers=AGENT), timeout=60) as response:
                answer = json.load(response)
            if "error" not in answer:
                return answer
            if answer["error"]["code"] != "maxlag":
                raise RuntimeError(answer["error"])
            wait = 5
        except urllib.error.HTTPError as error:
            if error.code not in (429, 503):
                raise
            wait = int(error.headers.get("Retry-After") or 5)
        time.sleep(wait + attempt)
    raise RuntimeError("Wikipedia does not answer. Run this step again later: it goes on where it stopped.")


def look_up(data: Path, wanted: list[str], language: str = "de") -> dict[str, list | None]:
    """The article under each title: its real title, its introduction, and whether it only lists meanings."""
    path = data / f"articles_{language}.json"
    known = json.loads(path.read_text("utf-8")) if path.exists() else {}
    missing = [title for title in dict.fromkeys(wanted) if title not in known]
    for start in range(0, len(missing), TITLES):
        batch = missing[start:start + TITLES]
        query = {
            "action": "query", "format": "json", "formatversion": 2, "redirects": 1, "maxlag": 5,
            "prop": "extracts|pageprops", "ppprop": "disambiguation",
            "exintro": 1, "explaintext": 1, "exlimit": ARTICLES, "titles": "|".join(batch),
        }
        moved, pages, more = {}, {}, {}
        while True:
            answer = fetch(f"{WIKIPEDIA.format(language)}?{urllib.parse.urlencode(query | more)}")
            for step in ("normalized", "redirects"):
                # A redirect can lead to a section, which is not an article on the group.
                moved |= {one["from"]: (one["to"], "tofragment" in one) for one in answer["query"].get(step, [])}
            for page in answer["query"].get("pages", []):
                pages[page["title"]] = pages.get(page["title"], {}) | page
            time.sleep(1)
            if "continue" not in answer:
                break
            more = answer["continue"]
        for title in batch:
            end, section = title, False
            for _ in range(3):
                if end in moved:
                    end, part = moved[end]
                    section = section or part
            page = pages.get(end, {})
            known[title] = [end, page["extract"], "pageprops" in page] if page.get("extract") and not section else None
        path.write_text(json.dumps(known, ensure_ascii=False), "utf-8")
    return known


def plain(text: str) -> str:
    # Leftovers of style sheets.
    text = re.sub(r"\.mw-parser-output[^{}]*\{[^{}]*\}", " ", text)
    text = html.unescape(re.sub(r"<[^>]+>", "", text)).replace("\u00ad", "").replace("\u200b", "")
    # Pronunciation, as in "Lepidoptera (/ˌlɛpɪˈdɒptərə/ lep-i-DOP-tər-ə)".
    text = re.sub(r"\s*\((?:[^()]*?;\s*)?(?:US|UK|or|,|\s|:)*[/\[][^()]*[/\]][^()]*\)", "", text)
    text = re.sub(r"\(\s*(?:-|–)?\s*[,;]\s*", "(", text)
    text = re.sub(r"\(\s+", "(", re.sub(r"\(\s*(listen)?\s*\)", "", text))
    text = re.sub(r"\s?/[^/]*[ˈˌəɪɑɔʊæʃθɛː][^/]*/", "", text)
    # Footnotes, as in "[1]" and "lichens.:78".
    text = re.sub(r"\[\d+\]|(?<=[a-z.,]):\d+(?=\s|$)", "", text)
    # "…, containing the following species:", where the list itself is missing.
    text = re.sub(r"(\.\.\.|…)$", "", text) if re.search(r":\s*(\.\.\.|…)$", text) else text
    text = re.sub(r"[,;]?\s+(?:(?:and|it|that|which|is)\s+)*(?:contain|compris|consist|includ|with)\w*\b[^,.:()]*:$", ".", text)
    text = re.sub(r"\s+(It|They|These)\.$", "", re.sub(r"\s+", " ", text))
    return re.sub(r"\s+([,.;:)])", r"\1", text).strip()


def sentences(text: str) -> list[str]:
    """Whole sentences only. iNaturalist cuts long introductions off and marks that with dots."""
    # Three dots after a full stop: the cut is between two sentences.
    text = re.sub(r"\.(\.\.\.|…)$", ".", text)
    cut = re.search(r"(\.\.\.|…)$", text)
    if cut:
        text = text[:cut.start()]
    parts, start = [], 0
    for stop in re.finditer(r"[.!?][\"“”»)]?(?= |$)", text):
        end = stop.end()
        if cut and end == len(text):
            break
        inside = text[start:end]
        following = text[end + 1:end + 2]
        if SHORT.search(text[start:stop.start()]) and (end < len(text)):
            # "18. Jahrhundert", but a sentence may end with a year.
            if not re.search(r"\b(1[5-9]|20)\d\d$", text[start:stop.start()]):
                continue
        if following and not (following.isupper() or following in "\"„“("):
            continue
        if inside.count("(") > inside.count(")"):
            continue
        parts.append(inside.strip())
        start = end
    return parts


def shorten(text: str) -> str:
    chosen = ""
    for sentence in sentences(text):
        longer = f"{chosen} {sentence}".strip()
        if chosen and len(longer) > MOST:
            break
        chosen = longer
        if len(chosen) >= ENOUGH:
            break
    if not chosen and len(text) > 100:
        # iNaturalist cut the first sentence off. It ends at the last comma instead, and shows that.
        text = re.sub(r"(\.\.\.|…)$", "", text)
        comma = text.rfind(",")
        chosen = (text[:comma] if comma > 80 else text[:text.rfind(" ")]).rstrip(" ,;(") + " …"
    return chosen


def title_of(address: str) -> str:
    return urllib.parse.unquote(address.rsplit("/wiki/", 1)[-1]).replace("_", " ")


class Tree:
    def __init__(self, taxa: dict):
        self.taxa = taxa
        self.position = {taxon: n for n, taxon in enumerate(taxa["id"])}

    def above(self, n: int) -> list[int]:
        path = []
        while (n := self.taxa["parent"][n]) >= 0:
            path.append(n)
        return path

    def groups(self) -> list[int]:
        species = RANKS.index("species")
        return [
            n for n, rank in enumerate(self.taxa["rank"])
            if rank < species and self.taxa["id"][([n] + self.above(n))[-1]] in KINGDOMS
        ]


def stem(name: str) -> str:
    """Enough of a name to find it in all its forms: "Hornmilben" in "Hornmilbe"."""
    return re.sub(r"(en|n|e|s)$", "", re.split(r"[,&(]| und | and ", name)[0].strip())


def names(text: str, tree: Tree, n: int, language: str) -> bool:
    """Whether a text mentions a taxon, in either of its names."""
    common = stem(tree.taxa[language][n])
    return tree.taxa["name"][n] in text or (len(common) > 3 and re.search(rf"(?i)\b{re.escape(common)}", text) is not None)


def subject(text: str) -> str:
    """What a German article is on: the words before its first verb."""
    return re.split(r"\b(?:ist|sind|waren|bilden|bildet|stellt|stellen|wird)\b", text, maxsplit=1)[0]


def on_larger(text: str, tree: Tree, n: int) -> bool:
    """Whether a German article is on a group above this one, and does not say that this is the only one in it."""
    names_of = tree.taxa["name"]
    first = subject(text)
    return names_of[n] not in re.findall(r"\w+", first) and "einzig" not in text and any(names_of[one] in first for one in tree.above(n))


def on_species(text: str, genus: str) -> bool:
    """Whether a German article is on a species, and does not say that it is the only one of its genus."""
    found = re.search(rf"(?:^|\(|\. )(?:[^()]*\b)?{re.escape(genus)} (?!oder|auch|sensu|von|mit|gehört|genannt|werden|umfasst|bezeichnet)[a-z-]{{3,}}", subject(text))
    return found is not None and not re.search(r"einzige|monotyp", text)


def about(text: str, tree: Tree, n: int, language: str) -> bool:
    """Whether an article is on this group, and not on a goddess or on a plant with the same name."""
    taxa = tree.taxa
    if LIST_PAGE.search(text) or not names(text, tree, n, language):
        return False
    # An article on a living group says which larger group it belongs to. The kingdom alone proves little.
    above = tree.above(n)
    if any(taxa["name"][one] in text for one in above):
        return True
    animal = taxa["id"][([n] + above)[-1]] == KINGDOMS[0]
    fits, clashes = (ANIMAL, NOT_ANIMAL) if animal else (NOT_ANIMAL, ANIMAL)
    if clashes.search(text) and not fits.search(text):
        return False
    return (
        any(names(text, tree, one, language) for one in above[:-1])
        or (re.search(RANK_WORDS[language][taxa["rank"][n]], text) is not None and taxa["name"][n] in text)
        or (taxa["rank"][n] <= RANKS.index("class") and fits.search(text) is not None)
    )


def meanings(name: str, page: str) -> list[str]:
    """Titles of the articles on groups that a page lists, as in "Aelia (Gattung), eine Gattung der Wanzen"."""
    word, title = r"[A-ZÄÖÜ][\w-]+", r"[A-ZÄÖÜ][^,;.()]+(?: \([^)\d]+\))?"
    titles = []
    for line in page.split("\n"):
        if GROUP_LINE.search(line):
            titles += re.findall(rf"{re.escape(name)} \([^)\d]+\)", line)
            for pattern in (rf"siehe (?:auch )?({title})$", rf"^({title}), ", rf"[Gg]attung ({word})", rf"\(({word})\)"):
                titles += re.findall(pattern, line)
    return [one.strip() for one in titles if one.strip() != name]


def from_wikipedia(data: Path, tree: Tree, groups: list[int]) -> dict[int, list[str]]:
    """German texts straight from Wikipedia, which knows most groups under their scientific name too."""
    taxa = tree.taxa

    def fitting(n: int, titles: list[str]) -> list[str] | None:
        for title in titles:
            article = articles.get(title)
            if article and not article[2]:
                text = plain(article[1])
                short = shorten(text)
                # The scientific name tells the plant genus Cormus from the Kormus, the body of a plant.
                if (short and short.count("(") == short.count(")")
                        and taxa["name"][n] in text and about(text, tree, n, "de") and not on_larger(text, tree, n)
                        # A translation on the genus says more than the article on one of its species.
                        and not (str(taxa["id"][n]) in CHOICES["translated"] and on_species(text, taxa["name"][n]))):
                    return [short, article[0]]
        return None

    texts, candidates = {}, {}
    articles = look_up(data, [taxa["name"][n] for n in groups])
    for n in groups:
        name = taxa["name"][n]
        if text := fitting(n, [name]):
            texts[taxa["id"][n]] = text
        else:
            article = articles[name]
            other = [] if not article else meanings(name, article[1]) if article[2] else [f"{name} (Gattung)"]
            candidates[n] = other + ([taxa["de"][n]] if taxa["de"][n] else [])
    articles = look_up(data, [title for titles in candidates.values() for title in titles])
    for n, titles in candidates.items():
        if text := fitting(n, titles):
            texts[taxa["id"][n]] = text
    return texts


def overview(data: Path, language: str) -> dict[int | str, list[str]]:
    """The texts on all life and on kingdoms. Their articles are fixed, so nothing has to be checked."""
    titles = {key: title[language] for key, title in OVERVIEW.items()}
    articles = look_up(data, list(titles.values()), language)
    return {key: [shorten(plain(articles[title][1])), articles[title][0]] for key, title in titles.items()}


def choose(data: Path, out: Path) -> None:
    tree = Tree(json.loads((out / "CE.json").read_text("utf-8"))["taxa"])
    ids = tree.taxa["id"]
    groups = tree.groups()
    for language in LANGUAGES:
        found = ask(data, language, [ids[n] for n in groups])
        leave_out = set(CHOICES["leave_out"][language])
        texts, doubtful = {}, []
        for n in groups:
            address, summary = found[str(ids[n])]
            title = title_of(address) if address else CHOICES["article"][language].get(str(ids[n]))
            if not title or not summary or ids[n] in leave_out:
                continue
            text = plain(summary)
            short = shorten(text)
            if short and short.count("(") == short.count(")") and (ids[n] in CHOICES["accept"][language] or about(text, tree, n, language)):
                texts[ids[n]] = [short, title]
            else:
                doubtful.append((ids[n], tree.taxa["name"][n], text[:150]))
        if language == "de":
            texts |= from_wikipedia(data, tree, [n for n in groups if ids[n] not in texts and ids[n] not in leave_out])
            english = ask(data, "en", [ids[n] for n in groups])
            for taxon, text in CHOICES["translated"].items():
                texts.setdefault(int(taxon), [text, title_of(english[taxon][0]), "en"])
        (data / f"doubtful_{language}.json").write_text(json.dumps(doubtful, ensure_ascii=False, indent=0), "utf-8")
        write(out / f"CE-texts-{language}.json", texts | overview(data, language))
        print(f"{language}: {len(texts):,} of {len(groups):,} groups have a text, {len(doubtful):,} were left out as doubtful")


if __name__ == "__main__":
    here = Path(__file__).parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=here / "data")
    parser.add_argument("--out", type=Path, default=here.parent / "apps/web/public/data")
    options = parser.parse_args()
    choose(options.data, options.out)
