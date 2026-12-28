import {
  memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import {
  ROOT, commonName, isSpecies, presentChildren, settle, shortName, speciesBelow, type AreaView, type Country,
} from "../data/country";
import { tilesOf, type Tile } from "../hex/FacetPhoto";
import { cellOf as gridAt } from "../hex/grid";
import { HexIcon, HexLock, HexText } from "../hex/HexShape";
import { useAtlas } from "../ui/atlas";
import { between, frame, middleOf, type Camera } from "./camera";
import { INK, drawRegion, drawWorld } from "./draw";
import { SHEET, STEPS, X, Y, cellAtGrid } from "./grid";
import { depthsAround, type Layout } from "./layout";
import { outlineOf } from "./outline";
import { FOUND, averagesOf, darknessOf, glowOf, groundOf, isNamed, patchesOf, regionsOf, tintsOf } from "./light";

interface Props {
  view: AreaView;
  layout: Layout;
  /** The group that fills the map. */
  focus: number;
  /** Unlocked taxa, as positions. */
  unlocked: ReadonlySet<number>;
  /** Found species at or below each taxon. */
  found: ReadonlyMap<number, number>;
  /** The region that is lit up. The buttons below the map can set it too. */
  pointed: number | null;
  onPoint: (taxon: number | null) => void;
  /** Opens a region: zooms in, or shows a card. */
  onOpen: (taxon: number) => void;
  /** Zooms out one level, after a click outside the open group. */
  onOut: () => void;
}

const ZOOM_MS = 700;
const WAVE_MS = 1100;
/** Pictures have at least this many pixels from the middle to a corner. In large orders they cover some hexagons around theirs. */
const PICTURE_FROM = 9;
/** Rings of facets in a picture, and pixels per ring. */
const LEAST_RINGS = 4;
const MOST_RINGS = 28;
const RING = 2.6;
/** Pictures that arrive within this time are drawn together. */
const GATHER_MS = 150;
/** Pictures of species that were not found load this many at a time. */
const AT_ONCE = 12;
/** Hexagons from this size on show the name of their species. */
const NAME_FROM = 34;
/** Regions need this radius in pixels for a name on the map. */
const LABEL_FROM = 22;
/** Small islands can be hit from this many pixels away. */
const FINGER = 14;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const density = () => Math.min(3, devicePixelRatio || 1);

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

/** The tree of life as a world. Every hexagon of land is one species, and every group is one region. */
export function World({ view, layout, focus, unlocked, found, pointed, onPoint, onOpen, onOut }: Props) {
  const { country, photos, language, t } = useAtlas();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const shown = useRef<Shot | null>(null);
  const pictures = useRef(new Map<string, Tile[] | null>());
  const [arrived, setArrived] = useState(0);
  const gathering = useRef(0);
  /** Pictures in view that are still to load, most important last. Only the test button leads to these. */
  const waiting = useRef<(() => Promise<void>)[]>([]);
  const loading = useRef(0);
  const [loaded, setLoaded] = useState(0);
  const [moving, setMoving] = useState(false);
  /** What points at the map. Null when a button below the map lights up the region. */
  const [by, setBy] = useState<"mouse" | "finger" | null>(null);
  const signpost = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  /** Moves the signpost without a new render, because this happens with every movement of the mouse. */
  const placeSignpost = () => {
    const { x, y } = pointer.current;
    if (!signpost.current) return;
    signpost.current.style.transform = `translate(${Math.min(width - 112, Math.max(112, x))}px, ${y}px)`;
    signpost.current.classList.toggle("below", y < 96);
  };
  useLayoutEffect(placeSignpost);

  const tints = useMemo(() => tintsOf(country, view, layout), [country, view, layout]);
  const averages = useMemo(() => averagesOf(country, layout, tints), [country, layout, tints]);
  const regions = useMemo(() => regionsOf(country, focus), [country, focus]);
  const glow = useMemo(() => glowOf(country, regions, unlocked), [country, regions, unlocked]);
  const patches = useMemo(() => patchesOf(country, regions, unlocked), [country, regions, unlocked]);
  const grounds = useMemo(() => {
    const { id, parent } = country.file.taxa;
    const all: ReturnType<typeof groundOf>[] = [];
    for (let taxon = 0; taxon < country.size; taxon++) {
      const above = parent[taxon]!;
      all.push(above === ROOT ? groundOf(id[taxon]!) : all[above]!);
    }
    return all;
  }, [country]);

  /** Once families are the regions on the map, finds show their picture. Higher up they are white dots. */
  const pictured = focus !== ROOT && country.file.taxa.rank[focus]! >= country.file.ranks.indexOf("order");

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
    const depth = depthsAround(regions.flatMap(({ cells }) => cells));
    return { branch, twig, depth, single: children.every((child) => isSpecies(country, child)), regions };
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
      const cell = size < LABEL_FROM || scene.single ? middle : clearSpot(layout, cells, middle, found, camera, height / width, scale, focus === ROOT ? TITLE : LABEL);
      return { taxon, x: width / 2 + (X[cell]! - camera.x) * scale, y: height / 2 + (Y[cell]! - camera.y) * scale, size };
    });
    // Species have equal hexagons with room for a name each. Groups differ in size, and the largest go first.
    if (scene.single) return all.filter(({ size }) => size >= NAME_FROM);
    return withoutOverlap(all.filter(({ size }) => size >= LABEL_FROM));
  }, [layout, scene, focus, found, camera, width, height]);

  useEffect(() => {
    if (!camera) return;
    const target = canvas.current!;
    const [wide, tall] = [Math.round(width * density()), Math.round(height * density())];
    if (target.width !== wide || target.height !== tall) [target.width, target.height] = [wide, tall];
    const pixels = width / 2 / camera.reach;

    const pictureSize = Math.max(1, PICTURE_FROM / pixels);
    const wanted = Math.max(LEAST_RINGS, Math.min(MOST_RINGS, Math.round((pictureSize * pixels) / RING)));
    const withPicture = pictured ? pickPictures(layout, glow, camera, height / width, pictureSize) : null;
    // Whatever is no longer in view does not have to load.
    waiting.current = [];
    const loadNext = () => {
      while (loading.current < AT_ONCE && waiting.current.length > 0) {
        loading.current++;
        void waiting.current.pop()!().finally(() => {
          loading.current--;
          loadNext();
        });
      }
    };
    const pictureOf = (species: number) => {
      if (!withPicture?.has(species)) return null;
      const key = `${species}/${wanted}`;
      const own = found.has(species);
      const load = () => {
        pictures.current.set(key, null);
        return tilesOf(country, photos, species, wanted, !own).then(
          (tiles) => {
            pictures.current.set(key, tiles);
            gathering.current ||= window.setTimeout(() => {
              gathering.current = 0;
              setArrived((count) => count + 1);
            }, GATHER_MS);
          },
          () => {},
        );
      };
      if (!pictures.current.has(key)) {
        if (own) void load();
        else waiting.current.push(load);
      }
      return pictures.current.get(key) ?? null;
    };

    const next: Shot = { canvas: document.createElement("canvas"), camera, glow };
    [next.canvas.width, next.canvas.height] = [wide, tall];
    drawWorld(next.canvas.getContext("2d")!, density(), { layout, camera, grounds, glow, patches, tints, averages, darkness: (group) => darknessOf(country, group), pictureSize, pictureOf, isFind: (species) => found.has(species), ...scene });
    loadNext();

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
  }, [country, photos, layout, scene, camera, glow, found, patches, tints, averages, grounds, pictured, width, height, loaded]);

  const outlines = useRef(new Map<number, Path2D>());
  useEffect(() => outlines.current.clear(), [country, view, layout]);

  useEffect(() => {
    const target = overlay.current!;
    const [wide, tall] = [Math.round(width * density()), Math.round(height * density())];
    if (target.width !== wide || target.height !== tall) [target.width, target.height] = [wide, tall];
    const context = target.getContext("2d")!;
    context.resetTransform();
    context.clearRect(0, 0, wide, tall);
    if (pointed === null || moving || !camera) return;
    let outline = outlines.current.get(pointed);
    if (!outline) {
      outline = new Path2D();
      for (const loop of outlineOf(new Set(speciesBelow(country, view, pointed).map((species) => layout.cellOf[species]!)))) {
        for (let i = 0; i < loop.length; i += 2) {
          if (i === 0) outline.moveTo(loop[0]!, loop[1]!);
          else outline.lineTo(loop[i]!, loop[i + 1]!);
        }
        outline.closePath();
      }
      outlines.current.set(pointed, outline);
    }
    drawRegion(context, density(), camera, outline);
  }, [country, view, layout, camera, pointed, moving, width, height]);

  /** The branch of the focus under the pointer, or the one next to it when the pointer is at sea. Land outside the focus does not react. */
  const regionAt = (event: { clientX: number; clientY: number }): number | null => {
    if (!camera) return null;
    const box = canvas.current!.getBoundingClientRect();
    const scale = (2 * camera.reach) / box.width;
    const x = camera.x + (event.clientX - box.left - box.width / 2) * scale;
    const y = camera.y + (event.clientY - box.top - box.height / 2) * scale;
    const { q, r } = gridAt(x, y);
    const start = cellAtGrid(q, r);
    if (start < 0) return null;
    return branchNear(layout, scene.branch, start, Math.round((FINGER * scale) / 1.6));
  };

  const point = (event: ReactPointerEvent) => {
    if (event.pointerType === "touch") return;
    const box = canvas.current!.getBoundingClientRect();
    pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    placeSignpost();
    setBy("mouse");
    onPoint(regionAt(event));
  };

  /** A click opens a region, and one outside the open group zooms out. A finger cannot hover, so its first tap shows the name and the second one opens. */
  const press = (event: PointerEvent) => {
    // The second half of a double click would hit whatever the zoom brings.
    const touch = event.pointerType === "touch";
    if (moving || (!touch && event.detail > 1)) return;
    const region = regionAt(event);
    if (region !== null && (!touch || region === pointed)) {
      setBy(null);
      onOpen(region);
      return;
    }
    if (region === null && focus !== ROOT) {
      setBy(null);
      onOut();
      return;
    }
    const box = canvas.current!.getBoundingClientRect();
    pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    setBy(touch ? "finger" : "mouse");
    onPoint(region);
  };

  return (
    <div className="world">
      <canvas
        ref={canvas}
        className={pointed !== null ? "pointing" : focus !== ROOT ? "leaving" : undefined}
        onPointerMove={point}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch") return;
          setBy(null);
          onPoint(null);
        }}
        onClick={(event) => press(event.nativeEvent as PointerEvent)}
      />
      <canvas ref={overlay} className="overlay" />
      <Names key={focus} labels={labels} focus={focus} unlocked={unlocked} />
      {pointed !== null && by && !moving && (
        <div ref={signpost} className="signpost" role="status">
          <b>
            {isNamed(country, unlocked, pointed) ? commonName(country, pointed, language)
              : isSpecies(country, pointed) ? t.world.unknownSpecies : t.world.lockedRegion}
          </b>
          <span>
            {t.ranks[country.file.taxa.rank[pointed]!]},{" "}
            {isSpecies(country, pointed)
              ? found.has(pointed) ? t.world.found : t.world.notFound
              : unlocked.has(pointed) ? t.speciesOutOf(found.get(pointed) ?? 0, view.species[pointed]!) : t.world.oneSpecies}
          </span>
          {by === "finger" && <span>{t.world.tapAgain}</span>}
        </div>
      )}
    </div>
  );
}

