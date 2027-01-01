import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useApp } from "../ui/app";
import { covers, widen, type Camera } from "../world/camera";
import { watchHands, type Grasp } from "../world/hands";
import { density } from "../world/Level";
import { carry } from "../world/stage";
import { isPair } from "../world/tap";
import { Badge, isSolved, type Standing } from "./Badge";
import type { Spot } from "./challenges";
import { GAP, clustersOf, shownAt, type Cluster } from "./clusters";
import { areasOf, drawLand } from "./drawLand";
import { EVERYWHERE, project, titleOf, type Box, type Mapped, type Point, type Site } from "./land";
import { BADGE, NUMBER, namesOf, type Name } from "./names";
import { roamer, type Roamer } from "./roam";

/** The closest view, in kilometres from the middle to a side. */
const CLOSEST = 5;
/** The room around everything, around the area of a challenge and around a spot that was looked for. */
const ROOM = 1.03;
const AREA_ROOM = 1.4;
const NEARBY = 45;
/** A double tap brings the map this much closer. */
const DOUBLE = 2.4;
/** The land is drawn for this much more than the map shows, so that it can move for a while before it has to be drawn again. */
const SPARE = 1.5;
/** A drawing can be enlarged this much until it is too coarse. */
const COARSE = 1.5;
/** The names find new places after this many milliseconds while the map moves. */
const RENAME = 140;

/** Where the map should go. Each wish is a new object. */
export type Wish = { to: "home" | "back" } | { to: "challenge"; challenge: number } | { to: "spot"; spot: Spot };

interface Props {
  challenges: readonly Mapped[];
  sites: readonly Site[];
  /** How far the player is with a challenge. */
  standingOf: (challenge: number) => Standing;
  /** The challenge whose card is open. */
  chosen: number | null;
  wish: Wish | null;
  /** The part of the map that shows once it rests, or null for all of it. */
  onView: (view: Box | null) => void;
  onChallenge: (challenge: number) => void;
  /** The player looks around on the map. */
  onLeave: () => void;
  /** Where the player is, or looks for challenges. */
  spot: Spot | null;
  /** What lies on the map, such as buttons. */
  children: ReactNode;
}

const around = ({ left, right, top, bottom }: Box, height: number, room: number): Camera => ({
  x: (left + right) / 2, y: (top + bottom) / 2, reach: room * Math.max((right - left) / 2, (bottom - top) / 2 / height),
});

