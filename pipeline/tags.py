"""Gives every species its role, habitats and badges, and writes CE-tags.json.

Needs what tag_sources.py and tag_places.py leave in pipeline/data. The rules that need a judgement are the three lists
in pipeline/tags. The README tells how it works and how well.
"""

import csv
import json
import re
import sys
import warnings
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import KFold, cross_val_predict

import tag_text

HERE = Path(__file__).parent
DATA = HERE / "data" / "tags"
OUT = HERE.parent / "apps/web/public/data"

ROLES = ["producer", "eater", "predator", "omnivore", "recycler", "parasite", "partner"]
HABITATS = ["forest", "meadow", "freshwater", "wetland", "coast", "mountains", "rock", "town"]
BADGES = ["poisonous", "venomous", "pollinator", "nocturnal", "migratory", "carnivorous", "threatened", "introduced"]
TAGS = [*ROLES, *HABITATS, *BADGES]
BUTTERFLIES = {"Papilionidae", "Pieridae", "Nymphalidae", "Lycaenidae", "Hesperiidae", "Riodinidae"}

#: What a tag rests on: data for the species itself, the places of its records, or a rank from 0 (kingdom) to 5 (genus).
ITSELF, RECORDS, UNKNOWN = 6, 7, -1

#: The records alone decide only when the model is this sure.
SURE = 0.65
#: A second habitat needs this share of the points of the first.
SECOND = 0.5

taxa = json.loads((OUT / "CE.json").read_text())["taxa"]
NAMES, RANKS, PARENTS = taxa["name"], taxa["rank"], taxa["parent"]
SPECIES = [row for row, rank in enumerate(RANKS) if rank == 6]


def lineage(row: int) -> dict[int, int]:
    """The rows of a species and its groups by rank."""
    steps = {}
    while row >= 0:
        steps[RANKS[row]] = row
        row = PARENTS[row]
    return steps


LINES = [lineage(row) for row in SPECIES]
NAME = [NAMES[row] for row in SPECIES]


def group(index: int, rank: int) -> str:
    return NAMES[LINES[index][rank]] if rank in LINES[index] else ""


def rules(file: str) -> list[tuple[str, str]]:
    lines = (line.split("#")[0] for line in (HERE / "tags" / file).read_text().splitlines())
    pairs = [(tag.strip(), name.strip()) for line in lines if "=" in line for tag, names in [line.split("=")] for name in names.split(",")]
    known = {*NAMES}
    if wrong := [name for _, name in pairs if name.removeprefix("not ").rstrip("*") not in known]:
        sys.exit(f"{file}: not in the game: {wrong}")
    return pairs


def closest(rule: dict[str, str], index: int) -> tuple[str | None, int]:
    """The rule of the closest group, and the rank of that group."""
    for rank in range(6, -1, -1):
        if (name := group(index, rank)) in rule:
            return rule[name], rank
    return None, UNKNOWN


def table(file: str, encoding: str = "utf-8", delimiter: str = ",") -> list[dict[str, str]]:
    with open(DATA / file, encoding=encoding, newline="") as text:
        return list(csv.DictReader(text, delimiter=delimiter))


# Fungi

LIFESTYLE = {
    "partner": {"ectomycorrhizal", "lichenized", "arbuscular_mycorrhizal"},
    "recycler": {"wood_saprotroph", "litter_saprotroph", "soil_saprotroph", "dung_saprotroph", "unspecified_saprotroph", "nectar/tap_saprotroph", "pollen_saprotroph"},
    "parasite": {"plant_pathogen", "mycoparasite", "lichen_parasite", "animal_parasite", "algal_parasite", "protistan_parasite"},
}
FUNGI = {row["GENUS"]: row["primary_lifestyle"].strip() for row in table("fungaltraits.csv", "latin-1")}

# Birds. AVONET follows the names of BirdLife, iNaturalist those of Clements.

