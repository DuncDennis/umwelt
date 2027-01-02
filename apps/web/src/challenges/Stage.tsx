import { useEffect, useMemo, useRef } from "react";
import { keepPainted, density } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import { Badge, type Standing } from "./Badge";
import { areasOf, around, drawLand } from "./drawLand";
import { EVERYWHERE, type Site } from "./land";

/** The room around the area of a challenge, and around all of Central Europe. */
const ROOM = 1.5;
const WHOLE_ROOM = 1.04;

/** The top of the card of a challenge: its badge on the land where finds count. Without a `site`, that is all of Central Europe. */
export function Stage({ icon, logo, standing, site }: { icon: string; logo?: string | undefined; standing: Standing; site: Site | null }) {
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
  return (
    <div className="stage">
      <canvas ref={canvas} aria-hidden="true" />
      <Badge icon={icon} logo={logo} standing={standing} />
    </div>
  );
}
