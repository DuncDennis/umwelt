import { useEffect, useMemo, useRef, useState } from "react";
import type { Game } from "../game/useGame";
import { photoOf } from "../hex/portrait";
import { keepPainted, density } from "../hex/SpeciesIcon";
import { inTurn } from "../hex/turns";
import type { Pixels } from "../host";
import { useApp } from "../ui/app";
import { Badge } from "./Badge";
import { castOf } from "./cast";
import { bestOf, type Challenge, type Progress } from "./challenges";
import { MOST_SHOWN, drawEmpty, drawPhoto, drawSign, piecesOf } from "./collage";
import { areasOf, around, drawLand } from "./drawLand";
import { EVERYWHERE, type Site } from "./land";

/** The room around the area of a challenge, and around all of Central Europe. */
const ROOM = 1.5;
const WHOLE_ROOM = 1.04;

/** The top of the card of a challenge: its badge on a collage of the species to find. Without any photo, it lies on the land where finds count. */
export function Stage({ challenge, progress, site, game }: { challenge: Challenge; progress: Progress; site: Site | null; game: Game }) {
  const { country, tags } = useApp();
  const { viewOf } = game;
  const species = useMemo(() => {
    const whole = viewOf(country.file.country.id);
    return castOf(country, tags, challenge.goals, whole, site ? site.where.map(viewOf) : [whole], MOST_SHOWN);
  }, [country, tags, challenge, site, viewOf]);
  const [bare, setBare] = useState(false);
  return (
    <div className="stage">
      {bare || species.length === 0 ? <Land site={site} /> : <Collage species={species} progress={progress} onMissing={() => setBare(true)} />}
      <Badge icon={challenge.icon} standing={progress} />
    </div>
  );
}

/** Photos of species, with a sign on those that the player has found. */
function Collage({ species, progress, onMissing }: {
  species: readonly number[];
  progress: Progress;
  /** Not one of the photos came. */
  onMissing: () => void;
}) {
  const { country, photos, dark } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const best = useMemo(() => bestOf(progress.goals.flatMap(({ finds }) => finds)), [progress]);
  /** The photos that are there, by species. They stay when something else changes. */
  const ready = useRef(new Map<number, Pixels>());
  useEffect(() => {
    /** Goes up with every new size, so that the photos for an earlier one do not draw any more. */
    let latest = 0;
    const stop = keepPainted(canvas.current!, () => {
      if (!canvas.current) return;
      const { clientWidth: width, clientHeight: height } = canvas.current;
      if (width === 0 || height === 0) return;
      const mine = ++latest;
      const pixels = density();
      canvas.current.width = Math.round(width * pixels);
      canvas.current.height = Math.round(height * pixels);
      const context = canvas.current.getContext("2d")!;
      context.scale(pixels, pixels);
      const pieces = piecesOf(species.length, width, height);
      drawEmpty(context, pieces, width, height, dark);
      const shown = pieces.slice(0, species.length).map((piece, i) => ({ piece, one: species[i]! }));
      const draw = ({ piece, one }: (typeof shown)[number]) => {
        const photo = ready.current.get(one);
        if (photo) drawPhoto(context, piece, photo);
        const find = best.get(one);
        if (find) drawSign(context, piece, find.confirmed);
      };
      shown.forEach(draw);
      void Promise.allSettled(shown.map(async (at) => {
        const photo = await photoOf(country, photos, at.one, Math.max(at.piece.width, at.piece.height) * pixels);
        await inTurn(() => {
          if (mine !== latest || ready.current.get(at.one) === photo) return;
          ready.current.set(at.one, photo);
          draw(at);
        });
      })).then((all) => mine === latest && ready.current.size === 0 && all.every(({ status }) => status === "rejected") && onMissing());
    });
    return () => {
      latest = -1;
      stop();
    };
  }, [species, best, country, photos, dark]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

function Land({ site }: { site: Site | null }) {
  const { dark } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const areas = useMemo(() => areasOf(site ? [site] : []), [site]);
  useEffect(() => keepPainted(canvas.current!, () => {
    if (!canvas.current) return;
    const { clientWidth: width, clientHeight: height } = canvas.current;
    if (width === 0 || height === 0) return;
    canvas.current.width = Math.round(width * density());
    canvas.current.height = Math.round(height * density());
    const from = site ? around(site.box, height / width, ROOM) : around(EVERYWHERE, height / width, WHOLE_ROOM);
    drawLand(canvas.current.getContext("2d")!, from, width / 2 / from.reach, areas, dark);
  }), [site, areas, dark]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