OLD_NAMES = {
    "Ardea ibis": "Bubulcus ibis", "Astur gentilis": "Accipiter gentilis", "Botaurus minutus": "Ixobrychus minutus",
    "Coloeus monedula": "Corvus monedula", "Dendrocoptes medius": "Leiopicus medius", "Nannus troglodytes": "Troglodytes troglodytes",
    "Tetrastes bonasia": "Bonasa bonasia", "Thinornis dubius": "Charadrius dubius", "Anarhynchus alexandrinus": "Charadrius alexandrinus",
    "Anser cygnoides": "Anser cygnoid", "Anser serrirostris": "Anser fabalis", "Corvus cornix": "Corvus corone", "Luscinia svecica": "Cyanecula svecica",
    "Psittacula eupatria": "Palaeornis eupatria", "Psittacula krameri": "Alexandrinus krameri", "Saxicola rubicola": "Saxicola torquatus",
    "Schoeniclus schoeniclus": "Emberiza schoeniclus",
}
BIRDS = {row["Species1"]: row for row in table("avonet.csv")}
BIRD_ROLES = {"Herbivore": "eater", "Carnivore": "predator", "Omnivore": "omnivore", "Scavenger": "recycler"}
BIRD_HABITATS = {
    "Forest": "forest", "Woodland": "forest", "Shrubland": "meadow", "Grassland": "meadow", "Wetland": "wetland", "Riverine": "freshwater",
    "Coastal": "coast", "Marine": "coast", "Rock": "rock", "Human Modified": "town",
}


def bird(name: str) -> dict[str, str] | None:
    genus, _, rest = name.partition(" ")
    tries = [OLD_NAMES.get(name, name), *(f"{old} {rest}" for old in {
        "Chroicocephalus": ["Larus"], "Curruca": ["Sylvia"], "Ichthyaetus": ["Larus"], "Hydrocoloeus": ["Larus"], "Spatula": ["Anas"], "Mareca": ["Anas"],
        "Dryobates": ["Dendrocopos", "Picoides"], "Corthylio": ["Regulus"], "Thinornis": ["Charadrius"], "Anarhynchus": ["Charadrius"],
        "Eudromias": ["Charadrius"], "Lyrurus": ["Tetrao"], "Clanga": ["Aquila"], "Sternula": ["Sterna"], "Hydroprogne": ["Sterna"], "Linaria": ["Carduelis"],
        "Spinus": ["Carduelis"], "Chloris": ["Carduelis"], "Acanthis": ["Carduelis"], "Poecile": ["Parus"], "Lophophanes": ["Parus"], "Periparus": ["Parus"],
        "Cyanistes": ["Parus"], "Microcarbo": ["Phalacrocorax"], "Urile": ["Phalacrocorax"], "Gulosus": ["Phalacrocorax"], "Zapornia": ["Porzana"],
        "Calidris": ["Philomachus"], "Emberiza": ["Miliaria"], "Tachymarptis": ["Apus"], "Cecropis": ["Hirundo"],
    }.get(genus, []))]
    return next((BIRDS[one] for one in tries if one in BIRDS), None)


# Plants. The classes of vegetation of the EuroVegChecklist, and the habitats they belong to with their weights.

VEGETATION = {
    "forest": "FAG PIC QUE PUB BRA PYR SAB ASA QUI LON LAU", "forest mountains:.5": "ERI", "forest:.5 town:.5": "RHA", "forest:.5 meadow:.5": "GER",
    "forest:.7 town:.3": "EPI", "town:.6 forest:.5": "ROB", "forest wetland:.7": "ALN", "forest freshwater:.7": "POP", "freshwater forest:.4": "PUR",
    "wetland forest:.5": "FRA", "meadow": "MOL FES COR BUL", "meadow:.7 mountains:.5": "NAR", "meadow:.7": "TRA TUB ULI", "meadow:.6 rock:.4": "ONO",
    "meadow:.5": "GEN DAP", "meadow:.5 mountains:.5": "IND", "freshwater": "LEM POT LIT MON ISO BID", "freshwater wetland:.8": "PHR", "freshwater:.6": "CRY",
    "wetland": "OXY SCH", "coast": "ARE AMM CAK CRI JUN SAG SPA THE SAL RUP CRU FEP", "mountains": "KOB SES TRI HER LOI MUL MUG RHO VIR",
    "rock mountains:.6": "THL", "rock": "ASP SED", "rock town:.7": "CYM", "rock mountains:.5": "DRY", "rock:.6 forest:.6": "POD", "rock freshwater:.5": "ADI",
    "town": "ART CHE DIG PAR SIS POL PIL ORY PEG",
}


