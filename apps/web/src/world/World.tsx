import {
  useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import {
  ROOT, commonName, isSpecies, lineage, presentChildren, settle, shortName, speciesBelow, type AreaView, type Country,
} from "../data/country";
import { tilesOf, type Tile } from "../hex/FacetPhoto";
import { cellOf as gridAt } from "../hex/grid";
import { HexIcon, HexText } from "../hex/HexShape";
import { useAtlas } from "../ui/atlas";
import { between, frame, middleOf, type Camera } from "./camera";
import { INK, drawFrame, drawRegion, drawWorld } from "./draw";
import { SHEET, STEPS, X, Y, cellAtGrid } from "./grid";
import type { Layout } from "./layout";
import { FOUND, glowOf, groundOf, huesOf } from "./light";

interface Props {
  view: AreaView;
  layout: Layout;
  /** The group that fills the map. */
  focus: number;
  /** Unlocked taxa, as positions. */
  unlocked: ReadonlySet<number>;
  /** Found species at or below each taxon. */
  found: ReadonlyMap<number, number>;
  /** Found species, the newest first. Where pictures would overlap, the newer one shows. */
  newest: readonly number[];
  /** The region that is lit up. The buttons below the map can set it too. */
  pointed: number | null;
  onPoint: (taxon: number | null) => void;
  /** Opens a region: zooms in, or shows a card. */
  onOpen: (taxon: number) => void;
}

const ZOOM_MS = 700;
const WAVE_MS = 1100;
/** Hexagons from this size on, in pixels from the middle to a corner, hold the picture of their species. */
const PICTURE_FROM = 10;
/** From afar, some finds show a larger picture. It has this size, which depends on the width of the map. */
const pictureSize = (width: number) => Math.min(19, Math.max(14, width / 30));
/** Rings of facets in a picture, and pixels per ring. */
const LEAST_RINGS = 5;
const MOST_RINGS = 28;
const RING = 2.6;
/** Pictures that arrive within this time are drawn together. */
const GATHER_MS = 150;
/** Hexagons from this size on show the name of their species. */
const NAME_FROM = 34;
/** Regions need this radius in pixels for a name on the map. */
const LABEL_FROM = 22;
/** Small islands can be hit from this many pixels away. */
const FINGER = 14;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const density = () => Math.min(3, devicePixelRatio || 1);

/** A picture of a found species. From afar it is larger than the hexagon of the species. */
export interface Badge {
  species: number;
  cell: number;
  /** Distance from the middle to a corner, with 1 for a hexagon of the map. */
  size: number;
}

/** A finished drawing of one part of the world. */
interface Shot {
  canvas: HTMLCanvasElement;
  camera: Camera;
  glow: Uint8Array;
}

interface Label {
  taxon: number;
  /** Position on the map in pixels. */
  x: number;
  y: number;
  /** Radius of the region in pixels. */
  size: number;
}

/** The region that a species belongs to, seen from a group: a branch of the group, or of the first one around both. */
export function regionOf(country: Country, focus: number, species: number): number {
  const path = lineage(country, species);
  const inside = new Set(lineage(country, focus));
  return path.find((taxon) => !inside.has(taxon)) ?? species;
}

/** The tree of life as a world. Every hexagon of land is one species, and every group is one region. */
export function World({ view, layout, focus, unlocked, found, newest, pointed, onPoint, onOpen }: Props) {
  const { country, photos, language, t } = useAtlas();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const shown = useRef<Shot | null>(null);
  const pictures = useRef(new Map<string, Tile[] | null>());
  const [arrived, setArrived] = useState(0);
  const gathering = useRef(0);
  const [loaded, setLoaded] = useState(0);
  const [moving, setMoving] = useState(false);
  /** Where the pointer is, and whether it is a finger. Null when a button below the map lights up the region. */
  const [pointer, setPointer] = useState<{ x: number; y: number; touch: boolean } | null>(null);

  const hues = useMemo(() => huesOf(country, view), [country, view]);
  const glow = useMemo(() => glowOf(country, unlocked), [country, unlocked]);
  const grounds = useMemo(() => {
    const { id, parent } = country.file.taxa;
    const all: ReturnType<typeof groundOf>[] = [];
    for (let taxon = 0; taxon < country.size; taxon++) {
      const above = parent[taxon]!;
      all.push(above === ROOT ? groundOf(id[taxon]!) : all[above]!);
    }
    return all;
  }, [country]);

  /** The branches of the focus and their cells. */
  const scene = useMemo(() => {
    const branch = new Int32Array(SHEET).fill(-1);
    const twig = new Int32Array(SHEET).fill(-1);
    const children = presentChildren(country, view, focus);
    const regions = children.map((child) => {
      const cells = speciesBelow(country, view, child).map((species) => layout.cellOf[species]!);
      for (const cell of cells) branch[cell] = child;
      const inner = settle(country, view, child);
      if (!isSpecies(country, inner)) {
        for (const grandchild of presentChildren(country, view, inner)) {
          for (const species of speciesBelow(country, view, grandchild)) twig[layout.cellOf[species]!] = grandchild;
        }
      }
      return { taxon: child, cells };
    });
    return { branch, twig, single: children.every((child) => isSpecies(country, child)), regions };
  }, [country, view, layout, focus]);

  const camera = useMemo(
    () => (width === 0 ? null : frame(scene.regions.flatMap(({ cells }) => cells), height / width)),
    [scene, width, height],
  );

  useLayoutEffect(() => {
    const target = canvas.current!;
    const measure = () => setSize({ width: target.clientWidth, height: target.clientHeight });
    const resized = new ResizeObserver(measure);
    resized.observe(target);
    measure();
    return () => resized.disconnect();
  }, []);

  // A new drawing would cut a zoom short, so pictures that arrive meanwhile wait for its end.
  useEffect(() => {
    if (!moving) setLoaded(arrived);
  }, [moving, arrived]);
  useEffect(() => () => clearTimeout(gathering.current), []);

  const labels = useMemo(() => {
    if (!camera) return [];
    const scale = width / 2 / camera.reach;
    const all = scene.regions.map(({ taxon, cells }): Label => {
      const size = Math.sqrt((cells.length * 2.6) / Math.PI) * scale;
      const middle = middleOf(cells);
      const cell = size < LABEL_FROM || scene.single ? middle : clearSpot(layout, cells, middle, glow, camera, height / width, scale, focus === ROOT ? TITLE : LABEL);
      return { taxon, x: width / 2 + (X[cell]! - camera.x) * scale, y: height / 2 + (Y[cell]! - camera.y) * scale, size };
    });
    // Species have equal hexagons with room for a name each. Groups differ in size, and the largest go first.
    if (scene.single) return all.filter(({ size }) => size >= NAME_FROM);
    return withoutOverlap(all.filter(({ size }) => size >= LABEL_FROM));
  }, [layout, scene, focus, glow, camera, width, height]);

  const badges = useMemo(() => {
    if (!camera) return [];
    const scale = width / 2 / camera.reach;
    if (scale >= PICTURE_FROM) return badgesFor(layout, newest, glow, camera, height / width, 1, []);
    const [halfWidth, halfHeight] = focus === ROOT ? [1.25 * TITLE[0], TITLE[1]] : LABEL;
    const names = labels.map(({ x, y }) => ({
      x: camera.x + (x - width / 2) / scale, y: camera.y + (y - height / 2) / scale,
      halfWidth: halfWidth / scale, halfHeight: halfHeight / scale,
    }));
    return badgesFor(layout, newest, glow, camera, height / width, pictureSize(width) / scale, names);
  }, [layout, newest, glow, camera, labels, focus, width, height]);

  useEffect(() => {
    if (!camera) return;
    const target = canvas.current!;
    const [wide, tall] = [Math.round(width * density()), Math.round(height * density())];
    if (target.width !== wide || target.height !== tall) [target.width, target.height] = [wide, tall];
    const pixels = width / 2 / camera.reach;

    const pictureOf = ({ species, size }: Badge) => {
      const wanted = Math.max(LEAST_RINGS, Math.min(MOST_RINGS, Math.round((size * pixels) / RING)));
      const key = `${species}/${wanted}`;
      if (!pictures.current.has(key)) {
        pictures.current.set(key, null);
        tilesOf(country, photos, species, wanted).then(
          (tiles) => {
            pictures.current.set(key, tiles);
            gathering.current ||= window.setTimeout(() => {
              gathering.current = 0;
              setArrived((count) => count + 1);
            }, GATHER_MS);
          },
          () => {},
        );
      }
      return pictures.current.get(key) ?? null;
    };

    const next: Shot = { canvas: document.createElement("canvas"), camera, glow };
    [next.canvas.width, next.canvas.height] = [wide, tall];
    drawWorld(next.canvas.getContext("2d")!, density(), { layout, camera, grounds, glow, hues, badges, pictureOf, ...scene });

    const last = shown.current;
    shown.current = next;
    const same = last !== null && last.camera.x === camera.x && last.camera.y === camera.y && last.camera.reach === camera.reach;
    const fresh = same ? layout.cellOf.findIndex((cell, taxon) => cell >= 0 && glow[taxon] === FOUND && last.glow[taxon] !== FOUND) : -1;
    const length = last === null || calm() ? 0 : !same ? ZOOM_MS : fresh >= 0 ? WAVE_MS : 0;
    const context = target.getContext("2d")!;

    /** Draws a finished part of the world as seen from another camera. */
    const place = (shot: Shot, from: Camera) => {
      const scale = wide / 2 / from.reach;
      const half = shot.camera.reach * scale;
      const [x, y] = [wide / 2 + (shot.camera.x - from.x) * scale, tall / 2 + (shot.camera.y - from.y) * scale];
      context.drawImage(shot.canvas, x - half, y - (half * tall) / wide, 2 * half, (2 * half * tall) / wide);
    };

    const draw = (time: number) => {
      const done = length === 0 ? 1 : Math.min(1, time / length);
      context.globalAlpha = 1;
      context.fillStyle = INK;
      context.fillRect(0, 0, wide, tall);
      if (done === 1) {
        place(next, camera);
      } else if (!same) {
        const share = ease(done);
        const now = between(last!.camera, camera, share);
        // The wider drawing stays underneath, so that nothing is missing at the edge.
        const inward = camera.reach < last!.camera.reach;
        place(inward ? last! : next, now);
        context.globalAlpha = inward ? share : 1 - share;
        place(inward ? next : last!, now);
      } else {
        // The light of a new find spreads from its hexagon.
        place(last!, camera);
        const cell = layout.cellOf[fresh]!;
        const scale = wide / 2 / camera.reach;
        context.save();
        context.beginPath();
        context.arc(
          wide / 2 + (X[cell]! - camera.x) * scale, tall / 2 + (Y[cell]! - camera.y) * scale,
          done ** 1.6 * Math.hypot(wide, tall), 0, 7,
        );
        context.clip();
        place(next, camera);
        context.restore();
      }
      return done < 1;
    };

    let started = 0;
    let running = 0;
    const loop = (now: number) => {
      started ||= now;
      const more = draw(now - started);
      if (more) running = requestAnimationFrame(loop);
      setMoving(more);
    };
    running = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(running);
  }, [country, photos, layout, scene, camera, glow, hues, grounds, badges, width, height, loaded]);

  useEffect(() => {
    const target = overlay.current!;
    [target.width, target.height] = [Math.round(width * density()), Math.round(height * density())];
    if (pointed === null || moving || !camera) return;
    const badge = badges.find(({ species }) => species === pointed);
    if (badge) return drawFrame(target.getContext("2d")!, density(), camera, badge);
    const region = new Set(speciesBelow(country, view, pointed).map((species) => layout.cellOf[species]!));
    drawRegion(target.getContext("2d")!, density(), camera, region);
  }, [country, view, layout, camera, badges, pointed, moving, width, height]);

  /** The species whose picture is under the pointer, else the region there, or next to it when the pointer is at sea. */
  const regionAt = (event: { clientX: number; clientY: number }): number | null => {
    if (!camera) return null;
    const box = canvas.current!.getBoundingClientRect();
    const scale = (2 * camera.reach) / box.width;
    const x = camera.x + (event.clientX - box.left - box.width / 2) * scale;
    const y = camera.y + (event.clientY - box.top - box.height / 2) * scale;
    const badge = badges.find(({ cell, size }) => Math.hypot(X[cell]! - x, Y[cell]! - y) < size * 0.93);
    if (badge) return badge.species;
    const { q, r } = gridAt(x, y);
    const start = cellAtGrid(q, r);
    if (start < 0) return null;
    const cell = nearestLand(layout, start, Math.round((FINGER * scale) / 1.6));
    return cell === null ? null : regionOf(country, focus, layout.speciesAt[cell]!);
  };

  const point = (event: ReactPointerEvent) => {
    if (event.pointerType === "touch") return;
    const box = canvas.current!.getBoundingClientRect();
    setPointer({ x: event.clientX - box.left, y: event.clientY - box.top, touch: false });
    onPoint(regionAt(event));
  };

  /** A click opens a region. A finger cannot hover, so its first tap shows the name and the second one opens. */
  const press = (event: PointerEvent) => {
    const region = regionAt(event);
    const touch = event.pointerType === "touch";
    if (region !== null && (!touch || region === pointed)) {
      setPointer(null);
      onOpen(region);
      return;
    }
    const box = canvas.current!.getBoundingClientRect();
    setPointer({ x: event.clientX - box.left, y: event.clientY - box.top, touch });
    onPoint(region);
  };

  return (
    <div className="world">
      <canvas
        ref={canvas}
        className={pointed === null ? undefined : "pointing"}
        onPointerMove={point}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch") return;
          setPointer(null);
          onPoint(null);
        }}
        onClick={(event) => press(event.nativeEvent as PointerEvent)}
      />
      <canvas ref={overlay} className="overlay" />
      <div className="places" key={focus} aria-hidden="true">
        {labels.map(({ taxon, x, y, size }) => {
          const species = isSpecies(country, taxon);
          const known = unlocked.has(taxon);
          const style = { left: x, top: y, "--size": `${size}px` } as CSSProperties;
          const name = shortName(commonName(country, taxon, language), language);
          let face: ReactNode = <b>{name}</b>;
          if (species) face = known ? face : <i>?</i>;
          else if (focus === ROOT) face = <HexText text={name.split(" & ")[0]!} rows={15} />;
          else face = <>{size > 34 && <HexIcon taxon={taxon} rows={15} />}{face}</>;
          return (
            <div key={taxon} className={`${known ? "known" : "locked"} ${species ? "species" : focus === ROOT ? "continent" : ""}`} style={style}>
              {face}
            </div>
          );
        })}
      </div>
      {pointed !== null && pointer && !moving && (
        <div
          className={`signpost ${pointer.y < 96 ? "below" : ""}`}
          style={{ left: Math.min(width - 112, Math.max(112, pointer.x)), top: pointer.y }}
          role="status"
        >
          <b>{commonName(country, pointed, language)}</b>
          <span>
            {t.ranks[country.file.taxa.rank[pointed]!]},{" "}
            {isSpecies(country, pointed)
              ? unlocked.has(pointed) ? t.world.found : t.world.notFound
              : t.speciesOutOf(found.get(pointed) ?? 0, view.species[pointed]!)}
          </span>
          {pointer.touch && <span>{t.world.tapAgain}</span>}
        </div>
      )}
    </div>
  );
}