/** Central Europe with the local challenges, each where it holds. It zooms and moves freely. Badges that are too close to each other become a number, which comes apart when the map gets closer. */
export function ChallengeMap({ challenges, sites, standingOf, chosen, wish, onView, onChallenge, onLeave, spot, children }: Props) {
  const { country, language, t, dark } = useApp();
  const ground = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const roam = useRef<Roamer | null>(null);
  const clusters = useMemo(() => clustersOf(sites.map(({ spot }) => spot)), [sites]);
  const areas = useMemo(() => areasOf(sites), [sites]);
  const [latest, setLatest] = useState<{ of: readonly Site[]; shown: readonly Cluster[] }>({ of: sites, shown: [] });
  // The numbers in a cluster only mean something for the list that it was made from.
  const shown = latest.of === sites ? latest.shown : [];
  const [names, setNames] = useState<readonly Name[]>([]);
  const [away, setAway] = useState(false);

  useLayoutEffect(() => {
    const target = ground.current!;
    const measure = () => target.clientWidth > 0 && setSize({ width: target.clientWidth, height: target.clientHeight });
    const resized = new ResizeObserver(measure);
    resized.observe(target);
    measure();
    return () => resized.disconnect();
  }, []);

  const home = useMemo(() => around(EVERYWHERE, width === 0 ? 1 : height / width, ROOM), [width, height]);
  /** What the canvas shows. */
  const drawn = useRef<{ from: Camera; dark: boolean } | null>(null);
  const draw = (seen: Camera, resting: boolean) => {
    const before = drawn.current;
    const enlarged = before ? before.from.reach / (seen.reach * SPARE) : Infinity;
    const good = before?.dark === dark && covers(before.from, seen, height / width) && enlarged < COARSE && (!resting || Math.abs(enlarged - 1) < 0.02);
    const target = canvas.current!;
    if (!good) {
      const from = widen(seen, SPARE);
      const [wide, tall] = [width, height].map((side) => Math.round(side * density() * SPARE)) as [number, number];
      if (target.width !== wide || target.height !== tall) [target.width, target.height] = [wide, tall];
      drawLand(target.getContext("2d")!, from, width / 2 / seen.reach, areas, dark);
      drawn.current = { from, dark };
    }
    carry(target, drawn.current!.from, seen, width);
  };
  /** Moves the symbols and names to their places. */
  const place = (seen: Camera) => {
    const scale = width / 2 / seen.reach;
    for (const element of overlay.current!.children as HTMLCollectionOf<HTMLElement>) {
      const { x, y } = element.dataset;
      element.style.transform = `translate(${((Number(x) - seen.x) * scale + width / 2).toFixed(2)}px, ${((Number(y) - seen.y) * scale + height / 2).toFixed(2)}px)`;
    }
  };
  const named = useRef(0);
  const nameOf = (id: string) => {
    const area = country.file.country.id === id ? country.file.country : country.areas.find((area) => area.id === id)!;
    return language === "de" ? area.local : area.name;
  };
  const rename = (seen: Camera, shown: readonly Cluster[]) => {
    named.current = performance.now();
    setNames(namesOf(shown, seen, width, height, (challenge) => titleOf(challenges[challenge]!, language), nameOf));
  };
  const onShow = useEffectEvent((seen: Camera, resting: boolean) => {
    draw(seen, resting);
    place(seen);
    const now = shownAt(clusters, width / 2 / seen.reach);
    const same = now.length === shown.length && now.every((cluster, i) => cluster === shown[i]);
    if (!same) setLatest({ of: sites, shown: now });
    if (!same || resting || performance.now() - named.current > RENAME) rename(seen, now);
    const isAway = seen.reach < home.reach * 0.985;
    if (isAway !== away) setAway(isAway);
    if (!resting) return;
    const tall = (seen.reach * height) / width;
    onView(isAway ? { left: seen.x - seen.reach, right: seen.x + seen.reach, top: seen.y - tall, bottom: seen.y + tall } : null);
  });
  const onHome = useEffectEvent(() => home);
  const onHeight = useEffectEvent(() => height / width);
  const sized = width > 0;
  useLayoutEffect(() => {
    if (!sized) return;
    const own = roamer({
      home: () => onHome(), closest: CLOSEST, height: () => onHeight(), show: (...view) => onShow(...view),
      still: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    roam.current = own;
    return () => {
      own.stop();
      roam.current = null;
    };
  }, [sized]);
  // New symbols and names have to be at their places before they show.
  useLayoutEffect(() => {
    if (roam.current) place(roam.current.view());
  }, [shown, names, spot, width, height]);
  useLayoutEffect(() => {
    drawn.current = null;
    roam.current?.refresh();
  }, [areas, dark, language, width, height]);

  /** The view from before a card was opened. */
  const before = useRef<Camera | null>(null);
  const onWish = useEffectEvent((wish: Wish) => {
    const map = roam.current;
    if (!map) return;
    if (wish.to === "challenge") {
      before.current ??= map.view();
      return map.go(around(sites[wish.challenge]!.box, height / width, AREA_ROOM));
    }
    if (wish.to === "spot") map.go({ ...project(wish.spot), reach: NEARBY });
    else map.go(wish.to === "back" ? before.current ?? home : home);
    before.current = null;
  });
  useEffect(() => {
    if (wish && sized) onWish(wish);
  }, [wish, sized]);

  const onMap = (x: number, y: number) => {
    const box = ground.current!.getBoundingClientRect();
    return { left: ((x - box.left) * 2) / box.width - 1, top: ((y - box.top) * 2 - box.height) / box.width };
  };
  const [touched, setPointed] = useState<Cluster | null>(null);
  const pointed = touched && shown.includes(touched) ? touched : null;
  const grasp: Omit<Grasp, "free"> = {
    take(x, y) {
      const { left, top } = onMap(x, y);
      roam.current?.take(left, top);
      setPointed(null);
    },
    pull(zoom, x, y, stepped) {
      const { left, top } = onMap(x, y);
      roam.current?.pull(zoom, left, top, stepped);
    },
    release: (pace) => roam.current?.release(pace),
    canLeave: () => roam.current !== null && roam.current.view().reach < home.reach * 0.999,
  };
  const onGrasp = useEffectEvent(() => grasp);
  useEffect(() => watchHands(ground.current!, {
    take: (...at) => onGrasp().take(...at),
    pull: (...to) => onGrasp().pull(...to),
    release: (...how) => onGrasp().release(...how),
    canLeave: () => onGrasp().canLeave(),
    free: true,
  }), []);

  /** The symbol at a point of the page. */
  const symbolAt = ({ clientX, clientY }: { clientX: number; clientY: number }): Cluster | null => {
    const seen = roam.current?.view();
    if (!seen) return null;
    const { left, top } = onMap(clientX, clientY);
    const scale = width / 2 / seen.reach;
    const [x, y] = [seen.x + left * seen.reach, seen.y + top * seen.reach];
    return shown.map((cluster) => ({ cluster, far: Math.hypot(cluster.x - x, cluster.y - y) * scale }))
      .filter(({ cluster, far }) => far < (cluster.members.length > 1 ? NUMBER : BADGE) / 2 + 5).sort((a, b) => a.far - b.far)[0]?.cluster ?? null;
  };
  const point = (event: ReactPointerEvent) => {
    if (event.pointerType !== "touch" && event.buttons === 0) setPointed(symbolAt(event));
  };
  const lastTap = useRef<{ x: number; y: number; time: number; region: null; action: null } | null>(null);
  const press = ({ clientX, clientY, timeStamp }: MouseEvent) => {
    const map = roam.current;
    const symbol = symbolAt({ clientX, clientY });
    const tap = { x: clientX, y: clientY, time: timeStamp, region: null, action: null };
    const second = isPair(lastTap.current, tap);
    lastTap.current = second || symbol ? null : tap;
    if (!map) return;
    if (symbol && symbol.members.length === 1) return onChallenge(symbol.members[0]!);
    if (symbol) {
      // All of its badges fit on the map then, and it has come apart.
      const spots: Point[] = symbol.members.map((member) => sites[member]!.spot);
      const [xs, ys] = [spots.map(({ x }) => x), spots.map(({ y }) => y)];
      const view = around({ left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }, height / width, 1.45);
      before.current = null;
      onLeave();
      return map.go({ ...view, reach: Math.min(view.reach, (width / 2) * (symbol.apart / GAP) * 0.8) });
    }
    if (!second) return;
    const { left, top } = onMap(clientX, clientY);
    const seen = map.view();
    const reach = Math.max(CLOSEST, seen.reach / DOUBLE);
    map.go({ x: seen.x + left * (seen.reach - reach), y: seen.y + top * (seen.reach - reach), reach });
  };

  const here = spot && project(spot);
  return (
    <div className="world challenge-map">
      <div
        ref={ground}
        className={`ground ${pointed ? "pointing" : ""} ${away ? "away" : ""}`}
        onPointerMove={point}
        onPointerLeave={() => setPointed(null)}
        onClick={(event) => press(event.nativeEvent)}
      >
        <canvas ref={canvas} />
        <div ref={overlay} className="symbols" aria-hidden="true">
          {here && <div className="spot" data-x={here.x} data-y={here.y} />}
          {names.map(({ key, kind, text, x, y, below, edge }) => <div key={key} className={`name ${kind}`} data-x={x} data-y={y}><b className={edge} style={{ top: below }}>{text}</b></div>)}
          {shown.map((cluster) => {
            const { x, y, members } = cluster;
            const [first] = members;
            return (
              <div key={members.join()} className={["symbol", cluster === pointed && "pointed", members.length === 1 && first === chosen && "chosen"].filter(Boolean).join(" ")} data-x={x} data-y={y}>
                {members.length === 1 ? <Badge icon={challenges[first!]!.icon} standing={standingOf(first!)} /> : (
                  <span className={members.every((one) => isSolved(standingOf(one))) ? "cluster solved" : "cluster"}>{members.length}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {children}
      {pointed && <p className="signpost fixed"><b>{pointed.members.length === 1 ? titleOf(challenges[pointed.members[0]!]!, language) : t.challenges.count(pointed.members.length)}</b></p>}
    </div>
  );
}
