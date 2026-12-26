import { useDeferredValue, useMemo, useState } from "react";
import { commonName, isSpecies, tierOf, type AreaView, type Country } from "../data/country";
import { useAtlas } from "./atlas";
import { TierIcon } from "./TierIcon";

const LIMIT = 12;

export interface Hit {
  taxon: number;
  /** The name that matched, which may be in the other language. */
  label: string;
}

/** 0 for no match, and more the closer a name is to the query. */
function matchScore(label: string, query: string): number {
  const text = label.toLocaleLowerCase();
  const at = text.indexOf(query);
  if (at < 0) return 0;
  if (text.length === query.length) return 5;
  const startsWord = at === 0 || /[^\p{L}]/u.test(text[at - 1]!);
  const end = at + query.length;
  const endsWord = end === text.length || /[^\p{L}]/u.test(text[end]!);
  if (startsWord && endsWord) return 4;
  return startsWord ? 3 : endsWord ? 2 : 1;
}

export function searchTaxa(country: Country, view: AreaView, query: string): Hit[] {
  const text = query.trim().toLocaleLowerCase();
  if (text.length < 2) return [];
  const { name, en, de } = country.file.taxa;
  const hits: (Hit & { score: number })[] = [];
  for (let taxon = 0; taxon < country.size; taxon++) {
    if (!view.species[taxon]) continue;
    let best = { score: 0, label: "" };
    for (const label of [en[taxon]!, de[taxon]!, name[taxon]!]) {
      const score = matchScore(label, text);
      if (score > best.score) best = { score, label };
    }
    if (best.score > 0) hits.push({ taxon, ...best });
  }
  return hits
    .sort((a, b) => b.score - a.score || view.records[b.taxon]! - view.records[a.taxon]!)
    .slice(0, LIMIT);
}

export function Search({ view, onOpen }: { view: AreaView; onOpen: (taxon: number) => void }) {
  const { country, language } = useAtlas();
  const [query, setQuery] = useState("");
  const wanted = useDeferredValue(query);
  const hits = useMemo(() => searchTaxa(country, view, wanted), [country, view, wanted]);
  const open = (taxon: number) => {
    setQuery("");
    onOpen(taxon);
  };
  return (
    <div className="search">
      <input
        type="search"
        value={query}
        placeholder="Find a species or group"
        aria-label="Find a species or group"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && hits[0] !== undefined) open(hits[0].taxon);
          if (event.key === "Escape") setQuery("");
        }}
      />
      {query.trim().length >= 2 && (
        <ul className="hits">
          {hits.length === 0 && <li className="nothing">Nothing with that name has records here.</li>}
          {hits.map(({ taxon, label }) => (
            <li key={taxon}>
              <button type="button" onClick={() => open(taxon)}>
                {isSpecies(country, taxon) ? <TierIcon tier={tierOf(view, taxon)} /> : <span className="group-mark" />}
                <span>{commonName(country, taxon, language)}</span>
                {label !== commonName(country, taxon, language) && label !== country.file.taxa.name[taxon] && <small>{label}</small>}
                <i>{country.file.taxa.name[taxon]}</i>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
