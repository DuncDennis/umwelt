import { useRef, useState } from "react";
import cuts from "../../icons/woodcut.json";
import { Sheet, closeSheet } from "../game/Sheet";
import { useApp } from "../ui/app";
import { Badge, NOT_STARTED } from "./Badge";
import { Easel, TOOLS, type Tool } from "./Easel";
import { LogoPicture, usePrints } from "./LogoPicture";
import { ALL_BACKS, ALL_COLOURS, COLOURS, EMPTY_DOTS, MIRRORS, SAMPLES, anyColours, anyFlower, codeOf, mirrored, parseLogo, type Back, type Colour, type Logo, type Painting, type Print } from "./logo";
import "./logo.css";

/** The names of the drawings by what they show. */
const groups = Object.values(cuts.groups);
const KINDS = {
  animals: [...new Set(groups.filter(({ kingdom }) => kingdom === "animals").map(({ drawing }) => drawing))],
  plants: [...new Set(groups.filter(({ kingdom }) => kingdom === "plants").map(({ drawing }) => drawing))],
  fungi: [...new Set(groups.filter(({ kingdom }) => kingdom === "fungi").map(({ drawing }) => drawing))],
  tags: Object.values(cuts.tags).flatMap(({ drawings }) => drawings),
};
type Kind = keyof typeof KINDS;
/** The colours with which a drawing starts. */
const START: Record<Kind, Print> = {
  animals: { kind: "print", colour: "a", ground: "k", back: "b" },
  plants: { kind: "print", colour: "l", ground: "b", back: "b" },
  fungi: { kind: "print", colour: "e", ground: "j", back: "b" },
  tags: { kind: "print", colour: "c", ground: "i", back: "b" },
};
const kindOf = (icon: string) => (Object.keys(KINDS) as Kind[]).find((kind) => KINDS[kind].includes(icon)) ?? "plants";

const BLANK: Painting = { kind: "paint", mirror: "2", ground: "j", back: "b", dots: EMPTY_DOTS };

/** What the player made. A drawing is also the icon, which shows wherever the logo cannot. */
export interface MadeLogo {
  icon?: string;
  logo: string;
}

/** A panel in which the player makes the logo of a challenge. Closing it in any way keeps what was made, or gives null if nothing changed. */
export function LogoMaker({ icon: before, logo: code, goals, onClose }: {
  icon: string;
  logo: string | null;
  /** The drawings of the goals. */
  goals: readonly string[];
  onClose: (made: MadeLogo | null) => void;
}) {
  const { t } = useApp();
  const l = t.challenges.builder.logo;
  const [start] = useState(() => parseLogo(code ?? undefined));
  const [kind, setKind] = useState<Logo["kind"]>(start?.kind ?? "print");
  const [icon, setIcon] = useState(before);
  const [print, setPrint] = useState<Print>(start?.kind === "print" ? start : START[kindOf(before)]);
  const [painting, setPainting] = useState<Painting>(start?.kind === "paint" ? start : BLANK);
  const [touched, setTouched] = useState(false);
  const logo = kind === "print" ? print : painting;

  const changePrint = (part: Partial<Print>) => {
    setTouched(true);
    setPrint((print) => ({ ...print, ...part }));
  };
  const changePainting = (part: Partial<Painting>) => {
    setTouched(true);
    setPainting((painting) => ({ ...painting, ...part }));
  };
  const change = (part: { ground?: Colour; back?: Back }) => (kind === "print" ? changePrint(part) : changePainting(part));
  /** An empty easel is no logo yet. */
  const made = (): MadeLogo | null =>
    (!touched || (kind === "paint" && painting.dots === EMPTY_DOTS) ? null : { ...(kind === "print" && { icon }), logo: codeOf(logo) });

  return (
    <Sheet label={l.title} className="logo-maker" onClose={() => onClose(made())}>
      <div className="logo-head">
        <Badge icon={icon} logo={codeOf(logo)} standing={NOT_STARTED} />
        <h2>{l.title}</h2>
      </div>
      <Switch label={l.title} options={(["print", "paint"] as const).map((one) => [one, l.kinds[one]])} value={kind} onChange={(one) => {
        setTouched(true);
        setKind(one);
      }} />
      {kind === "print" ? (
        <>
          <Drawings icon={icon} goals={goals} onPick={(next) => {
            // Until the player chooses colours, each drawing comes with its own.
            if (!touched && !start) setPrint(START[kindOf(next)]);
            setIcon(next);
            setTouched(true);
          }} />
          <h3>{l.colour}</h3>
          <Swatches label={l.colour} value={print.colour} onChange={(colour) => changePrint({ colour })} />
        </>
      ) : <Studio painting={painting} onChange={changePainting} />}
      <h3>{l.ground}</h3>
      <Swatches label={l.ground} value={logo.ground} onChange={(ground) => change({ ground })} />
      <ul className="logo-backs">
        {ALL_BACKS.map((back, i) => (
          <li key={back}>
            <button type="button" aria-pressed={back === logo.back} onClick={() => change({ back })}>
              <LogoPicture logo={{ kind: "print", colour: "a", ground: logo.ground, back }} />
              <small>{l.backs[i]}</small>
            </button>
          </li>
        ))}
      </ul>
      {kind === "print" && <button type="button" className="quiet" onClick={() => changePrint(anyColours())}>{l.anyColours}</button>}
      <button type="button" className="primary" onClick={({ currentTarget }) => void closeSheet(currentTarget)}>{l.done}</button>
    </Sheet>
  );
}