def weights(text: str) -> np.ndarray:
    points = np.zeros(len(HABITATS))
    for part in text.split():
        habitat, _, weight = part.partition(":")
        points[HABITATS.index(habitat)] = float(weight or 1)
    return points


CLASS = {name: weights(text) for text, names in VEGETATION.items() for name in names.split()}


def plain(name: str) -> str:
    """Without the sign of a hybrid and the names of subspecies and authors."""
    return " ".join(name.replace("×", "").split()[:2])


def experts() -> np.ndarray:
    """The mean of the classes that each plant is typical for."""
    classes = defaultdict(set)
    for row in table("eurovegchecklist.csv"):
        classes[plain(row["taxon"])] |= {*row["evc.class.code"].split("+")}
    listed = {*classes}
    for row in table("austria.csv", delimiter=";"):
        if row["evc.class.code"] and plain(row["taxon"]) not in listed:
            classes[plain(row["taxon"])] |= {*row["evc.class.code"].split("+")}
    points = np.zeros((len(SPECIES), len(HABITATS)))
    for index, name in enumerate(NAME):
        if found := classes.get(plain(name)):
            points[index] = sum(CLASS.get(one, 0) for one in found) / len(found)
    return points


ARTICLES = {language: json.loads((DATA / f"wikipedia_{language}.json").read_text()) for language in ("en", "de")}


def articles(name: str):
    return [(language, page[1]) for language, pages in ARTICLES.items() if (page := pages.get(name))]


def mentions() -> np.ndarray:
    points = np.zeros((len(SPECIES), len(HABITATS)))
    for index, name in enumerate(NAME):
        for language, text in articles(name):
            for habitat, count in tag_text.habitats(text, language).items():
                points[index, HABITATS.index(habitat)] += count
    return points


def surroundings() -> tuple[np.ndarray, np.ndarray]:
    """Two views on the land around the records of a species: against the other species of its order, and as it is."""
    file = np.load(HERE / "data" / "tag_places.npz")
    at = {int(taxon): row for row, taxon in enumerate(file["species"])}
    columns = file["sums"].shape[1]
    count, sums = np.zeros(len(SPECIES)), np.zeros((len(SPECIES), columns))
    for index, row in enumerate(SPECIES):
        if (place := at.get(taxa["id"][row])) is not None:
            count[index], sums[index] = file["records"][place], file["sums"][place]
    # People look for birds in other places than for mushrooms, so each species is held against its own kind.
    kinds = [[group(index, rank) for rank in (3, 2, 0)] for index in range(len(SPECIES))]
    size = Counter(name for kind in kinds for name in kind)
    kind_of = np.array([next((name for name in kind if name and size[name] >= 60), kind[-1]) for kind in kinds])
    compared = np.zeros_like(sums)
    for kind in {*kind_of}:
        same = kind_of == kind
        usual = (sums[same] / np.maximum(count[same], 1)[:, None])[count[same] >= 10].mean(0) + 1e-3
        compared[same] = np.log((sums[same] + 8 * usual) / (count[same] + 8)[:, None] / usual)
    usual = sums.sum(0) / count.sum() + 1e-3
    alone = np.log((sums + 8 * usual) / (count + 8)[:, None] + 3e-3)
    kingdoms = np.array([[kind[2] == "Plantae", kind[2] == "Fungi", kind[1] == "Insecta"] for kind in kinds], float)
    view = np.c_[compared, alone, kingdoms]
    return count, (view - view.mean(0)) / view.std(0)