interface Box {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}

/** Chooses the finds that show a picture, so that none covers another one or a name. The others stay small dots. */
export function badgesFor(
  { cellOf }: Layout,
  newest: readonly number[],
  glow: Uint8Array,
  camera: Camera,
  aspect: number,
  size: number,
  names: readonly Box[],
): Badge[] {
  const badges: Badge[] = [];
  // Hexagons with a point at the top touch at this distance, measured across the closest pair of sides.
  const apart = Math.sqrt(3) * size * 0.99;
  const gap = (dx: number, dy: number) => Math.max(Math.abs(dx), Math.abs(dx) / 2 + (Math.abs(dy) * Math.sqrt(3)) / 2);
  for (const species of newest) {
    const cell = cellOf[species]!;
    if (cell < 0 || glow[species] !== FOUND) continue;
    const [x, y] = [X[cell]!, Y[cell]!];
    if (Math.abs(x - camera.x) > camera.reach + size || Math.abs(y - camera.y) > camera.reach * aspect + size) continue;
    if (names.some((box) => Math.abs(x - box.x) < box.halfWidth + size * 0.8 && Math.abs(y - box.y) < box.halfHeight + size * 0.8)) continue;
    if (badges.some((other) => gap(X[other.cell]! - x, Y[other.cell]! - y) < apart)) continue;
    badges.push({ species, cell, size });
  }
  return badges;
}

