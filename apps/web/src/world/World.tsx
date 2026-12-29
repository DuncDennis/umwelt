import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ROOT, lineage, speciesBelow, tierOf, type AreaView } from "../data/country";
import { frameTiles } from "../hex/FacetPhoto";
import { cellOf as gridAt } from "../hex/grid";
import { useApp } from "../ui/app";
import { distance, frame, type Camera } from "./camera";
import { drawRegion, drawWorld } from "./draw";
import { X, Y, cellAtGrid } from "./grid";
import { watchHands } from "./hands";
import { labelsOf, spotsOf } from "./labels";
import type { Layout } from "./layout";
import { OUTSIDE, averagesOf, darknessOf, glowOf, groundsOf, isNamed, patchesOf, regionsOf, tintsOf } from "./light";
import { mover } from "./motion";
import { Names, Signpost } from "./Names";
import { outlineOf } from "./outline";
import { branchNear, branchToward, pickPictures } from "./pick";
import { sceneOf } from "./scene";
import { isPair, tapOn, type Tap } from "./tap";
import type { Shot } from "./transition";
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
  /** The group that fills the map after a region was opened, or null if that shows a card. */
  insideOf: (taxon: number) => number | null;
  /** The group that fills the map after zooming out, or null for all life. */
  outside: number | null;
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
/** Names fade over so much of a zoom, in levels of a factor e. They cannot move with the map for long, because they keep their size. */
const NAMES_FADE = 0.35;
/** Finished drawings that are kept, so that going back and forth does not draw them again. */
const KEPT = 6;
/** The map behind a lit region is drawn after this many milliseconds, so that it is there when the region opens. A mouse may only pass by. */
const AHEAD = { finger: 30, mouse: 120 };

const density = () => Math.min(3, devicePixelRatio || 1);