def model(told: np.ndarray, typical: np.ndarray) -> np.ndarray:
    """How likely each habitat is from the records alone, learned from the species with an article or a plant class."""
    count, view = surroundings()
    share = lambda points: points / np.maximum(points.sum(1, keepdims=True), 1e-9)
    by_text, by_class = told.sum(1) >= 2, typical.sum(1) > 0
    truth = np.where((by_text & by_class)[:, None], (share(told) + share(typical)) / 2, np.where(by_class[:, None], share(typical), share(told)))
    taught = (by_text | by_class) & (count >= 15)
    likely = np.zeros((len(SPECIES), len(HABITATS)))
    for column in range(len(HABITATS)):
        right = truth[:, column] >= 0.3
        regression = LogisticRegression(C=0.3, max_iter=2000)
        # Species that taught the model are judged by a copy that has not seen them.
        folds = KFold(5, shuffle=True, random_state=1)
        likely[taught, column] = cross_val_predict(regression, view[taught], right[taught], cv=folds, method="predict_proba")[:, 1]
        likely[~taught, column] = regression.fit(view[taught], right[taught]).predict_proba(view[~taught])[:, 1]
    chosen = likely[taught] >= SURE
    print(f"Records alone, at {SURE}: {(chosen & (truth[taught] > 0)).sum() / chosen.sum():.0%} right, for {chosen.any(1).mean():.0%} of {taught.sum()} species")
    # With few records there is little to go by.
    likely[count < 15] = 0
    return likely


def find_roles() -> tuple[list[str | None], list[int]]:
    rule = {name: tag for tag, name in rules("roles.txt")}
    tags, basis = [], []
    for index, name in enumerate(NAME):
        tag, rank = closest(rule, index)
        if group(index, 0) == "Fungi" and tag is None:
            lifestyle = FUNGI.get(group(index, 5))
            tag, rank = next((role for role, styles in LIFESTYLE.items() if lifestyle in styles), None), 5
        if group(index, 2) == "Aves":
            tag, rank = BIRD_ROLES.get((bird(name) or {}).get("Trophic.Level", "")), ITSELF
        tags.append(None if tag == "unknown" else tag)
        basis.append(rank if tags[-1] else UNKNOWN)
    return tags, basis


def find_habitats() -> tuple[list[list[str]], list[int]]:
    told, typical = mentions(), experts()
    likely = model(told, typical)
    rule = {name: tag for tag, name in rules("habitats.txt")}
    tags, basis = [], []
    for index, name in enumerate(NAME):
        if name in rule:
            tags.append(rule[name].split())
            basis.append(ITSELF)
            continue
        by_group, rank = closest(rule, index)
        if group(index, 0) == "Fungi" and FUNGI.get(group(index, 5)) in ("ectomycorrhizal", "wood_saprotroph") and not by_group:
            by_group, rank = "forest", 5
        of_bird = BIRD_HABITATS.get((bird(name) or {}).get("Habitat", "")) if group(index, 2) == "Aves" else None
        own = np.minimum(told[index], 5) * (0.4 + likely[index]) + 4 * typical[index]
        if of_bird:
            own[HABITATS.index(of_bird)] += 4
        points = own + 1.5 * likely[index]
        if by_group:
            points[HABITATS.index(by_group)] += 3
        order = np.argsort(-points)
        first = order[0]
        if own[first] >= 1 or rank == ITSELF:
            why = ITSELF
        elif by_group == HABITATS[first]:
            why = rank
        elif likely[index, first] >= SURE:
            why = RECORDS
        else:
            tags.append([])
            basis.append(UNKNOWN)
            continue
        second = order[1]
        also = points[second] >= SECOND * points[first] and (own[second] >= 1 if why == ITSELF else likely[index, second] >= SURE)
        tags.append([HABITATS[first], *([HABITATS[second]] if also else [])])
        basis.append(why)
    return tags, basis


def poisonous_fungus(name: str) -> bool:
    text = "\n".join(text for _, text in articles(name))
    marks = re.findall(r"howEdible2?\s*=\s*([\w -]*)", text) + re.findall(r"\[\[Category:(\w+) fungi", text) + re.findall(r"\[\[Kategorie:(\w+)", text)
    return any(re.match(r"\s*(?:poison|deadly|psycho|Giftpilz)", mark, re.I) for mark in marks)


FOREIGN = re.compile(r"neophyt|neozo|neomyc|eingeschlepp|eingeführt|eingebürgert|introduced|invasive|naturali[sz]ed|escape|native to (?:North|South|Central) America|native to (?:\\w+ )?Asia", re.I)