function Drawings({ icon, goals, onPick }: { icon: string; goals: readonly string[]; onPick: (icon: string) => void }) {
  const { t } = useApp();
  const l = t.challenges.builder.logo;
  const prints = usePrints();
  const from = (["goals", "animals", "plants", "fungi", "tags"] as const).filter((one) => one !== "goals" || goals.length > 0);
  const [shown, setShown] = useState<(typeof from)[number]>(goals.includes(icon) ? "goals" : kindOf(icon));
  const names = shown === "goals" ? goals : KINDS[shown];
  return (
    <>
      <h3>{l.picture}</h3>
      <div className="logo-from" role="group" aria-label={l.picture}>
        {from.map((one) => <button key={one} type="button" aria-pressed={one === shown} onClick={() => setShown(one)}>{l.from[one]}</button>)}
      </div>
      <ul key={shown} className="logo-pictures">
        {prints && names.map((name, i) => (
          <li key={name}>
            <button type="button" aria-label={l.drawing(i + 1)} aria-pressed={name === icon} onClick={() => onPick(name)}>
              <LogoPicture logo={START[kindOf(name)]} cells={prints[name]} patient />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The easel with all that belongs to it. */
function Studio({ painting, onChange }: { painting: Painting; onChange: (part: Partial<Painting>) => void }) {
  const { t } = useApp();
  const l = t.challenges.builder.logo;
  const [tool, setTool] = useState<Tool>("fine");
  const [colour, setColour] = useState<Colour>("e");
  const before = useRef<Painting[]>([]);
  const [undoable, setUndoable] = useState(false);
  const keep = () => {
    if (before.current.at(-1) !== painting) before.current.push(painting);
    setUndoable(true);
  };
  const changeAll = (part: Partial<Painting>) => {
    keep();
    onChange(part);
  };
  return (
    <>
      <Easel label={l.easel} painting={painting} tool={tool} colour={colour} onStart={keep} onDots={(dots) => onChange({ dots })} />
      <Swatches label={l.brush} value={tool === "erase" ? null : colour} onChange={(colour) => {
        setColour(colour);
        if (tool === "erase") setTool("fine");
      }} />
      <div className="logo-tools">
        {TOOLS.map((one) => <button key={one} type="button" className="quiet" aria-pressed={one === tool} onClick={() => setTool(one)}>{l.tools[one]}</button>)}
        <button type="button" className="quiet" disabled={!undoable} onClick={() => {
          const last = before.current.pop();
          setUndoable(before.current.length > 0);
          if (last) onChange(last);
        }}>{l.undo}</button>
        <button type="button" className="quiet" disabled={painting.dots === EMPTY_DOTS} onClick={() => changeAll({ dots: EMPTY_DOTS })}>{l.clear}</button>
      </div>
      <h3>{l.mirror}</h3>
      <Switch label={l.mirror} options={MIRRORS.map((one) => [one, l.mirrors[one]])} value={painting.mirror} onChange={(mirror) => changeAll({ mirror, dots: mirrored(painting.dots, mirror) })} />
      <h3>{l.samples}</h3>
      <ul className="logo-samples">
        {SAMPLES.map((code, i) => {
          const sample = parseLogo(code)!;
          return <li key={code}><button type="button" aria-label={l.sample(i + 1)} onClick={() => changeAll(sample as Painting)}><LogoPicture logo={sample} /></button></li>;
        })}
      </ul>
      <button type="button" className="quiet" onClick={() => changeAll(anyFlower())}>{l.anyFlower}</button>
    </>
  );
}

function Switch<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="switch" role="group" aria-label={label}>
      {options.map(([one, name]) => <button key={one} type="button" aria-pressed={one === value} onClick={() => one !== value && onChange(one)}>{name}</button>)}
    </div>
  );
}

function Swatches({ label, value, onChange }: { label: string; value: Colour | null; onChange: (colour: Colour) => void }) {
  const { t } = useApp();
  return (
    <div className="swatches" role="group" aria-label={label}>
      {ALL_COLOURS.map((colour, i) => <button key={colour} type="button" aria-label={t.challenges.builder.logo.colours[i]} aria-pressed={colour === value} style={{ background: COLOURS[colour] }} onClick={() => onChange(colour)} />)}
    </div>
  );
}
