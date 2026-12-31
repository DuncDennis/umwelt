import { useEffect, useRef, useState } from "react";
import { useApp } from "../ui/app";
import { dissolve, mistOf } from "./mist";
import { keepPainted } from "./SpeciesIcon";

/** Mist in the colours of a species that hides its large photo. Once it `lifts`, it dissolves and is gone. */
export function PhotoMist({ species, lifts }: { species: number; lifts: boolean }) {
  const { inkOf } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);
  const ink = inkOf(species);
  useEffect(() => {
    if (gone) return;
    let open = 0;
    const draw = () => {
      if (!canvas.current) return;
      const { clientWidth: width, clientHeight: height } = canvas.current;
      const context = canvas.current.getContext("2d")!;
      context.clearRect(0, 0, width, height);
      context.imageSmoothingQuality = "high";
      const side = Math.max(width, height);
      context.drawImage(mistOf(ink, species, open), (width - side) / 2, (height - side) / 2, side, side);
    };
    const stop = keepPainted(canvas.current!, () => {
      if (!canvas.current) return;
      // It is soft, so one pixel of the canvas for each of the page is enough.
      canvas.current.width = canvas.current.clientWidth;
      canvas.current.height = canvas.current.clientHeight;
      draw();
    });
    const halt = lifts ? dissolve((now) => {
      open = now;
      if (open === 1) setGone(true);
      else draw();
    }) : () => {};
    return () => {
      stop();
      halt();
    };
  }, [ink, species, lifts, gone]);
  return gone ? null : <canvas ref={canvas} className="mist" aria-hidden="true" />;
}
