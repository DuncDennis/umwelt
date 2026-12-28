"""Step 5: look up how the groups on the map are related.

Writes tree.json for the web app, where scripts/world.mjs cuts the map along it. For every
group from all life down to the orders it holds the evolutionary tree of the groups directly
in it, as nested lists of iNaturalist taxon ids. A list of more than two is a split that
nobody has resolved yet.

The tree is the synthetic tree of the Open Tree of Life. Its taxonomy has no iNaturalist ids,
so species are found by name. Where a group of iNaturalist is not a single branch of the tree,
it stands where most of its species are.
"""

import argparse
import json
import re
import tarfile
from collections import Counter, defaultdict
from collections.abc import Iterator
from pathlib import Path

from build import KINGDOMS, RANKS

ROOT = -1
# The kingdoms in the Open Tree Taxonomy: Metazoa, Chloroplastida and Fungi.
SAME_KINGDOM = dict(zip(KINGDOMS, ("ott691846", "ott361838", "ott352914"), strict=True))
# Groups of this rank and above are arranged by the tree. Below, the map follows the taxonomy alone.
LAST_ARRANGED = RANKS.index("order")

type Tree = int | list["Tree"]


def rows(archive: tarfile.TarFile, name: str) -> Iterator[list[str]]:
    member = next(entry for entry in archive if entry.name.endswith(name))
    lines = archive.extractfile(member)
    next(lines)
    for line in lines:
        yield line.decode().split("\t|\t")


def read_tree(path: Path) -> dict[str, str]:
    """The node above each node of the synthetic tree."""
    with tarfile.open(path) as archive:
        member = next(entry for entry in archive if entry.name.endswith("/labelled_supertree.tre"))
        newick = archive.extractfile(member).read().decode()
    above: dict[str, str] = {}
    levels: list[list[str]] = [[]]
    closed: list[str] = []
    for token in re.findall(r"[(),;]|[^(),;\s]+", newick):
        if token == "(":
            levels.append([])
        elif token == ")":
            closed = levels.pop()
        elif token not in ",;":
            above.update(dict.fromkeys(closed, token))
            levels[-1].append(token)
            closed = []
    return above


def path_up(above: dict[str, str], node: str) -> list[str]:
    path = [node]
    while path[-1] in above:
        path.append(above[path[-1]])
    return path


class Taxa:
    """The taxa of CE.json that are on the map."""

    def __init__(self, path: Path):
        columns = json.loads(path.read_text())["taxa"]
        self.id, self.parent, self.rank, self.name = (columns[key] for key in ("id", "parent", "rank", "name"))
        self.lineage: dict[int, list[int]] = {}
        for taxon, parent in enumerate(self.parent):
            if parent in self.lineage or (parent == ROOT and self.id[taxon] in KINGDOMS):
                self.lineage[taxon] = [*self.lineage.get(parent, []), taxon]
        self.species = [taxon for taxon in self.lineage if RANKS[self.rank[taxon]] == "species"]


def find_nodes(taxa: Taxa, taxonomy: Path, above: dict[str, str]) -> dict[int, str]:
    """The node of the synthetic tree for each taxon that has one."""
    wanted = {taxa.name[taxon] for taxon in taxa.lineage}
    parent: dict[str, str] = {}
    known: dict[str, str] = {}
    named: defaultdict[str, list[str]] = defaultdict(list)
    renamed: defaultdict[str, list[str]] = defaultdict(list)
    with tarfile.open(taxonomy) as archive:
        for uid, parent_uid, name, *_ in rows(archive, "/taxonomy.tsv"):
            parent[f"ott{uid}"] = f"ott{parent_uid}"
            if name in wanted:
                known[f"ott{uid}"] = name
                named[name].append(f"ott{uid}")
    with tarfile.open(taxonomy) as archive:
        for name, uid, *_ in rows(archive, "/synonyms.tsv"):
            if name in wanted:
                renamed[name].append(f"ott{uid}")

    found: dict[int, str] = {}
    for taxon, lineage in taxa.lineage.items():
        groups = {taxa.name[step] for step in lineage}
        kingdom = SAME_KINGDOM[taxa.id[lineage[0]]]
        for candidates in (named[taxa.name[taxon]], renamed[taxa.name[taxon]]):
            # The same name can belong to an animal and a plant. More shared groups make the better match.
            shared = {}
            for node in candidates:
                line = path_up(parent, node)
                if node in above and kingdom in line:
                    shared[node] = sum(known.get(step) in groups for step in line)
            if shared:
                found[taxon] = max(shared, key=shared.get)
                break
    return found