function nearestLand({ speciesAt }: Layout, start: number, reach: number): number | null {
  const seen = new Set([start]);
  let edge = [start];
  for (let steps = 0; steps <= reach; steps++) {
    const land = edge.find((cell) => speciesAt[cell]! >= 0);
    if (land !== undefined) return land;
    const next: number[] = [];
    for (const cell of edge) {
      for (const step of STEPS) {
        const beside = cell + step;
        if (seen.has(beside)) continue;
        seen.add(beside);
        next.push(beside);
      }
    }
    edge = next;
  }
  return null;
}

/** Half the width and height of a usual label and of the name of a continent, in pixels. */
const LABEL = [46, 28] as const;
const TITLE = [72, 18] as const;

/** The cell for a label: close to the middle of the region, but off the finds and off the border. */
function clearSpot(
  { speciesAt }: Layout,
  region: readonly number[],
  middle: number,
  glow: Uint8Array,
  camera: Camera,
  aspect: number,
  scale: number,
  [halfWidth, halfHeight]: readonly [number, number],
): number {
  const [wide, high] = [halfWidth / scale, halfHeight / scale];
  const inside = new Set(region);
  const finds = region.filter((cell) => glow[speciesAt[cell]!] === FOUND);
  const cost = (cell: number) => {
    const [x, y] = [X[cell]!, Y[cell]!];
    let price = 20 * finds.filter((find) => Math.abs(X[find]! - x) < wide && Math.abs(Y[find]! - y) < high).length;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const [cx, cy] = [x + dx * wide, y + dy * high];
      const { q, r } = gridAt(cx, cy);
      // A name that crosses a border is a small flaw, but one that is cut off at the edge of the map is useless.
      if (Math.abs(cx - camera.x) > camera.reach || Math.abs(cy - camera.y) > camera.reach * aspect) price += 400;
      else if (!inside.has(cellAtGrid(q, r))) price += 45;
    }
    return Math.hypot(x - X[middle]!, y - Y[middle]!) * scale + price;
  };
  const step = Math.ceil(region.length / 200);
  let best = middle;
  let least = cost(middle);
  for (let i = 0; i < region.length; i += step) {
    const price = cost(region[i]!);
    if (price < least) [best, least] = [region[i]!, price];
  }
  return best;
}

/** Keeps the labels of the largest regions and drops those that would cover them. */
function withoutOverlap(labels: Label[]): Label[] {
  const kept: Label[] = [];
  for (const label of labels.sort((a, b) => b.size - a.size)) {
    if (kept.every(({ x, y }) => Math.abs(x - label.x) > 100 || Math.abs(y - label.y) > 52)) kept.push(label);
  }
  return kept;
}
