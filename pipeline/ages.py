"""Step 6, a trial: look up when the groups on the map split.

Writes ages.json: for every split in tree.json, in the same nested order, its age in millions of years.
The ages come from the published dated trees that the Open Tree of Life collects. For two sister
groups, a dated tree with members of both tells the age of their last common ancestor, as long as
the two are sisters in it as well. The median over the studies is the result. A group cannot be
older than the one it is part of: where the studies say so, both get their mean, weighted by the
number of studies. Splits without a study are spread evenly between the dated ones above and below
them, as the program BLADJ does (Webb, Ackerly & Kembel 2008).
"""

import argparse
import json
import re
import tarfile
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median

from build import RANKS
from tree import ROOT, Taxa, find_nodes, read_tree, rows

# Dated trees outside of this range do not count in millions of years.
PLAUSIBLE = (2.5, 2500)
# This share of the pairs of members on both sides has to meet in one and the same ancestor.
PURE = 0.9


def read_newick(text: str) -> tuple[list[int], list[float], list[str]]:
    """Parent, length of the branch above and label for each node. Children come before their parents."""
    parent: list[int] = []
    length: list[float] = []
    label: list[str] = []
    levels: list[list[int]] = [[]]
    # A node is an optional list of children, a label and a length.
    for bracket, name, size in re.findall(r"([(),;])\s*([^(),;:\s]*)(?::([^(),;\s]+))?", "," + re.sub(r"\[[^\]]*\]", "", text)):
        children = levels.pop() if bracket == ")" else []
        if bracket == "(":
            levels.append([])
        if bracket in "(," and not name:
            continue
        if bracket == ";":
            break
        node = len(parent)
        parent.append(-1)
        length.append(float(size or 0))
        label.append(name)
        levels[-1].append(node)
        for child in children:
            parent[child] = node
    return parent, length, label


def settle(result: dict, trees: dict, group_above: dict[str, str]) -> None:
    """Makes the ages fall from the root to the tips and fills the gaps, in place."""
    splits: list[list] = []
    up: list[int] = []
    below: dict[str, int] = {}  # The split right above each taxon

    def collect(split: list, tree, above: int) -> None:
        own = len(splits)
        splits.append(split)
        up.append(above)
        for branch, part in zip(tree, split[2], strict=True):
            if isinstance(branch, int):
                below[str(branch)] = own
            else:
                collect(part, branch, own)

    def above(group: str) -> int:
        while group not in below:
            if group == str(ROOT):
                return -1
            group = group_above[group]
        return below[group]

    # The groups come with the large ones first, so the split above is there already.
    for group in sorted(trees, key=lambda group: 0 if group == str(ROOT) else len(lineage_of(group, group_above))):
        collect(result[group], trees[group], above(group))
    # Pools of splits that share one age, from the tips to the root
    pool = list(range(len(splits)))
    total = [(split[0] or 0) * split[1] for split in splits]
    weight = [split[1] for split in splits]

    def find(split: int) -> int:
        while pool[split] != split:
            split = pool[split]
        return split

    def dated_above(split: int) -> int:
        at = up[split]
        while at >= 0 and (find(at) == find(split) or not weight[find(at)]):
            at = up[at]
        return find(at) if at >= 0 else -1

    changed = True
    while changed:
        changed = False
        for split in range(len(splits)):
            own = find(split)
            if not weight[own]:
                continue
            other = dated_above(split)
            if other >= 0 and total[own] / weight[own] > total[other] / weight[other] + 1e-9:
                total[other] += total[own]
                weight[other] += weight[own]
                pool[own] = other
                changed = True
    age = [total[find(i)] / weight[find(i)] if splits[i][1] else None for i in range(len(splits))]
    children: defaultdict[int, list[int]] = defaultdict(list)
    for split, other in enumerate(up):
        children[other].append(split)

    def fill(split: int, floor: float) -> None:
        if age[split] is None:
            # The gentlest slope to a dated split below, or to the present
            slopes: list[float] = []
            open_splits = [(split, 1)]
            top = floor
            while open_splits:
                one, steps = open_splits.pop()
                for child in children[one]:
                    if age[child] is None:
                        open_splits.append((child, steps + 1))
                    else:
                        slopes.append((top - age[child]) / (steps + 1))
                if not children[one]:
                    slopes.append(top / (steps + 1))
            age[split] = top - min(slopes)
        for child in children[split]:
            fill(child, age[split])

    for root in children[-1]:
        fill(root, age[root] or max(a for a in age if a))
    for split, final in zip(splits, age, strict=True):
        split[0] = round(final, 1)