def core(members: list[str], paths: dict[str, list[str]]) -> str:
    """The node that is reached from the root by always following the branch with most members."""
    weight = Counter(node for leaf in members for node in paths[leaf])
    return max(members, key=lambda leaf: ([weight[node] for node in reversed(paths[leaf])], leaf))


def relate(leaves: dict[int, str], paths: dict[str, list[str]]) -> Tree:
    """The tree of a few taxa that have one leaf each."""
    lines = {taxon: paths[leaf][::-1] for taxon, leaf in leaves.items()}

    def build(taxa: list[int], depth: int) -> Tree:
        if len(taxa) == 1:
            return taxa[0]
        while True:
            parts: defaultdict[str | int, list[int]] = defaultdict(list)
            for taxon in taxa:
                line = lines[taxon]
                parts[line[depth] if depth < len(line) else taxon].append(taxon)
            depth += 1
            if len(parts) > 1:
                return [build(part, depth) for part in parts.values()]

    return build(list(leaves), 0)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, default=Path("data"))
    parser.add_argument("--taxa", type=Path, default=Path("../apps/web/public/data/CE.json"))
    parser.add_argument("--out", type=Path, default=Path("../apps/web/src/world/tree.json"))
    options = parser.parse_args()

    taxa = Taxa(options.taxa)
    above = read_tree(options.data / "opentree16.1_tree.tgz")
    found = find_nodes(taxa, options.data / "ott3.7.3.tgz", above)
    print(f"{sum(species in found for species in taxa.species):,} of {len(taxa.species):,} species are in the tree")

    members: defaultdict[int, list[str]] = defaultdict(list)
    # From the species up. A group without any species in the tree stands where the group itself is.
    for taxon in reversed(taxa.lineage):
        if taxon in found and not members[taxon]:
            members[taxon].append(found[taxon])
        if taxa.parent[taxon] != ROOT:
            members[taxa.parent[taxon]] += members[taxon]
    paths = {node: path_up(above, node) for node in set(found.values())}
    groups: defaultdict[int, list[int]] = defaultdict(list)
    for taxon in taxa.lineage:
        if RANKS[taxa.rank[taxon]] != "species":
            groups[taxa.parent[taxon]].append(taxon)

    trees: dict[int, Tree] = {}
    unknown: list[str] = []
    for group, children in groups.items():
        if len(children) < 2 or (group != ROOT and taxa.rank[group] > LAST_ARRANGED):
            continue
        leaves = {taxa.id[child]: core(members[child], paths) for child in children if members[child]}
        missing = [child for child in children if not members[child]]
        unknown += [taxa.name[child] for child in missing]
        tree = relate(leaves, paths) if leaves else []
        # Groups that the tree does not have hang on the group above, beside everything else in it.
        if missing:
            tree = [tree, *(taxa.id[child] for child in missing)] if tree else [taxa.id[child] for child in missing]
        trees[ROOT if group == ROOT else taxa.id[group]] = tree
    options.out.write_text(json.dumps(trees, separators=(",", ":")) + "\n")
    print(f"{len(trees)} groups arranged. Not in the tree: {', '.join(sorted(unknown)) or 'none'}")


if __name__ == "__main__":
    main()