def find_badges() -> tuple[list[set[str]], dict[str, list[int]]]:
    badges: list[set[str]] = [set() for _ in NAME]
    whole: dict[str, set[str]] = defaultdict(set)
    named, left_out = defaultdict(set), defaultdict(set)
    for badge, name in rules("badges.txt"):
        if name.startswith("not "):
            left_out[badge].add(name.removeprefix("not "))
        elif name.endswith("*"):
            whole[badge].add(name.rstrip("*"))
        else:
            named[badge].add(name)
    status = json.loads((DATA / "status.json").read_text())
    means = {key: {*ids} for key, ids in json.loads((DATA / "means.json").read_text()).items()}
    countries = {key.removesuffix("native") for key in means if key.endswith("native")}
    for index, name in enumerate(NAME):
        groups = {group(index, rank) for rank in range(7)}
        for badge in BADGES:
            if name in named[badge] or (groups & whole[badge] and not groups & left_out[badge]):
                badges[index].add(badge)
        if group(index, 0) == "Fungi" and poisonous_fungus(name):
            badges[index].add("poisonous")
        if group(index, 3) == "Lepidoptera" and group(index, 4) not in BUTTERFLIES and not groups & left_out["nocturnal"]:
            flights = [tag_text.flies_at_night(text, language) for language, text in articles(name)]
            if True in flights and False not in flights:
                badges[index].add("nocturnal")
        # 3 stands for birds that all leave in winter.
        if group(index, 2) == "Aves" and (bird(name) or {}).get("Migration") == "3":
            badges[index].add("migratory")
        taxon = taxa["id"][SPECIES[index]]
        if any(
            "IUCN Red List" in (one.get("authority") or "") and not one.get("place") and one["status"].upper() in ("VU", "EN", "CR")
            for one in status.get(str(taxon), {}).get("conservation_statuses", [])
        ):
            badges[index].add("threatened")
        brought = sum(taxon in means[country + "introduced"] for country in countries)
        native = sum(taxon in means[country + "native"] or taxon in means[country + "endemic"] for country in countries)
        # One country alone may be a slip, so the article has to say it too.
        if name not in left_out["introduced"] and brought > 3 * native and (brought > 1 or any(FOREIGN.search(text) for _, text in articles(name))):
            badges[index].add("introduced")
    row_of = {(NAMES[row]): row for row in range(len(NAMES)) if RANKS[row] < 6}
    return badges, {badge: sorted(row_of[name] for name in names) for badge, names in whole.items()}


def main() -> None:
    warnings.filterwarnings("ignore")
    roles, role_basis = find_roles()
    habitats, habitat_basis = find_habitats()
    badges, typical = find_badges()
    bits = [sum(1 << TAGS.index(tag) for tag in {role, *homes, *extra} if tag) for role, homes, extra in zip(roles, habitats, badges)]
    file = {"tags": TAGS, "of": bits, "role": role_basis, "habitat": habitat_basis, "typical": typical}
    (OUT / "CE-tags.json").write_text(json.dumps(file, separators=(",", ":")))

    whole = len(NAME)
    for what, basis in (("Role", role_basis), ("Habitat", habitat_basis)):
        itself, records, unknown = (basis.count(one) for one in (ITSELF, RECORDS, UNKNOWN))
        print(f"{what}: {1 - unknown / whole:.1%} known. Itself {itself}, group {whole - itself - records - unknown}, records {records}, unknown {unknown}")
    count = Counter(tag for tag in roles if tag) + Counter(tag for homes in habitats for tag in homes) + Counter(tag for extra in badges for tag in extra)
    print(", ".join(f"{tag} {count[tag]}" for tag in TAGS))
    print(f"{sum(bool(extra) for extra in badges)} species with a badge")
    for kingdom in ("Animalia", "Plantae", "Fungi"):
        inside = [index for index in range(whole) if group(index, 0) == kingdom]
        print(kingdom, len(inside), *(f"{what} {sum(basis[index] >= 0 for index in inside) / len(inside):.0%}" for what, basis in (("role", role_basis), ("habitat", habitat_basis))))
    lost = [name for index, name in enumerate(NAME) if group(index, 2) == "Aves" and not bird(name)]
    print("Birds without AVONET:", lost)


if __name__ == "__main__":
    main()
