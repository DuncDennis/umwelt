import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ROOT, commonName, indexCountry, isSpecies, lineage, presentChildren, settle, speciesTotal, tierTotals, viewArea,
  type AreaView, type Country, type CountryFile, type Language, type PhotoFile,
} from "./data/country";
import { formatPlace, parsePlace, type Place } from "./data/location";
import { AtlasContext } from "./ui/atlas";
import { BranchList, SpeciesList } from "./ui/Lists";
import { Search } from "./ui/Search";
import { SpeciesSheet } from "./ui/SpeciesSheet";
import { TierLegend } from "./ui/TierLegend";
import { TreeView } from "./ui/TreeView";

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json() as Promise<T>;
}

export function App() {
  const [data, setData] = useState<{ country: Country; photos: PhotoFile }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    Promise.all([load<CountryFile>("DE.json"), load<PhotoFile>("DE-photos.json")]).then(
      ([file, photos]) => setData({ country: indexCountry(file), photos }),
      () => setFailed(true),
    );
  }, []);
  if (failed) return <p className="notice">The species data did not load. Check your connection and reload the page.</p>;
  if (!data) return <p className="notice">Growing the tree…</p>;
  return <Explorer {...data} />;
}

function Explorer({ country, photos }: { country: Country; photos: PhotoFile }) {
  const home: Place = { area: country.file.country.id, taxon: 0, species: null };
  const read = useCallback((): Place => {
    const place = parsePlace(location.hash);
    if (!place || !country.areas.some(({ id }) => id === place.area)) return home;
    const known = (id: number) => id === 0 || country.positionOf.has(id);
    return {
      area: place.area,
      taxon: known(place.taxon) ? place.taxon : 0,
      species: place.species !== null && country.positionOf.has(place.species) ? place.species : null,
    };
  }, [country]);

  const [place, setPlace] = useState(read);
  const [language, setLanguage] = useState<Language>("en");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [tab, setTab] = useState<"branches" | "species">("branches");
  const list = useRef<HTMLElement>(null);

  useEffect(() => {
    const follow = () => setPlace(read());
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, [read]);

  const go = (change: Partial<Place>) => {
    const next = { ...place, ...change };
    setPlace(next);
    if (formatPlace(next) !== location.hash) location.hash = formatPlace(next);
  };

  /** Closing the sheet replaces its address, so that going back does not open it again. */
  const closeSpecies = () => {
    const next = { ...place, species: null };
    setPlace(next);
    history.replaceState(null, "", formatPlace(next));
  };

  const viewOf = useMemo(() => {
    const cache = new Map<string, AreaView>();
    return (area: string) => {
      if (!cache.has(area)) cache.set(area, viewArea(country, area));
      return cache.get(area)!;
    };
  }, [country]);

  const { id: ids } = country.file.taxa;
  const view = viewOf(place.area);
  const taxon = place.taxon === 0 ? ROOT : country.positionOf.get(place.taxon)!;
  const total = speciesTotal(view, taxon);
  const counts = tierTotals(view, taxon);
  const area = country.areas.find(({ id }) => id === place.area)!;
  const atlas = useMemo(() => ({ country, photos, language }), [country, photos, language]);

  const open = (target: number) => {
    if (target === ROOT) return go({ taxon: 0, species: null });
    if (isSpecies(country, target)) return go({ species: ids[target]! });
    go({ taxon: ids[settle(country, view, target)]!, species: null });
  };

  const path = [ROOT, ...lineage(country, taxon)];
  const current = path.at(-1)!;

  return (
    <AtlasContext value={atlas}>
      <header className="top">
        <span className="brand">Umwelt</span>
        <Search view={view} onOpen={open} />
        <label className="area">
          <span className="hidden">Region</span>
          <select value={place.area} onChange={(event) => go({ area: event.target.value })}>
            {country.areas.map(({ id, name, local }) => (
              <option key={id} value={id}>{language === "de" ? local : name}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="language"
          aria-label={language === "en" ? "Show German names" : "Show English names"}
          onClick={() => setLanguage(language === "en" ? "de" : "en")}
        >
          {language === "en" ? "EN" : "DE"}
        </button>
      </header>

      <main>
        <section className="scene">
          <nav aria-label="Position in the tree" className="crumbs">
            {path.slice(0, -1).map((step) => {
              const choice = presentChildren(country, view, step).length > 1;
              const name = commonName(country, step, language);
              return choice
                ? <button key={step} type="button" onClick={() => open(step)}>{name}</button>
                : <span key={step}>{name}</span>;
            })}
          </nav>
          <h1>{commonName(country, current, language)}</h1>
          <p className="summary">
            {total.toLocaleString("en")} species recorded in {language === "de" ? area.local : area.name}
          </p>
          {total > 0 ? (
            <TreeView
              taxon={taxon}
              view={view}
              highlight={highlight}
              onOpen={open}
              onMore={() => {
                setTab("branches");
                list.current?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          ) : (
            <p className="notice">Nothing on this branch has confirmed records in {area.name}.</p>
          )}
          <TierLegend counts={counts} selected={highlight} onSelect={setHighlight} />
        </section>

        <section className="list" ref={list}>
          <div className="shortcuts" role="group" aria-label="Familiar groups">
            {country.shortcuts.filter(({ taxon: t }) => view.species[t]).map(({ taxon: t, label }) => (
              <button key={t} type="button" aria-pressed={path.includes(t)} onClick={() => open(t)}>
                {language === "de" ? commonName(country, t, language) : label}
              </button>
            ))}
          </div>
          <div className="tabs" role="group" aria-label="List">
            <button type="button" aria-pressed={tab === "branches"} onClick={() => setTab("branches")}>Branches</button>
            <button type="button" aria-pressed={tab === "species"} onClick={() => setTab("species")}>All species</button>
          </div>
          {tab === "branches"
            ? <BranchList taxon={taxon} view={view} highlight={highlight} onOpen={open} />
            : <SpeciesList key={`${place.area}/${taxon}`} taxon={taxon} view={view} highlight={highlight} onOpen={open} />}
          <details className="method">
            <summary>What common and rare mean here</summary>
            <p>
              A tier says how often a species turns up among the records of its own group, such as birds or
              plants, in the chosen region. Common species make up about 80% of the group's records, uncommon
              ones the next 15%, rare ones 4%, epic ones 0.9% and legendary ones the last 0.1%.
            </p>
            <p>
              This measures how often people report a species, not how many there are. Showy species are
              reported more, small and nocturnal ones less. A legendary species can also be a lost migrant, an
              escaped pet or a mistaken identification.
            </p>
            <p>
              Based on research-grade records with a freely licensed photo from the{" "}
              <a href="https://github.com/inaturalist/inaturalist-open-data" target="_blank" rel="noreferrer">
                iNaturalist open dataset
              </a>
              , as of November 2026. Umwelt is not affiliated with iNaturalist.
            </p>
          </details>
        </section>
      </main>

      {place.species !== null && (
        <SpeciesSheet
          taxon={country.positionOf.get(place.species)!}
          view={view}
          viewOf={viewOf}
          onClose={closeSpecies}
          onOpen={open}
          onArea={(id) => go({ area: id })}
        />
      )}
    </AtlasContext>
  );
}