def lineage_of(group: str, group_above: dict[str, str]) -> list[str]:
    line = [group]
    while line[-1] in group_above:
        line.append(group_above[line[-1]])
    return line


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, default=Path("data"))
    parser.add_argument("--taxa", type=Path, default=Path("../apps/web/public/data/CE.json"))
    parser.add_argument("--tree", type=Path, default=Path("../apps/web/src/world/tree.json"))
    parser.add_argument("--out", type=Path, default=Path("../apps/web/src/world/ages.json"))
    options = parser.parse_args()

    taxa = Taxa(options.taxa)
    position = {taxa.id[taxon]: taxon for taxon in taxa.lineage}
    found = find_nodes(taxa, options.data / "ott3.7.3.tgz", read_tree(options.data / "opentree16.1_tree.tgz"))
    groups = {node: taxon for taxon, node in found.items() if RANKS[taxa.rank[taxon]] != "species"}
    above: dict[str, str] = {}
    with tarfile.open(options.data / "ott3.7.3.tgz") as archive:
        for uid, parent_uid, *_ in rows(archive, "/taxonomy.tsv"):
            above[f"ott{uid}"] = f"ott{parent_uid}"

    # The closest group on the map above each tip, and with it all groups above that one.
    home: dict[str, tuple[int, ...]] = {}

    def home_of(tip: str) -> tuple[int, ...]:
        if tip not in home:
            node = tip
            while node in above and node not in groups:
                node = above[node]
            home[tip] = tuple(taxa.lineage[groups[node]]) if node in groups else ()
        return home[tip]

    studies: dict[str, list] = defaultdict(list)
    for path in sorted((options.data / "tre").glob("*.tre")):
        parent, length, label = read_newick(path.read_text())
        if len(parent) < 3:
            continue
        height = [0.0] * len(parent)
        inner = set(parent)
        for node, up in enumerate(parent):
            if up >= 0:
                height[up] = max(height[up], height[node] + length[node])
        if not PLAUSIBLE[0] < max(height) < PLAUSIBLE[1]:
            continue
        tips = [(node, home_of(f"ott{name}")) for node, name in enumerate(label) if node not in inner and name]
        tips = [(node, line) for node, line in tips if line]
        by_group: defaultdict[int, list[int]] = defaultdict(list)
        for node, line in tips:
            for group in line:
                by_group[group].append(node)
        studies[path.stem.split("@")[0]].append((parent, height, by_group))
    print(f"{sum(map(len, studies.values()))} dated trees of {len(studies)} studies")

    def age_in(tree, sides: list[list[int]]) -> float | None:
        """The median age of the last common ancestor of two members on different sides."""
        parent, height, by_group = tree
        members = [[tip for group in side for tip in by_group.get(group, ())] for side in sides]
        if sum(bool(side) for side in members) < 2:
            return None
        count: defaultdict[int, Counter] = defaultdict(Counter)
        for i, side in enumerate(members):
            for tip in side:
                count[tip][i] += 1
        pairs: list[tuple[int, int, int]] = []
        for node in sorted_up(parent, count):
            up = parent[node]
            if up < 0:
                continue
            new = sum(count[up][i] * n for i in count[up] for j, n in count[node].items() if i != j)
            if new:
                pairs.append((up, node, new))
            count[up].update(count[node])
        # Only a tree in which the sides are sisters, or nearly so, tells when they split.
        at: Counter = Counter()
        for up, _, new in pairs:
            at[up] += new
        node, most = at.most_common(1)[0]
        return height[node] if most >= PURE * sum(at.values()) else None

    def sorted_up(parent, count):
        todo = set(count)
        for node in list(count):
            while parent[node] >= 0 and parent[node] not in todo:
                node = parent[node]
                todo.add(node)
        return sorted(todo)

    trees = json.loads(options.tree.read_text())
    known = missing = 0
    sources: Counter = Counter()

    def leaves(tree) -> list[int]:
        return [tree] if isinstance(tree, int) else [leaf for branch in tree for leaf in leaves(branch)]

    def date(tree):
        """[age, number of studies, branches...] for each split."""
        nonlocal known, missing
        if isinstance(tree, int):
            return None
        sides = [[position[leaf] for leaf in leaves(branch) if leaf in position] for branch in tree]
        ages = {}
        for study, dated in studies.items():
            all_ages = [age for age in (age_in(one, sides) for one in dated) if age]
            if all_ages:
                ages[study] = median(all_ages)
        sources.update(ages.keys())
        known, missing = known + bool(ages), missing + (not ages)
        return [round(median(ages.values()), 1) if ages else None, len(ages), [date(branch) for branch in tree]]

    result = {group: date(tree) for group, tree in trees.items()}
    settle(result, trees, {str(taxa.id[taxon]): str(taxa.id[line[-2]]) if len(line) > 1 else str(ROOT) for taxon, line in taxa.lineage.items()})
    options.out.write_text(json.dumps(result, separators=(",", ":")) + "\n")
    print(f"{known} splits dated, {missing} not, from {len(sources)} studies")


if __name__ == "__main__":
    main()
