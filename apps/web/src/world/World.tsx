import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ROOT, speciesBelow, type AreaView } from "../data/country";
import type { Tile } from "../hex/FacetPhoto";
import { cellOf as gridAt } from "../hex/grid";
import { useApp } from "../ui/app";
import { frame, type Camera } from "./camera";
import { drawRegion, drawWorld } from "./draw";
import { cellAtGrid } from "./grid";
import { labelsOf } from "./labels";
import type { Layout } from "./layout";
import { averagesOf, darknessOf, glowOf, groundsOf, patchesOf, regionsOf, tintsOf } from "./light";
import { Names, Signpost } from "./Names";
import { outlineOf } from "./outline";
import { branchNear, pickPictures } from "./pick";
import { sceneOf } from "./scene";
import { transition, type Shot } from "./transition";
import { usePictures } from "./usePictures";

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

/** Pictures have at least this many pixels from the middle to a corner. In large orders they cover some hexagons around theirs. */
const PICTURE_FROM = 9;
/** Rings of facets in a picture, and pixels per ring. */
const LEAST_RINGS = 4;
const MOST_RINGS = 28;
const RING = 2.6;
/** Small islands can be hit from this many pixels away. */
const FINGER = 14;

const density = () => Math.min(3, devicePixelRatio || 1);

/** The tree of life as a world. Every hexagon of land is one species, and every group is one region. */
export function World({ view, layout, focus, unlocked, found, pointed, onPoint, onOpen, onOut }: Props) {
  const { country } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const shown = useRef<Shot | null>(null);
  const [moving, setMoving] = useState(false);
  const { pictureOf, forget, load, loaded } = usePictures(moving, found);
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
  const grounds = useMemo(() => groundsOf(country), [country]);

  /** Once families are the regions on the map, finds show their picture. Higher up they are white dots. */
  const pictured = focus !== ROOT && country.file.taxa.rank[focus]! >= country.file.ranks.indexOf("order");

  const scene = useMemo(() => sceneOf(country, view, layout, focus), [country, view, layout, focus]);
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

  const labels = useMemo(
    () => (camera ? labelsOf(scene, layout, focus, found, camera, width, height) : []),
    [scene, layout, focus, found, camera, width, height],
  );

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
    forget();
    // Each picture is asked for once, so that the surroundings of a zoom do not let it load again.
    const tiles = new Map<number, Tile[] | null>();
    const tilesFor = (species: number) => {
      if (!withPicture?.has(species)) return null;
      if (!tiles.has(species)) tiles.set(species, pictureOf(species, wanted));
      return tiles.get(species)!;
    };
    const drawn = (from: Camera, sharpness: number) => {
      const drawing = document.createElement("canvas");
      [drawing.width, drawing.height] = [Math.round(wide * sharpness), Math.round(tall * sharpness)];
      drawWorld(drawing.getContext("2d")!, density() * sharpness, from, {
        layout, camera, grounds, glow, patches, tints, averages, darkness: (group) => darknessOf(country, group), pictureSize,
        pictureOf: tilesFor, isFind: (species) => found.has(species), ...scene,
      });
      return drawing;
    };
    const next: Shot = { canvas: drawn(camera, 1), camera, glow, around: (from) => drawn(from, 0.5) };
    load();

    const draw = transition(target.getContext("2d")!, layout, shown.current, next);
    shown.current = next;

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
  }, [country, layout, scene, camera, glow, found, patches, tints, averages, grounds, pictured, pictureOf, forget, load, width, height, loaded]);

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
        <Signpost ref={signpost} taxon={pointed} view={view} unlocked={unlocked} found={found} finger={by === "finger"} />
      )}
    </div>
  );
}
