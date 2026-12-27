import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ROOT, commonName, indexCountry, isSpecies, settle, shortName, speciesTotal, tierTotals, viewArea,
  type AreaView, type Country, type CountryFile, type Language, type PhotoFile,
} from "./data/country";
import { formatPlace, parsePlace, type Place } from "./data/location";
import { clampPage, outside, pageTowards, type Focus } from "./map/levels";
import { AtlasContext } from "./ui/atlas";
import { CircleMap } from "./ui/CircleMap";
import { LevelBar } from "./ui/LevelBar";
import { BranchList, SpeciesList } from "./ui/Lists";
import { Search } from "./ui/Search";
import { SpeciesSheet } from "./ui/SpeciesSheet";
import { TierLegend } from "./ui/TierLegend";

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
  if (!data) return <p className="notice">Loading the tree of life…</p>;
  return <Explorer {...data} />;
}

function Explorer({ country, photos }: { country: Country; photos: PhotoFile }) {
  const home: Place = { area: country.file.country.id, taxon: 0, page: 0, species: null };
  const read = useCallback((): Place => {
    const place = parsePlace(location.hash);
    if (!place || !country.areas.some(({ id }) => id === place.area)) return home;
    const known = (id: number) => id === 0 || country.positionOf.has(id);
    return {
      area: place.area,
      taxon: known(place.taxon) ? place.taxon : 0,
      page: place.page,
      species: place.species !== null && country.positionOf.has(place.species) ? place.species : null,
    };
  }, [country]);

  const [place, setPlace] = useState(read);
  const [language, setLanguage] = useState<Language>("en");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [tab, setTab] = useState<"branches" | "species">("branches");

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

  const show = ({ taxon: to, page }: Focus) => go({ taxon: to === ROOT ? 0 : ids[to]!, page, species: null });
  const open = (target: number) => {
    if (target !== ROOT && isSpecies(country, target)) return go({ species: ids[target]! });
    // Going back out returns to the part of the level that we came from.
    const next = target === ROOT ? ROOT : settle(country, view, target);
    show({ taxon: next, page: taxon === ROOT ? 0 : pageTowards(country, view, next, taxon) });
  };
  const focus = useMemo(
    () => clampPage(country, view, { taxon, page: place.page }),
    [country, view, taxon, place.page],
  );
  const up = outside(country, view, focus);

  return (
    <AtlasContext value={atlas}>
      <header className="top">
        <span className="brand">Umwelt</span>
        <label className="area">
          <span className="hidden">Region</span>
          <select value={place.area} onChange={(event) => go({ area: event.target.value, page: 0 })}>
            {country.areas.map(({ id, name, local }) => (
              <option key={id} value={id}>{language === "de" ? local : name}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="tool"
          aria-label={language === "en" ? "Show German names" : "Show English names"}
          onClick={() => setLanguage(language === "en" ? "de" : "en")}
        >
          {language === "en" ? "EN" : "DE"}
        </button>
        <Search view={view} onOpen={open} />
      </header>

      <main>
        <section className="scene-column">
          <LevelBar taxon={taxon} view={view} onOpen={open} />
          <div className="heading">
            {up && (
              <button type="button" className="up" aria-label={up.taxon === taxon ? "Back" : `Back to ${commonName(country, up.taxon, language)}`} onClick={() => show(up)}>
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.500" />
                </svg>
              </button>
            )}
            <h1 title={commonName(country, taxon, language)}>{shortName(commonName(country, taxon, language))}</h1>
            <p>{total.toLocaleString("en")} species</p>
          </div>
          {total > 0 ? (
            <CircleMap
              focus={focus}
              view={view}
              highlight={highlight}
              up={up}
              onFocus={show}
              onSpecies={(species) => go({ species: ids[species]! })}
            />
          ) : (
            <p className="notice">Nothing on this branch has confirmed records in {area.name}.</p>
          )}
          <TierLegend counts={counts} selected={highlight} onSelect={setHighlight} />
        </section>

        <section className="list">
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
            <p>
              Most icons are by Lorc, Delapouite and contributors of{" "}
              <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>, under{" "}
              <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>.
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
