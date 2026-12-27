import { packEnclose, packSiblings } from "d3-hierarchy";
import {
  ROOT, isSpecies, lineage, presentChildren, settle, speciesBelow, speciesTotal, type AreaView, type Country,
} from "../data/country";

/** What the map shows: the inside of one taxon. Large taxa are spread over several pages. */
export interface Focus {
  taxon: number;
  page: number;
}

export interface Circle {
  key: string;
  /** Null for the circle that holds the smaller branches. */
  taxon: number | null;
  /** Branches inside the circle for the smaller ones, otherwise species. */
  count: number;
  /** Centre and radius, where the whole level is a circle of radius 1 around 0, 0. */
  x: number;
  y: number;
  r: number;
}

/** Never more circles than this at once. */
export const MOST = 8;
export const REST = "rest";

const SMALLEST = 0.62;
const GAP = 0.05;
const LARGEST_SHARE = 0.46;

/** Taxa with few species show them directly, without the ranks between. */
function membersOf(country: Country, view: AreaView, taxon: number): number[] {
  return speciesTotal(view, taxon) <= MOST ? speciesBelow(country, view, taxon) : presentChildren(country, view, taxon);
}

function pageStart(page: number): number {
  return page * (MOST - 1);
}

/** The same place, moved to the last page if the region has fewer branches than that. */
export function clampPage(country: Country, view: AreaView, { taxon, page }: Focus): Focus {
  const length = membersOf(country, view, taxon).length;
  let last = 0;
  while (length - pageStart(last) > MOST) last++;
  return { taxon, page: Math.min(page, last) };
}

/** The page of `taxon` that shows the branch towards `descendant`. */
export function pageTowards(country: Country, view: AreaView, taxon: number, descendant: number): number {
  const path = new Set(lineage(country, descendant));
  const members = membersOf(country, view, taxon);
  const at = members.findIndex((member) => path.has(member));
  if (at < 0) return 0;
  let page = 0;
  while (members.length - pageStart(page) > MOST && at >= pageStart(page + 1)) page++;
  return page;
}

/** The branches shown on their own, and the smaller ones that share one place. */
export function branchesOf(country: Country, view: AreaView, { taxon, page }: Focus) {
  const members = membersOf(country, view, taxon).slice(pageStart(page));
  const own = members.length > MOST ? MOST - 1 : members.length;
  return { shown: members.slice(0, own), rest: members.slice(own) };
}

export function circlesOf(country: Country, view: AreaView, focus: Focus): Circle[] {
  const { shown, rest: { length: rest } } = branchesOf(country, view, focus);
  // A species is as large as it is common, and a branch as large as it is rich in species.
  const size = (member: number) => (isSpecies(country, member) ? view.records[member]! : view.species[member]!);
  const largest = Math.max(1, ...shown.map(size));
  const circles: Circle[] = shown.map((member) => ({
    key: String(member),
    taxon: member,
    count: view.species[member]!,
    x: 0,
    y: 0,
    r: Math.max(SMALLEST, (size(member) / largest) ** 0.3) + GAP,
  }));
  if (rest > 0) circles.push({ key: REST, taxon: null, count: rest, x: 0, y: 0, r: SMALLEST + GAP });
  if (circles.length === 0) return circles;

  packSiblings(circles);
  const outline = packEnclose(circles);
  const scale = Math.min(0.95 / outline.r, LARGEST_SHARE / Math.max(...circles.map(({ r }) => r)));
  return circles.map((circle) => ({
    ...circle,
    x: (circle.x - outline.x) * scale,
    y: (circle.y - outline.y) * scale,
    r: (circle.r - GAP) * scale,
  }));
}

/** What a circle holds when you zoom into it, or null for a species. */
export function inside(country: Country, view: AreaView, focus: Focus, circle: Circle): Focus | null {
  if (circle.taxon === null) return { taxon: focus.taxon, page: focus.page + 1 };
  if (isSpecies(country, circle.taxon)) return null;
  return { taxon: settle(country, view, circle.taxon), page: 0 };
}

/** The circle of `outer` that contains `inner`, if there is one. */
export function circleTowards(country: Country, view: AreaView, outer: Focus, inner: Focus): Circle | null {
  const circles = circlesOf(country, view, outer);
  const rest = circles.find(({ key }) => key === REST) ?? null;
  if (inner.taxon === outer.taxon) return inner.page > outer.page ? rest : null;
  const path = new Set(lineage(country, inner.taxon));
  if (outer.taxon !== ROOT && !path.has(outer.taxon)) return null;
  const direct = circles.find(({ taxon }) => taxon !== null && path.has(taxon));
  if (direct) return direct;
  return pageTowards(country, view, outer.taxon, inner.taxon) > outer.page ? rest : null;
}

/** One step out: the previous page, or the closest rank above that offers a choice. */
export function outside(country: Country, view: AreaView, { taxon, page }: Focus): Focus | null {
  if (page > 0) return { taxon, page: page - 1 };
  if (taxon === ROOT) return null;
  const above = [ROOT, ...lineage(country, taxon).slice(0, -1)].reverse();
  const next = above.find((step) => presentChildren(country, view, step).length > 1) ?? ROOT;
  return { taxon: next, page: pageTowards(country, view, next, taxon) };
}

/** How many steps in from all life. It sets the shade of a circle. */
export function depthOf(country: Country, view: AreaView, { taxon, page }: Focus): number {
  if (taxon === ROOT) return page;
  const above = [ROOT, ...lineage(country, taxon).slice(0, -1)];
  return page + above.filter((step) => presentChildren(country, view, step).length > 1).length;
}
