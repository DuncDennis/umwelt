import {
  startTransition, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useTransition,
  type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { ROOT, lineage, speciesBelow, type AreaView } from "../data/country";
import { cellOf as gridAt } from "../hex/grid";
import { hexagonPath, traceLoop } from "../hex/round";
import { TagLight } from "../tags/TagMap";
import type { Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import { glimpseOf, groupsWithin, isPictured } from "./ahead";
import { frame } from "./camera";
import { drawRegion } from "./draw";
import { X, Y, cellAtGrid } from "./grid";
import { watchHands, type Grasp } from "./hands";
import type { Layout } from "./layout";
import { Lettering, Level, density, pictureRadius, type Sight } from "./Level";
import { averagesOf, darknessOf, glowOf, patchesOf, regionsOf } from "./light";
import { mover, type Ground } from "./motion";
import { Signpost } from "./Names";
import { outlineOf } from "./outline";
import { painter, type Painter } from "./painter";
import { branchNear, branchToward } from "./pick";
import { sceneOf } from "./scene";
import { carry, stage, type Moment } from "./stage";
import { isPair, tapOn, type Tap } from "./tap";
import { nameAt } from "./track";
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
  /** Shows the card of a region that the map cannot zoom into. */
  onOpen: (taxon: number) => void;
  /** The map has gone to another group by itself. */
  onGo: (group: number) => void;
  /** The group that fills the map after a region was opened, or null if that shows a card. */
  insideOf: (taxon: number) => number | null;
  /** The group that fills the map after zooming out, or null for all life. */
  outsideOf: (group: number) => number | null;
  /** The tag whose species are lit up on a darker map, if any. */
  tag: Tag | null;
  /** Closes the legend while it is open. A tap on the map then does this and nothing else. */
  onBeside: (() => void) | null;
  /** The legend, which lies on the lower edge of the map. */
  children: ReactNode;
}

/** A card points at the species that it asked to show. For a finger that counts as its first tap. */
type Pointing = "mouse" | "finger" | "card";

/** A single hexagon smaller than this many pixels gets a ring when it is selected. Its white outline would hardly show around a white find. */
const RING_BELOW = 14;
/** Small islands can be hit from this many pixels away. */
const FINGER = 14;
/** The legend covers so many pixels at the lower edge of the map. The open group with its names keeps off them. */
const FOOT = 46;
/** Groups whose place on the map is kept, so that going back and forth does not work them out again. */
const KEPT = 24;
/** The map behind a lit region is drawn after this many milliseconds, so that it is there when the region opens. A mouse may only pass by. */
const AHEAD = { finger: 30, mouse: 120 };
/** So many pictures of the next levels are made while the map rests. That is enough for a few hundred finds, and does not load thousands of photos for a player who has more. */
const PICTURES_AHEAD = 400;

/** The tree of life as a world. Every hexagon of land is one species, and every group is one region. */
export function World({ view, layout, focus, unlocked, found, pointed, onPoint, sought, onOpen, onGo, insideOf, outsideOf, tag, onBeside, children }: Props) {
  const { country, colours: { grounds, tints } } = useApp();
  const ground = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const motion = useRef<ReturnType<typeof mover> | null>(null);
  const [layers] = useState(() => stage(() => motion.current?.wake()));
  const { pictureOf, prepare, rest, loaded } = usePictures(() => motion.current?.moving() ?? false);
  /** What points at the region on the map. Null when a button below the map lights it up. */
  const [by, setBy] = useState<Pointing | null>(null);
  /** The region that it pointed at last, and the group that was on the map. */
  const [aim, setAim] = useState<{ region: number | null; within: number }>({ region: null, within: focus });
  const pointAt = (region: number | null, how: Pointing | null) => {
    setBy(how);
    setAim({ region, within: motion.current?.group() ?? focus });
    onPoint(region);
  };
  // A zoom or a button below the map changes the region. Then no finger has selected it.
  useLayoutEffect(() => {
    if (pointed !== aim.region) setBy(null);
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

  const averages = useMemo(() => averagesOf(country, layout, tints), [country, layout, tints]);

  /** Where the map is while a group is open. */
  const placeOf = useMemo(() => remember((group: number) => {
    const scene = sceneOf(country, view, layout, group);
    return { scene, camera: frame(scene.regions.flatMap(({ cells }) => cells), height / Math.max(1, width), FOOT / Math.max(1, width)) };
  }), [country, view, layout, width, height]);
  /** How the map looks then. */
  const sightOf = useMemo(() => remember((group: number): Sight => {
    const regions = regionsOf(country, group);
    return {
      ...placeOf(group),
      glow: glowOf(country, regions, unlocked),
      patches: patchesOf(country, regions, unlocked),
      pictured: isPictured(country, group),
    };
  }), [country, placeOf, unlocked]);
  /** The groups to zoom through from all life to this one. */
  const pathTo = useCallback((group: number) => {
    const path = [group];
    for (let out = outsideOf(group); out !== null; out = outsideOf(out)) path.unshift(out);
    return path;
  }, [outsideOf]);

  useLayoutEffect(() => {
    const target = ground.current!;
    // On a phone the map has no size while another page shows. It stays as it is until then.
    const measure = () => target.clientWidth > 0 && setSize({ width: target.clientWidth, height: target.clientHeight });
    const resized = new ResizeObserver(measure);
    resized.observe(target);
    measure();
    return () => resized.disconnect();
  }, []);

  const [drawer, setDrawer] = useState<Painter | null>(null);
  useEffect(() => {
    const { firstSpecies } = country;
    const darkness = Array.from({ length: country.size }, (_, group) => (group < firstSpecies ? darknessOf(country, group) : 0));
    const own = painter({ speciesAt: layout.speciesAt, grounds, tints, averages, darkness });
    setDrawer(own);
    return () => own.stop();
  }, [country, layout, grounds, tints, averages]);

  /** Groups beside those on the way to the open one that have to be there as well, because the map passes them or may soon do. */
  const [extra, setExtra] = useState<readonly number[]>([]);
  /** What goes first is drawn first, and after that what goes last. */
  const mounted = useMemo(() => (width === 0 ? [] : [...new Set([focus, ...pathTo(focus), ...extra])]), [width, focus, pathTo, extra]);
  const way = useRef<readonly number[]>([]);
  /** Once the map rests, only the groups around the open one are needed, and the one behind the lit region. Each takes some megabytes. */
  const needed = (extra: readonly number[]) => {
    const inside = pointed === null ? null : insideOf(pointed);
    const left = extra.filter((group) => group === inside || way.current.includes(group));
    return left.length === extra.length ? extra : left;
  };
  const onShow = useEffectEvent((moment: Moment, seconds: number): boolean => {
    const { path } = moment;
    if (way.current !== path) {
      way.current = path;
      if (path.some((group) => !mounted.includes(group))) startTransition(() => setExtra((extra) => [...new Set([...extra, ...path])]));
    }
    if (seconds === 0) startTransition(() => setExtra(needed));
    return layers.show(moment, seconds);
  });
  const terrain: Ground = {
    cameraOf: (group) => placeOf(group).camera,
    pathTo,
    inside: (group, x, y) => {
      const region = regionToward(group, x, y);
      return region === null ? null : insideOf(region);
    },
    height: () => height / width,
    show: (moment, seconds) => onShow(moment, seconds),
  };
  /** The region that fingers at this point of the world zoom into. */
  const regionToward = (group: number, x: number, y: number) =>
    branchToward(placeOf(group).scene.regions, x, y, (FINGER * 2 * motion.current!.view().reach) / width, (branch) => insideOf(branch) !== null);
  const onGround = useEffectEvent(() => terrain);

  const sized = width > 0;
  useLayoutEffect(() => {
    if (!sized) return;
    const own = mover(focus, {
      cameraOf: (group) => onGround().cameraOf(group),
      pathTo: (group) => onGround().pathTo(group),
      inside: (group, x, y) => onGround().inside(group, x, y),
      height: () => onGround().height(),
      show: (moment, seconds) => onGround().show(moment, seconds),
    });
    motion.current = own;
    return () => {
      own.stop();
      motion.current = null;
    };
  }, [sized]);
  useLayoutEffect(() => {
    layers.resize(width, height);
    motion.current?.refresh();
  }, [layers, placeOf, width, height]);

  /** The groups that the map went to by itself. The page follows a moment later, and must not send the map back. */
  const own = useRef<number[]>([]);
  const [following, follow] = useTransition();
  const goTo = (group: number) => {
    own.current.push(group);
    // The rest of the page takes longer to change than a frame. It does so in the background.
    follow(() => onGo(group));
  };
  useLayoutEffect(() => {
    if (own.current.includes(focus)) return;
    if (motion.current && motion.current.group() !== focus) motion.current.go(focus);
  }, [focus]);
  useEffect(() => {
    if (!following) own.current = [];
  }, [following]);

  /** Whether fingers hold the map, and the point of the world where they took it. */
  const held = useRef<{ x: number; y: number } | null>(null);
  /** A place on the page as one on the map, in halves of its width from the middle. */
  const onMap = (x: number, y: number) => {
    const box = ground.current!.getBoundingClientRect();
    return { left: ((x - box.left) * 2) / box.width - 1, top: ((y - box.top) * 2 - box.height) / box.width };
  };
  const grasp: Grasp = {
    take(x, y, how) {
      if (!motion.current) return;
      const { left, top } = onMap(x, y);
      const seen = motion.current.view();
      held.current = { x: seen.x + left * seen.reach, y: seen.y + top * seen.reach };
      motion.current.take(left, top, how === "drag" ? 1 : Infinity);
      if (pointed !== null) pointAt(null, null);
    },
    pull(zoom, x, y, stepped) {
      const { left, top } = onMap(x, y);
      motion.current?.pull(zoom, left, top, stepped);
    },
    release(pace, by) {
      const place = held.current;
      held.current = null;
      if (!motion.current || !place) return;
      const { group, blocked } = motion.current.release(pace);
      if (group !== focus || own.current.length > 0) goTo(group);
      // A locked region does not open. Lighting it up tells why.
      const region = blocked && by === "touch" ? regionToward(group, place.x, place.y) : null;
      if (region !== null) pointAt(region, "finger");
    },
    canLeave: () => motion.current !== null && outsideOf(motion.current.group()) !== null,
  };
  const onGrasp = useEffectEvent(() => grasp);
  useEffect(() => watchHands(ground.current!, {
    take: (...at) => onGrasp().take(...at),
    pull: (...to) => onGrasp().pull(...to),
    release: (...how) => onGrasp().release(...how),
    canLeave: () => onGrasp().canLeave(),
  }), []);

  /** The group that the lit region belongs to. */
  const within = pointed === aim.region ? aim.within : focus;
  const camera = width === 0 ? null : placeOf(within).camera;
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
        traceLoop(outline, loop);
      }
      outlines.current.set(pointed, outline);
    }
    drawRegion(context, density(), camera, outline);
  }, [country, view, layout, camera, pointed, width, height]);

  /** Holds the light on a region, which moves with the map. */
  const light = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!camera) return;
    return layers.add({
      group: within, ready: true, box: light.current!, shown: (i, at, last) => nameAt(i, at, last).opacity,
      move: (seen, width) => carry(light.current!, camera, seen, width),
    });
  }, [layers, camera, within]);

  // The second tap often comes soon after the first one, and then the zoom should not have to wait for its drawing.
  useEffect(() => {
    const inside = pointed === null ? null : insideOf(pointed);
    if (inside === null) return;
    const ahead = setTimeout(() => startTransition(() => setExtra((extra) => {
      const kept = motion.current?.moving() ? extra : needed(extra);
      return kept.includes(inside) ? kept : [...kept, inside];
    })), by === "finger" ? AHEAD.finger : AHEAD.mouse);
    return () => clearTimeout(ahead);
  }, [pointed, by, insideOf]);

  // With a few hundred finds, their pictures are then there as soon as a zoom begins.
  useEffect(() => {
    if (!sized) return;
    let current = true;
    const work = async () => {
      let left = PICTURES_AHEAD;
      for (const group of groupsWithin(country, view, focus, insideOf)) {
        // One group at a time, so that this never holds up the map.
        await new Promise((resolve) => setTimeout(resolve));
        await rest();
        if (!current) return;
        if (!isPictured(country, group)) continue;
        const { camera, single, finds } = glimpseOf(country, view, layout, unlocked, group, height / width, FOOT / width);
        const radius = pictureRadius(single, camera, width);
        if (radius === 0) continue;
        await prepare(finds.slice(0, left), radius, () => current);
        left -= finds.length;
        if (left <= 0) return;
      }
    };
    void work();
    return () => {
      current = false;
    };
  }, [sized, country, view, layout, unlocked, focus, insideOf, width, height, prepare, rest]);

  /** The branch of the open group under the pointer, or the one next to it when the pointer is at sea. Land outside the group does not react. While the map moves, what counts is what the screen shows. */
  const regionAt = (event: { clientX: number; clientY: number }): number | null => {
    const seen = motion.current?.view();
    if (!seen) return null;
    const { left, top } = onMap(event.clientX, event.clientY);
    const { q, r } = gridAt(seen.x + left * seen.reach, seen.y + top * seen.reach);
    const start = cellAtGrid(q, r);
    if (start < 0) return null;
    return branchNear(layout, placeOf(motion.current!.group()).scene.branch, start, Math.round((FINGER * 2 * seen.reach) / width / 1.6));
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
    if (event.pointerType === "touch" || held.current) return;
    const box = ground.current!.getBoundingClientRect();
    pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    placeSignpost();
    pointAt(regionAt(event), "mouse");
  };

  const lastTap = useRef<Tap | null>(null);
  /** A click opens a region, and one outside the open group zooms out. A finger selects first, see tapOn. The map may still move. */
  const press = (event: MouseEvent) => {
    const touch = pressing.current === "touch";
    const place = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    if (onBeside) {
      lastTap.current = { ...place, region: null, action: "beside" };
      return onBeside();
    }
    const last = isPair(lastTap.current, place) ? lastTap.current : null;
    // The second half of a double click would hit whatever the zoom brings, or what was behind the legend. A finger only has to select again after a region opened.
    if (last && (last.action === "beside" || last.action === "leave" || (!touch && last.action === "open"))) return;
    const selected = by === "finger" ? pointed : null;
    // The map may have moved under the finger since the first of two quick taps.
    const region = last?.action === "select" && last.region === selected ? selected : regionAt(event);
    // What the mouse is on counts as selected.
    const out = motion.current ? outsideOf(motion.current.group()) : null;
    const action = tapOn(region, touch ? selected : region, out !== null);
    lastTap.current = { ...place, region, action };
    if (action === "select") return pointAt(region, "finger");
    if (action === null) return;
    pointAt(null, null);
    const to = action === "leave" ? out : action === "open" ? insideOf(region!) : null;
    if (to !== null) {
      motion.current!.go(to);
      goTo(to);
    } else if (action === "open") onOpen(region!);
  };

  return (
    <div className={tag ? "world tagging" : "world"}>
      <div
        ref={ground}
        className={`ground ${onBeside ? "" : pointed !== null ? "pointing" : focus !== ROOT ? "leaving" : ""}`}
        onPointerMove={point}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch") return;
          pointAt(null, null);
        }}
        onPointerDown={(event) => (pressing.current = event.pointerType)}
        onClick={(event) => press(event.nativeEvent)}
      >
        <div className="levels">
          {mounted.map((group) => {
            const out = outsideOf(group);
            return (
              <Level
                key={group} {...{ group, view, layout, unlocked, width, height, pictureOf, loaded }} stage={layers} sight={sightOf(group)}
                depth={pathTo(group).length} outer={out === null ? null : placeOf(out).camera} painter={drawer}
              />
            );
          })}
        </div>
        <div className="veil" />
        {tag && (
          <div className="tag-lights">
            {mounted.map((group) => <TagLight key={group} {...{ tag, group, layout, unlocked, width, height, pictureOf, loaded }} stage={layers} sight={sightOf(group)} />)}
          </div>
        )}
        <div className="lettering">
          <div ref={light} className="light">
            <canvas ref={overlay} />
            {ring && (
              <svg key={pointed} className="ring" style={ring} viewBox="-20 -20 40 40" aria-hidden="true">
                <path d={hexagonPath(0, 0, 16)} /><path d={hexagonPath(0, 0, 16)} />
              </svg>
            )}
          </div>
          {mounted.map((group) => <Lettering key={group} {...{ group, layout, unlocked, width, height }} stage={layers} sight={sightOf(group)} />)}
        </div>
      </div>
      {pointed !== null && by && (
        <Signpost key={by} ref={by === "mouse" ? signpost : null} taxon={pointed} tag={tag} view={view} unlocked={unlocked} found={found} fixed={by !== "mouse"} hint={by === "finger"} />
      )}
      {children}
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
