import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ROOT, lineage, speciesBelow, tierOf, type AreaView } from "../data/country";
import { frameTiles } from "../hex/FacetPhoto";
import { cellOf as gridAt } from "../hex/grid";
import { useApp } from "../ui/app";
import { frame, type Camera } from "./camera";
import { drawRegion, drawWorld } from "./draw";
import { X, Y, cellAtGrid } from "./grid";
import { labelsOf, spotsOf } from "./labels";
import type { Layout } from "./layout";
import { OUTSIDE, averagesOf, darknessOf, glowOf, groundsOf, isNamed, patchesOf, regionsOf, tintsOf } from "./light";
import { Names, Signpost } from "./Names";
import { outlineOf } from "./outline";
import { branchNear, pickPictures } from "./pick";
import { sceneOf } from "./scene";
import { tapOn } from "./tap";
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
  /** A taxon to light up once, or the branch of the open group that it is in. */
  sought: { taxon: number } | null;
  /** Opens a region: zooms in, or shows a card. */
  onOpen: (taxon: number) => void;
  /** Zooms out one level, after a click outside the open group. */
  onOut: () => void;
}

/** A card points at the species that it asked to show. For a finger that counts as its first tap. */
type Pointing = "mouse" | "finger" | "card";

/** Pictures have at least this many pixels from the middle to a corner. In large orders they cover some hexagons around theirs. */
const PICTURE_FROM = 9;
/** Rings of facets in a picture, and pixels per ring. */
const LEAST_RINGS = 4;
const MOST_RINGS = 28;
const RING = 2.6;
/** A single hexagon smaller than this many pixels gets a ring when it is selected. Its white outline would hardly show around a white find. */
const RING_BELOW = 14;
/** Small islands can be hit from this many pixels away. */
const FINGER = 14;

const density = () => Math.min(3, devicePixelRatio || 1);

/** The tree of life as a world. Every hexagon of land is one species, and every group is one region. */
export function World({ view, layout, focus, unlocked, found, pointed, onPoint, sought, onOpen, onOut }: Props) {
  const { country } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const shown = useRef<Shot | null>(null);
  const [moving, setMoving] = useState(false);
  const { pictureOf, loaded } = usePictures(moving);
  /** What points at the region on the map. Null when a button below the map lights it up. */
  const [by, setBy] = useState<Pointing | null>(null);
  /** The region that it pointed at last. */
  const [aim, setAim] = useState<number | null>(null);
  const pointAt = (region: number | null, how: Pointing | null) => {
    setBy(how);
    setAim(region);
    onPoint(region);
  };
  // A zoom or a button below the map changes the region. Then no finger has selected it.
  useLayoutEffect(() => {
    if (pointed !== aim) setBy(null);
  }, [pointed, aim]);
  // This runs after a change of the open group has taken the old light away.
  useEffect(() => {
    if (!sought) return;
    const path = lineage(country, sought.taxon);
    const branch = path[path.indexOf(focus) + 1];
    if (branch !== undefined) pointAt(branch, matchMedia("(hover: none)").matches ? "finger" : "card");
    // Only a new wish counts. Moving on to another group does not bring the light back.
  }, [sought]);
  /** What pressed last. The click itself does not say so in every browser. */
  const pressing = useRef("mouse");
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

  const spots = useMemo(() => spotsOf(scene, layout, glow, pictured), [scene, layout, glow, pictured]);
  const labels = useMemo(
    () => (camera ? labelsOf(scene, spots, layout, focus, glow, camera, width, height) : []),
    [scene, spots, layout, focus, glow, camera, width, height],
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
    const drawn = (from: Camera, sharpness: number) => {
      const drawing = document.createElement("canvas");
      [drawing.width, drawing.height] = [Math.round(wide * sharpness), Math.round(tall * sharpness)];
      drawWorld(drawing.getContext("2d")!, density() * sharpness, from, {
        layout, camera, grounds, glow, patches, tints, averages, darkness: (group) => darknessOf(country, group), pictureSize,
        pictureOf: (species) => (withPicture?.has(species) ? pictureOf(species, wanted) : null), ...scene,
        // Where every region is a species, the frames show how rare each one is.
        frameOf: (species) => (scene.single && glow[species] !== OUTSIDE && isNamed(country, unlocked, species) ? frameTiles(tierOf(view, species)) : null),
      });
      return drawing;
    };
    const next: Shot = { canvas: drawn(camera, 1), camera, glow, around: (from) => drawn(from, 0.5) };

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
  }, [country, view, layout, scene, camera, unlocked, glow, patches, tints, averages, grounds, pictured, pictureOf, width, height, loaded]);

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

  /** Where the ring goes, if the selected region needs one. */
  const ringAt = () => {
    if (pointed === null || !by || by === "mouse" || moving || !camera || view.species[pointed] !== 1) return null;
    const pixels = width / 2 / camera.reach;
    const cell = layout.cellOf[speciesBelow(country, view, pointed)[0]!]!;
    return pixels < RING_BELOW ? { left: width / 2 + (X[cell]! - camera.x) * pixels, top: height / 2 + (Y[cell]! - camera.y) * pixels } : null;
  };
  const ring = ringAt();

  const point = (event: ReactPointerEvent) => {
    if (event.pointerType === "touch") return;
    const box = canvas.current!.getBoundingClientRect();
    pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    placeSignpost();
    pointAt(regionAt(event), "mouse");
  };

  /** A click opens a region, and one outside the open group zooms out. A finger selects first, see tapOn. */
  const press = (event: MouseEvent) => {
    const touch = pressing.current === "touch";
    // The second half of a double click would hit whatever the zoom brings.
    if (moving || (!touch && event.detail > 1)) return;
    const region = regionAt(event);
    // What the mouse is on counts as selected.
    const action = tapOn(region, touch ? (by === "finger" ? pointed : null) : region, focus !== ROOT);
    if (action === "select") return pointAt(region, "finger");
    if (action === null) return;
    pointAt(null, null);
    if (action === "open") onOpen(region!);
    if (action === "leave") onOut();
  };

  return (
    <div className="world">
      <canvas
        ref={canvas}
        className={pointed !== null ? "pointing" : focus !== ROOT ? "leaving" : undefined}
        onPointerMove={point}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch") return;
          pointAt(null, null);
        }}
        onPointerDown={(event) => (pressing.current = event.pointerType)}
        onClick={(event) => press(event.nativeEvent)}
      />
      <canvas ref={overlay} className="overlay" />
      <Names key={focus} labels={labels} focus={focus} unlocked={unlocked} />
      {ring && (
        <svg key={pointed} className="ring" style={ring} viewBox="-20 -20 40 40" aria-hidden="true">
          <path d="M0-16 13.900-8V8L0 16-13.900 8V-8Z" /><path d="M0-16 13.900-8V8L0 16-13.900 8V-8Z" />
        </svg>
      )}
      {pointed !== null && by && !moving && (
        <Signpost key={by} ref={by === "mouse" ? signpost : null} taxon={pointed} view={view} unlocked={unlocked} found={found} fixed={by !== "mouse"} hint={by === "finger"} />
      )}
    </div>
  );
}