/** The names on the map. A locked region has a lock instead. They stay as they are while the pointer moves. */
const Names = memo(function Names({ labels, focus, unlocked }: { labels: Label[]; focus: number; unlocked: ReadonlySet<number> }) {
  const { country, language } = useAtlas();
  return (
    <div className="places" aria-hidden="true">
      {labels.map(({ taxon, x, y, size }) => {
        const species = isSpecies(country, taxon);
        const known = unlocked.has(taxon);
        const style = { left: x, top: y, "--size": `${size}px` } as CSSProperties;
        const name = shortName(commonName(country, taxon, language), language);
        let face: ReactNode;
        if (!isNamed(country, unlocked, taxon)) face = species ? <i>?</i> : <HexLock />;
        else if (species) face = <b>{name}</b>;
        else if (focus === ROOT) face = <HexText text={name.split(" & ")[0]!} rows={15} />;
        else face = <>{size > 34 && <HexIcon taxon={taxon} rows={15} />}<b>{name}</b></>;
        return (
          <div key={taxon} className={`${known ? "known" : "locked"} ${species ? "species" : focus === ROOT ? "continent" : ""}`} style={style}>
            {face}
          </div>
        );
      })}
    </div>
  );
});

/** The finds in view that show a picture. None covers another one, and those without room stay dots. */
export function pickPictures({ cellOf }: Layout, glow: Uint8Array, camera: Camera, aspect: number, size: number): Set<number> {
  const picked = new Set<number>();
  // Hexagons with a point at the top touch at this distance, measured across the closest pair of sides.
  const apart = Math.sqrt(3) * size * 0.99;
  const gap = (dx: number, dy: number) => Math.max(Math.abs(dx), Math.abs(dx) / 2 + (Math.abs(dy) * Math.sqrt(3)) / 2);
  const middles: [x: number, y: number][] = [];
  cellOf.forEach((cell, species) => {
    if (cell < 0 || glow[species] !== FOUND) return;
    const [x, y] = [X[cell]!, Y[cell]!];
    if (Math.abs(x - camera.x) > camera.reach + size || Math.abs(y - camera.y) > camera.reach * aspect + size) return;
    if (size > 1 && middles.some(([mx, my]) => gap(mx - x, my - y) < apart)) return;
    middles.push([x, y]);
    picked.add(species);
  });
  return picked;
}

/** The branch on a cell, or for a cell at sea the closest one within reach. `branch` holds the one of each cell, or -1. */
export function branchNear({ speciesAt }: Layout, branch: Int32Array, start: number, reach: number): number | null {
  if (speciesAt[start]! >= 0 && branch[start]! < 0) return null;
  const seen = new Set([start]);
  let edge = [start];
  for (let steps = 0; steps <= reach; steps++) {
    const near = edge.find((cell) => branch[cell]! >= 0);
    if (near !== undefined) return branch[near]!;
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
  found: ReadonlyMap<number, number>,
  camera: Camera,
  aspect: number,
  scale: number,
  [halfWidth, halfHeight]: readonly [number, number],
): number {
  const [wide, high] = [halfWidth / scale, halfHeight / scale];
  const inside = new Set(region);
  const finds = region.filter((cell) => found.has(speciesAt[cell]!));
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
