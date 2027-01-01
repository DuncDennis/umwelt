import {
  memo, startTransition, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useTransition,
  type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { hexagonPath } from "../hex/round";
import { useApp } from "../ui/app";
import type { Camera } from "../world/camera";
import { watchHands, type Grasp } from "../world/hands";
import { density } from "../world/Level";
import { mover } from "../world/motion";
import { carry, stage, type Moment, type Stage } from "../world/stage";
import { isPair, tapOn, type Tap } from "../world/tap";
import { coverOf, nameAt, showing } from "../world/track";
import { Badge, type Standing } from "./Badge";
import { drawLand } from "./drawLand";
import { X, Y, outlineOf, partAt, pathTo, project, type Area, type Mapped } from "./land";
import { markAt, marksOf, type Mark, type Target } from "./marks";
import type { Spot } from "./challenges";

/** The closest view, in hexagons from the middle to a side. Small places show some land around them. */
const CLOSEST = 9;
/** The room around an open area, as a factor. */
const ROOM = { all: 1.02, country: 1.06, state: 1.08, place: 1.35 };
/** Areas can be hit from this many pixels away. */
const FINGER = 12;
/** The map behind a selected area is drawn after this many milliseconds, as in World.tsx. */
const AHEAD = { finger: 30, mouse: 120 };

interface Props {
  areas: readonly Area[];
  challenges: readonly Mapped[];
  nameOf: (target: Target) => string;
  /** How far the player is with a challenge. */
  standingOf: (challenge: number) => Standing;
  /** The area that fills the map. */
  open: number;
  /** The map has gone to another area by itself. */
  onGo: (area: number) => void;
  /** Shows a challenge that holds in the whole open area. */
  onChallenge: (challenge: number) => void;
  /** Where the player is, or looks for challenges. */
  spot: Spot | null;
  /** What lies on the map, such as buttons. */
  children: ReactNode;
}

function frame(cells: readonly number[], height: number, room: number): Camera {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const cell of cells) {
    [left, right] = [Math.min(left, X[cell]!), Math.max(right, X[cell]!)];
    [top, bottom] = [Math.min(top, Y[cell]!), Math.max(bottom, Y[cell]!)];
  }
  const reach = Math.max(CLOSEST, room * Math.max((right - left) / 2 + 1, ((bottom - top) / 2 + 1) / height));
  return { x: (left + right) / 2, y: (top + bottom) / 2, reach };
}

