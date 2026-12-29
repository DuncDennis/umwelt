import { ROOT, commonName, genusTotal, shortName, speciesTotal, type AreaView } from "../data/country";
import { articleUrl, textFor, useGroupTexts, type GroupText } from "../data/texts";
import { Emblem } from "../hex/Emblem";
import { useApp } from "../ui/app";
import { Lineage } from "./Lineage";
import { MapButton } from "./MapButton";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** The first words on the group that fills the map. They open its card. */
export function GroupTeaser({ taxon, view, onOpen }: { taxon: number; view: AreaView; onOpen: () => void }) {
  const { country, language, t } = useApp();
  const texts = useGroupTexts(language);
  const { id, rank } = country.file.taxa;
  const own = taxon !== ROOT && texts && texts !== "failed" ? texts[id[taxon]!] : undefined;
  return (
    <button type="button" className="teaser" onClick={onOpen}>
      <span>
        {taxon === ROOT ? t.group.allLife : own ? own[0] : texts && `${t.ranks[rank[taxon]!]}: ${t.group.reported(speciesTotal(view, taxon), genusTotal(country, view, taxon))}`}
      </span>
      <b>{t.group.more}</b>
    </button>
  );
}

/** What an unlocked group is, and what its rank means. Locked groups have no such card, because they stay a secret. */
export function GroupCard({ taxon, game, returns, onMap, onGroup, onClose }: {
  taxon: number;
  game: Game;
  /** See Sheet. */
  returns?: boolean | undefined;
  /** Shows the group on the map. */
  onMap: (taxon: number) => void;
  onGroup: (taxon: number) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const rank = taxa.rank[taxon]!;
  const name = commonName(country, taxon, language);
  const local = language === "en" ? taxa.de[taxon] : "";
  const texts = useGroupTexts(language);
  const found = texts && texts !== "failed" ? textFor(country, texts, taxon) : null;
  const whole = game.viewOf(country.file.country.id);
  return (
    <Sheet label={name} className="group-card" returns={returns} onClose={onClose}>
      <div className="group-icon"><Emblem taxon={taxon} fine /></div>
      <h2>{shortName(name, language)}</h2>
      <p className="names">
        <span className="rank">{t.ranks[rank]}</span>
        {taxa.name[taxon] !== name && <i>{taxa.name[taxon]}</i>}
        {local && local !== name && <span>{local}</span>}
      </p>
      <div className="ways"><MapButton onClick={() => onMap(taxon)} /></div>
      {texts === "failed" && <p>{t.group.failed}</p>}
      {found && found.about !== taxon && (
        <p>{t.group.noText(rank)} {t.group.instead(taxa.rank[found.about]!, shortName(commonName(country, found.about, language), language))}</p>
      )}
      {found && <Article text={found.text} />}
      <p>
        {t.group.reported(speciesTotal(whole, taxon), genusTotal(country, whole, taxon))}{" "}
        {t.group.found(game.found.get(taxon) ?? 0)}
      </p>
      <h3>{t.group.what[rank]!.title}</h3>
      <p>{t.group.what[rank]!.text}</p>
      <h3>{t.group.branch}</h3>
      <Lineage taxon={taxon} unlocked={game.unlocked} onGroup={onGroup} />
      <p>
        <a href={`https://www.inaturalist.org/taxa/${taxa.id[taxon]}`} target="_blank" rel="noreferrer">{t.group.page}</a>
      </p>
    </Sheet>
  );
}

/** The text with the credit that its licence asks for. */
export function Article({ text }: { text: GroupText }) {
  const { language, t } = useApp();
  const [words, , from] = text;
  return (
    <>
      <p className="article">{words}</p>
      <p className="credit">
        {from ? t.group.translated : t.group.adapted}{" "}
        <a href={articleUrl(text, language)} target="_blank" rel="noreferrer">{t.group.article}</a>,{" "}
        <a href={`https://creativecommons.org/licenses/by-sa/4.0/deed.${language}`} target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
      </p>
    </>
  );
}
