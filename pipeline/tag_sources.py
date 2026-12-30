"""Downloads what tags.py needs into pipeline/data/tags: the Wikipedia articles on all species, their Red List status, the
countries where they are native or introduced, and the published lists for plants, fungi and birds.

Takes about an hour, because Wikipedia and iNaturalist limit how often they can be asked. It can be stopped and started
again.
"""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
DATA = HERE / "data" / "tags"
WEB = HERE.parent / "apps/web"
AGENT = {"User-Agent": "umwelt-pipeline/1.0"}

#: Copies of the published lists on GitHub, each at a fixed version. Their sources are in the README.
LISTS = {
    "eurovegchecklist.csv": "kardinal-eros/vegsoup-standards/1be2cb6f33a08b30790c72410d020d030a02c78a/vegetation of europe/evc1 species.csv",
    "austria.csv": "kardinal-eros/vegsoup-standards/1be2cb6f33a08b30790c72410d020d030a02c78a/austrian standard list 2008/austrian standard list 2008.csv",
    "fungaltraits.csv": "ewmorr/fungaltraits_polme/f7460a353e7a9d2a9f6c51b69a0e1619edd3cc49/Polme_FungalTraits_1.2_ver_16Dec_2020.csv",
    "avonet.csv": "ivan-horoshko/avonet_explorer/f376322d3a0dc781941e046ecdd913bce21c9d50/data/AVONET1_BirdLife.csv",
}


def ask(url: str, form: dict | None = None) -> dict:
    data = urllib.parse.urlencode(form).encode() if form else None
    for _ in range(30):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data, AGENT), timeout=90) as answer:
                return json.load(answer)
        except urllib.error.HTTPError as error:
            time.sleep(int(error.headers.get("retry-after") or 15) + 2)
        except OSError:
            time.sleep(10)
    raise SystemExit(f"No answer from {url}")


def load(file: Path) -> dict:
    return json.loads(file.read_text()) if file.exists() else {}


def wikipedia(language: str, names: list[str]) -> None:
    """The source text of the article on each species, with its title, or null. Names lead to articles through redirects."""
    file = DATA / f"wikipedia_{language}.json"
    pages = load(file)
    left = [name for name in names if name not in pages]
    for start in range(0, len(left), 50):
        some = left[start:start + 50]
        texts, leads, more = {}, {}, {}
        while True:
            answer = ask(f"https://{language}.wikipedia.org/w/api.php", {
                "action": "query", "format": "json", "formatversion": 2, "prop": "revisions", "rvprop": "content", "rvslots": "main",
                "redirects": 1, "titles": "|".join(some), **more,
            })
            query = answer.get("query", {})
            leads |= {step["from"]: step["to"] for step in query.get("normalized", []) + query.get("redirects", [])}
            texts |= {page["title"]: page["revisions"][0]["slots"]["main"]["content"] for page in query.get("pages", []) if page.get("revisions")}
            if not (more := answer.get("continue", {})):
                break
            time.sleep(2.5)
        for name in some:
            title = name
            for _ in range(3):
                title = leads.get(title, title)
            pages[name] = [title, texts[title]] if title in texts else None
        file.write_text(json.dumps(pages))
        time.sleep(3)


def status(taxa: list[int]) -> None:
    """The Red List status of each species, from iNaturalist."""
    file = DATA / "status.json"
    known = load(file)
    left = [taxon for taxon in taxa if str(taxon) not in known]
    for start in range(0, len(left), 30):
        some = left[start:start + 30]
        for taxon in ask(f"https://api.inaturalist.org/v1/taxa/{','.join(map(str, some))}")["results"]:
            known[str(taxon["id"])] = {key: taxon.get(key) for key in ("id", "name", "conservation_statuses")}
        file.write_text(json.dumps(known))
        time.sleep(1.1)


def means() -> None:
    """The species that iNaturalist lists as introduced, native or endemic in each country."""
    file = DATA / "means.json"
    known = load(file)
    for country, place in json.loads((WEB / "src/data/place-ids.json").read_text())["countries"].items():
        for kind in ("introduced", "native", "endemic"):
            if country + kind in known:
                continue
            taxa, page = [], 1
            while True:
                answer = ask(f"https://api.inaturalist.org/v1/observations/species_counts?{kind}=true&place_id={place}&per_page=500&page={page}")
                taxa += [one["taxon"]["id"] for one in answer["results"]]
                time.sleep(1.1)
                if not answer["results"] or len(taxa) >= answer["total_results"]:
                    break
                page += 1
            known[country + kind] = taxa
            file.write_text(json.dumps(known))


def main() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    for name, path in LISTS.items():
        if not (DATA / name).exists():
            url = "https://raw.githubusercontent.com/" + urllib.parse.quote(path)
            (DATA / name).write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=90).read())
    taxa = json.loads((WEB / "public/data/CE.json").read_text())["taxa"]
    first = taxa["rank"].index(6)
    status(taxa["id"][first:])
    means()
    for language in ("en", "de"):
        wikipedia(language, taxa["name"][first:])


if __name__ == "__main__":
    main()