/** Central Europe with the number of local challenges in each country and state. It zooms, drags and takes taps as the map of species does, with the same code. */
export function ChallengeMap({ areas, challenges, nameOf, standingOf, open, onGo, onChallenge, spot, children }: Props) {
  const { t } = useApp();
  const ground = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const motion = useRef<ReturnType<typeof mover> | null>(null);
  const [layers] = useState(() => stage(() => motion.current?.wake()));
  const [pointed, setPointed] = useState<{ target: Target; within: number; by: "mouse" | "finger" } | null>(null);
  const signpost = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const placeSignpost = () => {
    if (!signpost.current) return;
    const { x, y } = pointer.current;
    signpost.current.style.transform = `translate(${Math.min(width - 112, Math.max(112, x))}px, ${y}px)`;
    signpost.current.classList.toggle("below", y < 96);
  };
  useLayoutEffect(placeSignpost);

  const cameras = useMemo(() => areas.map(({ cells, kind }) => (width === 0 ? { x: 0, y: 0, reach: 1 } : frame(cells, height / width, ROOM[kind]))), [areas, width, height]);
  const marks = useMemo(() => {
    const made = new Map<number, Mark[]>();
    return (area: number) => {
      if (!made.has(area)) made.set(area, marksOf(areas, area, nameOf, cameras[area]!, width, height));
      return made.get(area)!;
    };
  }, [areas, nameOf, cameras, width, height]);

  useLayoutEffect(() => {
    const target = ground.current!;
    const measure = () => target.clientWidth > 0 && setSize({ width: target.clientWidth, height: target.clientHeight });
    const resized = new ResizeObserver(measure);
    resized.observe(target);
    measure();
    return () => resized.disconnect();
  }, []);

  /** Areas beside those on the way to the open one that have to be there as well, as in World.tsx. */
  const [extra, setExtra] = useState<readonly number[]>([]);
  const mounted = useMemo(() => (width === 0 ? [] : [...new Set([open, ...pathTo(areas, open), ...extra])].filter((area) => area < areas.length)), [width, open, areas, extra]);
  const way = useRef<readonly number[]>([]);
  const needed = (extra: readonly number[]) => {
    const left = extra.filter((area) => area === pointed?.target || way.current.includes(area));
    return left.length === extra.length ? extra : left;
  };
  const onShow = useEffectEvent((moment: Moment, seconds: number): boolean => {
    const { path } = moment;
    if (way.current !== path) {
      way.current = path;
      if (path.some((area) => !mounted.includes(area))) startTransition(() => setExtra((extra) => [...new Set([...extra, ...path])]));
    }
    if (seconds === 0) startTransition(() => setExtra(needed));
    return layers.show(moment, seconds);
  });
  /** The part of an area that fingers at this point of the map zoom into or select. */
  const toward = (area: number, x: number, y: number) => partAt(areas, area, x, y, (FINGER * 2 * motion.current!.view().reach) / width);
  const onGround = useEffectEvent(() => ({
    cameraOf: (area: number) => cameras[area]!,
    pathTo: (area: number) => pathTo(areas, area),
    inside: toward,
    height: () => height / width,
  }));
  const sized = width > 0;
  useLayoutEffect(() => {
    if (!sized) return;
    const own = mover(open, {
      cameraOf: (area) => onGround().cameraOf(area),
      pathTo: (area) => onGround().pathTo(area),
      inside: (area, x, y) => onGround().inside(area, x, y),
      height: () => onGround().height(),
      show: (moment, seconds) => onShow(moment, seconds),
    });
    motion.current = own;
    return () => {
      own.stop();
      motion.current = null;
    };
  }, [sized, areas]);
  useLayoutEffect(() => {
    layers.resize(width, height);
    motion.current?.refresh();
  }, [layers, cameras, width, height]);

  /** The areas that the map went to by itself. The page follows a moment later, and must not send the map back. */
  const own = useRef<number[]>([]);
  const [following, follow] = useTransition();
  const goTo = (area: number) => {
    own.current.push(area);
    follow(() => onGo(area));
  };
  useLayoutEffect(() => {
    if (own.current.includes(open)) return;
    if (motion.current && motion.current.group() !== open) motion.current.go(open);
  }, [open]);
  useEffect(() => {
    if (!following) own.current = [];
  }, [following]);
  useEffect(() => setPointed(null), [open, areas]);

  const held = useRef<{ x: number; y: number } | null>(null);
  const onMap = (x: number, y: number) => {
    const box = ground.current!.getBoundingClientRect();
    return { left: ((x - box.left) * 2) / box.width - 1, top: ((y - box.top) * 2 - box.height) / box.width };
  };
  const outOf = () => (motion.current ? areas[motion.current.group()]!.outer : null);
  const grasp: Grasp = {
    take(x, y, how) {
      if (!motion.current) return;
      const { left, top } = onMap(x, y);
      const seen = motion.current.view();
      held.current = { x: seen.x + left * seen.reach, y: seen.y + top * seen.reach };
      motion.current.take(left, top, how === "drag" ? 1 : Infinity);
      setPointed(null);
    },
    pull(zoom, x, y, stepped) {
      const { left, top } = onMap(x, y);
      motion.current?.pull(zoom, left, top, stepped);
    },
    release(pace) {
      if (!motion.current || !held.current) return;
      held.current = null;
      const { group } = motion.current.release(pace);
      if (group !== open || own.current.length > 0) goTo(group);
    },
    canLeave: () => outOf() !== null,
  };
  const onGrasp = useEffectEvent(() => grasp);
  useEffect(() => watchHands(ground.current!, {
    take: (...at) => onGrasp().take(...at),
    pull: (...to) => onGrasp().pull(...to),
    release: (...how) => onGrasp().release(...how),
    canLeave: () => onGrasp().canLeave(),
  }), []);

  /** The symbol or the area under the pointer. While the map moves, what counts is what the screen shows. */
  const targetAt = ({ clientX, clientY }: { clientX: number; clientY: number }): Target | null => {
    const seen = motion.current?.view();
    if (!seen) return null;
    const area = motion.current!.group();
    const { left, top } = onMap(clientX, clientY);
    const [x, y] = [seen.x + left * seen.reach, seen.y + top * seen.reach];
    const [camera, scale] = [cameras[area]!, width / 2 / cameras[area]!.reach];
    const mark = markAt(marks(area), width / 2 + (x - camera.x) * scale, height / 2 + (y - camera.y) * scale);
    return mark ? mark.target : toward(area, x, y);
  };
  const pressing = useRef("mouse");
  const point = (event: ReactPointerEvent) => {
    if (event.pointerType === "touch" || held.current) return;
    const box = ground.current!.getBoundingClientRect();
    pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    placeSignpost();
    const target = targetAt(event);
    if (target !== (pointed?.target ?? null)) setPointed(target === null ? null : { target, within: motion.current!.group(), by: "mouse" });
  };
  const lastTap = useRef<Tap | null>(null);
  /** As on the map of species: a click opens, and a finger selects first, see tapOn. */
  const press = (event: MouseEvent) => {
    const touch = pressing.current === "touch";
    const place = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    const last = isPair(lastTap.current, place) ? lastTap.current : null;
    if (last && (last.action === "leave" || (!touch && last.action === "open"))) return;
    const selected = pointed?.by === "finger" ? pointed.target : null;
    const target = last?.action === "select" && last.region === selected ? selected : targetAt(event);
    const out = outOf();
    const action = tapOn(target, touch ? selected : target, out !== null);
    lastTap.current = { ...place, region: target, action };
    if (action === null) return;
    if (action === "select") return setPointed({ target: target!, within: motion.current!.group(), by: "finger" });
    setPointed(null);
    if (action === "open" && target! < 0) return onChallenge(~target!);
    const to = action === "leave" ? out : action === "open" ? target : null;
    if (to === null) return;
    motion.current!.go(to);
    goTo(to);
  };

  // The second tap often comes soon after the first one, and then the zoom should not have to wait for its drawing.
  useEffect(() => {
    if (!pointed || pointed.target < 0) return;
    const { target } = pointed;
    const ahead = setTimeout(() => startTransition(() => setExtra((extra) => (extra.includes(target) ? extra : [...needed(extra), target]))), AHEAD[pointed.by]);
    return () => clearTimeout(ahead);
  }, [pointed]);

  const count = pointed && pointed.target >= 0 ? areas[pointed.target]!.all.size : 0;
  return (
    <div className="world challenge-map">
      <div
        ref={ground}
        className={`ground ${pointed ? "pointing" : areas[open]!.outer !== null ? "leaving" : ""}`}
        onPointerMove={point}
        onPointerLeave={(event) => event.pointerType !== "touch" && setPointed(null)}
        onPointerDown={(event) => (pressing.current = event.pointerType)}
        onClick={(event) => press(event.nativeEvent)}
      >
        <div className="levels">
          {mounted.map((area) => <LandLevel key={area} {...{ areas, area, width, height }} camera={cameras[area]!} outer={areas[area]!.outer === null ? null : cameras[areas[area]!.outer!]!} depth={pathTo(areas, area).length} stage={layers} />)}
        </div>
        <div className="lettering">
          {mounted.map((area) => (
            <Marks
              key={area} {...{ area, areas, challenges, standingOf, spot, width, height }} marks={marks(area)} camera={cameras[area]!} stage={layers}
              lit={pointed?.within === area ? pointed.target : null}
            />
          ))}
        </div>
      </div>
      {pointed && (
        <div key={pointed.by} ref={pointed.by === "mouse" ? signpost : null} className={pointed.by === "mouse" ? "signpost" : "signpost fixed"} role="status">
          <b>{nameOf(pointed.target)}</b>
          <span>
            {pointed.target < 0 ? "" : t.challenges.count(count)}
            {pointed.by === "finger" && `${pointed.target < 0 ? "" : " · "}${t.world.tapAgain}`}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

/** The land of one level, with what lies around it in a second, coarser drawing. */
const LandLevel = memo(function LandLevel({ areas, area, camera, outer, depth, width, height, stage }: {
  areas: readonly Area[];
  area: number;
  camera: Camera;
  outer: Camera | null;
  depth: number;
  width: number;
  height: number;
  stage: Stage;
}) {
  const { dark } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const cover = useMemo(() => (outer ? coverOf([outer, camera], 1) : coverOf([camera], 0)), [outer, camera]);
  useLayoutEffect(() => {
    const [wider, own] = [...box.current!.children] as [HTMLCanvasElement, HTMLCanvasElement];
    for (const [canvas, from] of [[wider, cover], [own, camera]] as const) {
      [canvas.width, canvas.height] = [Math.round(width * density()), Math.round(height * density())];
      drawLand(canvas.getContext("2d")!, density(), from, camera, areas, area, dark);
    }
  }, [areas, area, camera, cover, width, height, dark]);
  useLayoutEffect(() => stage.add({
    group: area, cover, ready: true, box: box.current!, shown: showing,
    move: (seen, width) => {
      const [wider, own] = [...box.current!.children] as [HTMLElement, HTMLElement];
      carry(wider, cover, seen, width);
      carry(own, camera, seen, width);
    },
  }), [stage, area, camera, cover]);
  return <div ref={box} className="level" style={{ zIndex: depth, visibility: "hidden" }}><canvas /><canvas /></div>;
});

/** The numbers, badges and names of one level, the outline of what is selected, and the spot of the player. */
const Marks = memo(function Marks({ areas, area, challenges, standingOf, marks, lit, spot, camera, width, height, stage }: {
  areas: readonly Area[];
  area: number;
  challenges: readonly Mapped[];
  standingOf: (challenge: number) => Standing;
  marks: readonly Mark[];
  lit: Target | null;
  spot: Spot | null;
  camera: Camera;
  width: number;
  height: number;
  stage: Stage;
}) {
  const box = useRef<HTMLDivElement>(null);
  const scale = width / 2 / camera.reach;
  const outline = useMemo(() => (lit === null || lit < 0 ? "" : outlineOf(areas[lit]!.cells).map((loop) => {
    const corners = Array.from({ length: loop.length / 2 }, (_, i) => `${((loop[i * 2]! - camera.x) * scale + width / 2).toFixed(1)} ${((loop[i * 2 + 1]! - camera.y) * scale + height / 2).toFixed(1)}`);
    return `M${corners.join("L")}Z`;
  }).join("")), [areas, lit, camera, scale, width, height]);
  const here = spot && project(spot);
  const at = here && { left: (here.x - camera.x) * scale + width / 2, top: (here.y - camera.y) * scale + height / 2 };
  useLayoutEffect(() => stage.add({
    group: area, ready: true, box: box.current!, shown: (i, at, last) => nameAt(i, at, last).opacity,
    move: (seen, width, i, at, last) => {
      const scale = carry(box.current!, camera, seen, width);
      const size = (nameAt(i, at, last).size / scale).toFixed(4);
      for (const { style } of box.current!.querySelectorAll<HTMLElement>(":scope > div")) style.transform = `scale(${size})`;
    },
  }), [stage, area, camera, marks, spot]);
  return (
    <div ref={box} className="places" aria-hidden="true">
      {outline && <svg className="lit" viewBox={`0 0 ${width} ${height}`}><path d={outline} /></svg>}
      {at && at.left > 0 && at.left < width && at.top > 0 && at.top < height && <div className="spot" style={at} />}
      {marks.map(({ target, x, y, size, name, named }) => {
        const part = target < 0 ? null : areas[target]!;
        const inside = part === null ? [~target] : [...part.all];
        const badge = part === null || part.kind === "place";
        return (
          <div key={target} className={["mark", part && inside.length === 0 && "empty", lit === target && "chosen"].filter(Boolean).join(" ")} style={{ left: x, top: y, "--symbol": `${size}px` } as React.CSSProperties}>
            {badge && <Badge icon={challenges[inside[0]!]!.icon} standing={standingOf(inside[0]!)} />}
            {part && (badge ? inside.length > 1 : size > 0) && <Count count={inside.length} solved={inside.filter((one) => standingOf(one).level > 0).length} />}
            {named && <b className={named}>{name}</b>}
          </div>
        );
      })}
    </div>
  );
});

/** A number in a hexagon. It is green once all of its challenges are solved. */
function Count({ count, solved }: { count: number; solved: number }) {
  return (
    <span className={solved === count ? "count solved" : "count"}>
      <svg viewBox="-39 -45 78 90"><path d={hexagonPath(0, 0, 41)} /></svg>
      <span>{count}</span>
    </span>
  );
}
