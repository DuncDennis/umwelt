import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ROOT, commonName, isSpecies, settle, shortName, speciesTotal, tierTotals, viewArea,
  type AreaView, type Country, type Language, type PhotoFile,
} from "./data/country";
import { useCountry } from "./data/load";
import { formatPlace, parsePlace, type Place } from "./data/location";
import { clampPage, outside, pageTowards, type Focus } from "./map/levels";
import { TEXTS, areaName, inArea, useLanguage } from "./text";
import { AtlasContext } from "./ui/atlas";
import { CircleMap } from "./ui/CircleMap";
import { LevelBar } from "./ui/LevelBar";
import { RegionOptions } from "./ui/RegionOptions";
import { BranchList, SpeciesList } from "./ui/Lists";
import { Search } from "./ui/Search";
import { SpeciesSheet } from "./ui/SpeciesSheet";
import { TierLegend } from "./ui/TierLegend";
import "./style.css";

export function App() {
  const data = useCountry();
  const [language, toggleLanguage] = useLanguage();
  if (data === "failed") return <p className="notice">{TEXTS[language].failed}</p>;
  if (!data) return <p className="notice">{TEXTS[language].loadingAtlas}</p>;
  return <Explorer {...data} language={language} onLanguage={toggleLanguage} />;
}

function Explorer({ country, photos, language, onLanguage }: {
  country: Country;
  photos: PhotoFile;
  language: Language;
  onLanguage: () => void;
}) {
  const t = TEXTS[language];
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
  const atlas = useMemo(() => ({ country, photos, language, t }), [country, photos, language, t]);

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
        <a className="brand" href="#world">Umwelt</a>
        <label className="area">
          <span className="hidden">{t.atlas.region}</span>
          <select value={place.area} onChange={(event) => go({ area: event.target.value, page: 0 })}>
            <option value={country.file.country.id}>{areaName(country.file.country, language)}</option>
            <RegionOptions />
          </select>
        </label>
        <button type="button" className="tool" lang={language === "en" ? "de" : "en"} aria-label={t.switchLanguage} onClick={onLanguage}>
          {language.toUpperCase()}
        </button>
        <Search view={view} onOpen={open} />
      </header>

      <main>
        <section className="scene-column">
          <LevelBar taxon={taxon} view={view} onOpen={open} />
          <div className="heading">
            {up && (
              <button type="button" className="up" aria-label={up.taxon === taxon ? t.atlas.back : t.atlas.backTo(commonName(country, up.taxon, language))} onClick={() => show(up)}>
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.500" />
                </svg>
              </button>
            )}
            <h1 title={commonName(country, taxon, language)}>{shortName(commonName(country, taxon, language), language)}</h1>
            <p>{t.atlas.species(total)}</p>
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
            <p className="notice">{t.atlas.nothing(inArea(area, language))}</p>
          )}
          <TierLegend counts={counts} selected={highlight} onSelect={setHighlight} />
        </section>

        <section className="list">
          <div className="tabs" role="group" aria-label={t.atlas.list}>
            <button type="button" aria-pressed={tab === "branches"} onClick={() => setTab("branches")}>{t.atlas.branches}</button>
            <button type="button" aria-pressed={tab === "species"} onClick={() => setTab("species")}>{t.atlas.allSpecies}</button>
          </div>
          {tab === "branches"
            ? <BranchList taxon={taxon} view={view} highlight={highlight} onOpen={open} />
            : <SpeciesList key={`${place.area}/${taxon}`} taxon={taxon} view={view} highlight={highlight} onOpen={open} />}
          <details className="method">
            <summary>{t.atlas.method}</summary>
            <p>{t.atlas.methodTiers}</p>
            <p>{t.atlas.methodMeaning}</p>
            <p>
              {t.atlas.basedOn}{" "}
              <a href="https://github.com/inaturalist/inaturalist-open-data" target="_blank" rel="noreferrer">{t.atlas.dataset}</a>,{" "}
              {t.atlas.asOf}
            </p>
            <p>
              {t.atlas.icons}{" "}
              <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>, {t.atlas.under}{" "}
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