/** The tree of life as a world. Every hexagon of land is one species, and every group is one region. */
export function World({ view, layout, focus, unlocked, found, pointed, onPoint, sought, onOpen, onOut, insideOf, outside }: Props) {
  const { country } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const motion = useRef<ReturnType<typeof mover> | null>(null);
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
  const grounds = useMemo(() => groundsOf(country), [country]);

  /** How the map looks while a group is open. Zooms ask for the groups beside the open one before they open. */
  const sightOf = useMemo(() => remember((focus: number) => {
    const regions = regionsOf(country, focus);
    const scene = sceneOf(country, view, layout, focus);
    return {
      scene,
      camera: width === 0 ? null : frame(scene.regions.flatMap(({ cells }) => cells), height / width),
      glow: glowOf(country, regions, unlocked),
      patches: patchesOf(country, regions, unlocked),
      /** Once families are the regions on the map, finds show their picture. Higher up they are white dots. */
      pictured: focus !== ROOT && country.file.taxa.rank[focus]! >= country.file.ranks.indexOf("order"),
    };
  }), [country, view, layout, unlocked, width, height]);
  const { scene, camera, glow, pictured } = sightOf(focus);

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

  const shotOf = useMemo(() => remember((focus: number): Shot => {
    const { scene, camera: own, glow, patches, pictured } = sightOf(focus);
    const camera = own!;
    const [wide, tall] = [Math.round(width * density()), Math.round(height * density())];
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
    return { focus, canvas: drawn(camera, 1), camera, glow, around: (from) => drawn(from, 0.5) };
    // Pictures that have arrived need a new drawing.
  }), [country, view, layout, sightOf, unlocked, tints, averages, grounds, pictureOf, width, height, loaded]);

  /** Holds the names and the light on a region, which move and fade with the map. */
  const lettering = useRef<HTMLDivElement>(null);
  /** Moves the names without a new render, because this happens in every frame of a zoom. */
  const carryNames = (seen: Camera) => {
    if (!lettering.current || !camera) return;
    const scale = camera.reach / seen.reach;
    const pixels = width / 2 / seen.reach;
    const { style } = lettering.current;
    style.opacity = String(Math.max(0, 1 - distance(camera, seen) / NAMES_FADE));
    style.transform = scale === 1 ? "" : `translate(${(camera.x - seen.x) * pixels}px, ${(camera.y - seen.y) * pixels}px) scale(${scale})`;
  };
  const onView = useEffectEvent(carryNames);
  // The names of a new group are there at once, but it is still far away.
  useLayoutEffect(() => {
    const seen = motion.current?.view();
    if (seen) carryNames(seen);
  }, [camera]);

  useEffect(() => {
    const own = mover(canvas.current!.getContext("2d")!, layout, (seen) => onView(seen), setMoving);
    motion.current = own;
    return () => {
      own.stop();
      motion.current = null;
    };
  }, [layout]);
  useEffect(() => {
    if (!camera) return;
    const target = canvas.current!;
    const [wide, tall] = [Math.round(width * density()), Math.round(height * density())];
    if (target.width !== wide || target.height !== tall) [target.width, target.height] = [wide, tall];
    motion.current!.show(shotOf(focus));
  }, [shotOf, camera, focus, width, height]);

  /** What two fingers or the wheel hold: a point of the world, and the region that they would zoom into. */
  const held = useRef<{ x: number; y: number; region: number | null; to: number | null; zoom: number } | null>(null);
  /** A place on the page as one on the map, in halves of its width from the middle. */
  const onMap = (x: number, y: number) => {
    const box = canvas.current!.getBoundingClientRect();
    return { left: ((x - box.left) * 2) / box.width - 1, top: ((y - box.top) * 2 - box.height) / box.width };
  };
  const begin = useEffectEvent((x: number, y: number): boolean => {
    const seen = motion.current?.view();
    if (!seen || !motion.current!.ready()) return false;
    const { left, top } = onMap(x, y);
    const point = { x: seen.x + left * seen.reach, y: seen.y + top * seen.reach };
    const reach = (FINGER * 2 * seen.reach) / width;
    held.current = { ...point, region: branchToward(scene.regions, point.x, point.y, reach, (branch) => insideOf(branch) !== null), to: null, zoom: 0 };
    if (pointed !== null) pointAt(null, null);
    return true;
  });
  const pull = useEffectEvent((zoom: number, x: number, y: number, stepped: boolean) => {
    const hold = held.current;
    if (!hold) return;
    hold.zoom = zoom;
    hold.to = zoom < 0 ? outside : hold.region === null ? null : insideOf(hold.region);
    motion.current!.pull(hold.to === null ? null : shotOf(hold.to), zoom, { x: hold.x, y: hold.y, ...onMap(x, y) }, stepped);
  });
  const end = useEffectEvent((on: boolean, pace: number, by: "touch" | "mouse") => {
    const hold = held.current;
    if (!hold) return;
    held.current = null;
    motion.current!.release(on, hold.zoom < 0 ? -pace : pace);
    if (!on) return;
    if (hold.to === null) {
      // A locked region does not open. Lighting it up tells why.
      if (by === "touch" && hold.zoom > 0 && hold.region !== null) pointAt(hold.region, "finger");
    } else if (hold.zoom < 0) onOut();
    else onOpen(hold.region!);
  });
  const canLeave = useEffectEvent(() => outside !== null);
  useEffect(() => watchHands(canvas.current!, {
    begin: (x, y) => begin(x, y),
    pull: (zoom, x, y, stepped) => pull(zoom, x, y, stepped),
    end: (on, pace, by) => end(on, pace, by),
    canLeave: () => canLeave(),
  }), []);

  const outlines = useRef(new Map<number, Path2D>());
  useEffect(() => outlines.current.clear(), [country, view, layout]);

  useEffect(() => {
    const target = overlay.current!;
    const [wide, tall] = [Math.round(width * density()), Math.round(height * density())];
    if (target.width !== wide || target.height !== tall) [target.width, target.height] = [wide, tall];
    const context = target.getContext("2d")!;
    context.resetTransform();
    context.clearRect(0, 0, wide, tall);
    if (pointed === null || !camera) return;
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
  }, [country, view, layout, camera, pointed, width, height]);

  // The second tap often comes soon after the first one, and then the zoom should not have to wait for its drawing.
  useEffect(() => {
    const inside = pointed === null || moving || !camera ? null : insideOf(pointed);
    if (inside === null) return;
    const ahead = setTimeout(() => shotOf(inside), by === "finger" ? AHEAD.finger : AHEAD.mouse);
    return () => clearTimeout(ahead);
  }, [pointed, by, moving, camera, insideOf, shotOf]);

  /** The branch of the focus under the pointer, or the one next to it when the pointer is at sea. Land outside the focus does not react. While the map moves, what counts is what the screen shows. */
  const regionAt = (event: { clientX: number; clientY: number }): number | null => {
    const seen = motion.current?.view();
    if (!seen) return null;
    const { left, top } = onMap(event.clientX, event.clientY);
    const { q, r } = gridAt(seen.x + left * seen.reach, seen.y + top * seen.reach);
    const start = cellAtGrid(q, r);
    if (start < 0) return null;
    return branchNear(layout, scene.branch, start, Math.round((FINGER * 2 * seen.reach) / width / 1.6));
  };

  /** Where the ring goes, if the selected region needs one. */
  const ringAt = () => {
    if (pointed === null || !by || by === "mouse" || !camera || view.species[pointed] !== 1) return null;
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

  const lastTap = useRef<Tap | null>(null);
  /** A click opens a region, and one outside the open group zooms out. A finger selects first, see tapOn. The map may still move. */
  const press = (event: MouseEvent) => {
    const touch = pressing.current === "touch";
    const place = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    const last = isPair(lastTap.current, place) ? lastTap.current : null;
    // The second half of a double click would hit whatever the zoom brings. A finger only has to select again after a region opened.
    if (last && (last.action === "leave" || (!touch && last.action === "open"))) return;
    const selected = by === "finger" ? pointed : null;
    // The map may have moved under the finger since the first of two quick taps.
    const region = last?.action === "select" && last.region === selected ? selected : regionAt(event);
    // What the mouse is on counts as selected.
    const action = tapOn(region, touch ? selected : region, focus !== ROOT);
    lastTap.current = { ...place, region, action };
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
      <div className="lettering">
        <div ref={lettering}>
          <canvas ref={overlay} className="overlay" />
          <Names key={focus} labels={labels} focus={focus} unlocked={unlocked} />
          {ring && (
            <svg key={pointed} className="ring" style={ring} viewBox="-20 -20 40 40" aria-hidden="true">
              <path d="M0-16 13.900-8V8L0 16-13.900 8V-8Z" /><path d="M0-16 13.900-8V8L0 16-13.900 8V-8Z" />
            </svg>
          )}
        </div>
      </div>
      {pointed !== null && by && (
        <Signpost key={by} ref={by === "mouse" ? signpost : null} taxon={pointed} view={view} unlocked={unlocked} found={found} fixed={by !== "mouse"} hint={by === "finger"} />
      )}
    </div>
  );
}

/** Works something out once for each group, and keeps the last few results. */
function remember<T>(work: (focus: number) => T): (focus: number) => T {
  const results = new Map<number, T>();
  return (focus) => {
    const result = results.has(focus) ? results.get(focus)! : work(focus);
    results.delete(focus);
    results.set(focus, result);
    if (results.size > KEPT) results.delete(results.keys().next().value!);
    return result;
  };
}
