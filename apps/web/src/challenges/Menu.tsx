import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useApp } from "../ui/app";
import { useDropDown } from "../ui/dropDown";
import { say, type Challenge } from "./challenges";
import { Share, useLink } from "./Detail";
import { MOST } from "./format";
import { isOwn } from "./words";

/** An arrow out of a box, a pencil, two sheets, a bin and a tick. */
const ICONS = {
  share: "M6.500 8H4v9h12V8h-2.500M10 12.500V2.500M6.500 6 10 2.500 13.500 6",
  modify: "m3.500 16.500.9-3.900 9.300-9.300 3 3-9.300 9.300ZM11.500 5.500l3 3",
  duplicate: "M7.500 7.500h9v9h-9ZM12.500 7.500v-4h-9v9h4",
  remove: "M3 5.500h14M8 5V3h4v2M5 5.500 6 17h8l1-11.500M8.500 8.500v5.500M11.500 8.500v5.500",
  done: "m4 10.500 4 4 8-9",
};
const Item = ({ icon, children }: { icon: keyof typeof ICONS; children: ReactNode }) => (
  <>
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d={ICONS[icon]} /></svg>
    <span>{children}</span>
  </>
);

/** What can be done with a challenge: a button passes it on, and three dots open the rest, which is to modify it, to make another one out of it, or to remove it. The name of a copy and the question before removing take the place of the list. */
export function Menu({ challenge, login, isKept, onModify, onDuplicate, onRemove }: {
  challenge: Challenge;
  login: string;
  isKept: boolean;
  onModify: (button: Element) => void;
  /** Says whether it worked. It does not if the player has the same copy already. */
  onDuplicate: (title: string, button: Element) => boolean;
  onRemove: (button: Element) => void;
}) {
  const { language, t } = useApp();
  const { open, setOpen, close, box, button } = useDropDown();
  const [step, setStep] = useState<"list" | "name" | "remove">("list");
  const [taken, setTaken] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const link = useLink(useMemo(() => [challenge], [challenge]));
  const title = say(challenge.title, language);
  // One from before challenges named their maker may be the player's own.
  const mayModify = isKept && (isOwn(challenge, login) || challenge.by === undefined);
  const askName = () => {
    // An iPhone shows its keyboard only if the field gets the focus during the tap.
    flushSync(() => {
      setTaken(false);
      setStep("name");
    });
    field.current!.select();
  };
  const duplicate = (event: FormEvent) => {
    event.preventDefault();
    const name = field.current!.value.trim();
    if (name) setTaken(!onDuplicate(name, field.current!));
    else field.current!.focus();
  };
  return (
    <div className="options">
      {/* For one that somebody sent, keeping it comes first. */}
      <Share link={link} title={title} label={t.challenges.share} className={challenge.secret && !isKept ? "quiet share" : "primary share"} face={(text, copied) => <Item icon={copied ? "done" : "share"}>{text}</Item>} />
      <div ref={box} className="drop-down">
        <button
          ref={button} type="button" className="dots" aria-expanded={open} aria-label={t.challenges.options} onClick={() => {
            setStep("list");
            setOpen(!open);
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h.01M10 10h.01M16 10h.01" /></svg>
        </button>
        {/* A tap beside the menu closes it, and does nothing else. */}
        {open && <div className="beside" onClick={() => setOpen(false)} />}
        {open && step === "list" && (
          <ul className="menu" aria-label={t.challenges.options}>
            {mayModify && <li><button type="button" className="item" onClick={({ currentTarget }) => onModify(currentTarget)}><Item icon="modify">{t.challenges.modify}</Item></button></li>}
            <li><button type="button" className="item" onClick={askName}><Item icon="duplicate">{t.challenges.duplicate}</Item></button></li>
            {isKept && <li><button type="button" className="item" onClick={() => setStep("remove")}><Item icon="remove">{t.challenges.remove}</Item></button></li>}
          </ul>
        )}
        {open && step === "name" && (
          <form className="menu" onSubmit={duplicate}>
            <label>{t.challenges.nameOfCopy}
              <span className="field"><input ref={field} defaultValue={nameOfCopy(title, t.challenges.copyOf)} maxLength={MOST.title} enterKeyHint="done" autoComplete="off" onChange={() => setTaken(false)} /></span>
            </label>
            <p role="status">{taken && t.challenges.taken}</p>
            <div className="ends">
              <button type="button" className="quiet" onClick={close}>{t.challenges.builder.cancel}</button>
              <button type="submit" className="primary">{t.challenges.duplicate}</button>
            </div>
          </form>
        )}
        {open && step === "remove" && (
          <div className="menu" role="alert">
            <p>{t.challenges.reallyRemove}</p>
            <div className="ends">
              <button type="button" className="quiet" onClick={close}>{t.challenges.stay}</button>
              <button type="button" className="primary" onClick={({ currentTarget }) => onRemove(currentTarget)}>{t.challenges.remove}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** A long title makes room for what marks it as a copy. */
const nameOfCopy = (title: string, copyOf: (title: string) => string) => copyOf(title.slice(0, MOST.title - copyOf("").length).trimEnd());
