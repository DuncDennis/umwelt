import { tierOf, type AreaView } from "../data/country";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import type { NewFind } from "./finds";

export const countNews = (news: readonly NewFind[]) => news.reduce((sum, { finds }) => sum + finds.length, 0);

/** Leads back to the new finds at which the player has not looked yet. They stay behind their mist, so that nothing is given away. */
export function NewsButton({ news, view, onOpen }: { news: readonly NewFind[]; view: AreaView; onOpen: () => void }) {
  const { country, t } = useApp();
  return (
    <button type="button" className="to-news" onClick={onOpen}>
      <span className="misty">
        {news.slice(0, 3).map(({ taxon }) => <SpeciesIcon key={country.file.taxa.id[taxon]} species={taxon} frame={tierOf(view, taxon)} open={0} />)}
      </span>
      <span>
        <b>{t.reveal.count(countNews(news))}</b>
        <small>{t.reveal.waiting}</small>
      </span>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
    </button>
  );
}

/** Their number, beside the name of the page with the finds. */
export function NewsCount({ news }: { news: readonly NewFind[] }) {
  const { t } = useApp();
  if (news.length === 0) return null;
  const count = countNews(news);
  return <><b className="news-count" aria-hidden="true">{t.number(count)}</b><span className="hidden">, {t.reveal.count(count)}</span></>;
}
