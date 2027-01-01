import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { MusicDnaData } from '../../types';
import { directionFor, type Lang } from '../../utils/i18n';
import type { MotionMode } from '../museumVisualIdentity';
import { CITY_COPY, cityDescription, cityHeadline, hourSentence, monthName, yearHeadline } from './cityCopy';
import { HourDial, YearKeys } from './CityControls';
import DistrictPage, { type DistrictReading } from './DistrictPage';
import { buildCityModel, DISTRICT_IDS, lightLevel, type DistrictId } from './neopolisModel';
import { planCity } from './neopolisPlan';
import NeopolisStage, { type CityClearance, type CityFocus } from './NeopolisStage';
import { formatCount } from './towerStory';
import './neopolis.css';

interface NeopolisCityProps {
  data: MusicDnaData;
  lang: Lang;
  /** Controls of the room that share the top edge of the picture. */
  toolbar?: ReactNode;
  /** Authored texts by quarter. Visitors' archives pass none. */
  readings?: Partial<Record<DistrictId, DistrictReading>>;
  /** Last page, back over the whole city. */
  closing?: ReactNode;
  onOpenArtist?(name: string): void;
}

const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** The museum's motion mode, read where the shell publishes it; the system preference always wins. */
function useMuseumMotion(target: React.RefObject<HTMLElement | null>): MotionMode {
  const [motion, setMotion] = useState<MotionMode>('static');
  useEffect(() => {
    const media = window.matchMedia?.(MOTION_QUERY);
    const scope = target.current?.closest('[data-motion]') ?? null;
    const sync = () => {
      const mode = scope?.getAttribute('data-motion');
      setMotion(media?.matches || mode === 'static' ? 'static' : mode === 'calm' ? 'calm' : 'expressive');
    };
    sync();
    const observer = scope ? new MutationObserver(sync) : null;
    if (scope) observer?.observe(scope, { attributes: true, attributeFilter: ['data-motion'] });
    media?.addEventListener?.('change', sync);
    return () => {
      observer?.disconnect();
      media?.removeEventListener?.('change', sync);
    };
  }, [target]);
  return motion;
}

interface Act { key: string; district: number | null; id: DistrictId | null; side: 'start' | 'end' }

/**
 * The city as a walk. The picture stays still behind the page while the pages of
 * each quarter pass over it, and the camera goes wherever the reader is.
 */
export default function NeopolisCity({ data, lang, toolbar, readings, closing, onOpenArtist }: NeopolisCityProps) {
  const rootRef = useRef<HTMLElement>(null);
  const openingRef = useRef<HTMLElement>(null);
  const closingRef = useRef<HTMLElement>(null);
  const pagesRef = useRef(new Map<number, HTMLElement>());
  const travelRef = useRef<{ act: number; until: number } | null>(null);
  const copy = CITY_COPY[lang];
  const motion = useMuseumMotion(rootRef);

  const model = useMemo(() => buildCityModel(data), [data]);
  const plan = useMemo(() => planCity(model), [model]);
  const acts = useMemo<Act[]>(() => {
    const walked = model.districts.map<Omit<Act, 'side'>>((district, index) => ({ key: district.id, district: index, id: district.id }));
    const unbuilt = DISTRICT_IDS.filter(id => readings?.[id] && !model.districts.some(district => district.id === id))
      .map<Omit<Act, 'side'>>(id => ({ key: id, district: null, id }));
    return [...walked, ...unbuilt].map((act, index) => ({
      ...act,
      // The page stands on the far side of the avenue from the quarter it talks about.
      side: act.district !== null && plan.districts[act.district].side > 0 ? 'start' : act.district !== null && plan.districts[act.district].side < 0 ? 'end' : index % 2 ? 'end' : 'start',
    }));
  }, [model, plan, readings]);

  const [act, setAct] = useState(-1);
  const [lean, setLean] = useState<number | null>(null);
  const [chosen, setChosen] = useState<Partial<Record<DistrictId, number>>>({});
  const [hover, setHover] = useState<number | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [hour, setHour] = useState(() => model.hours?.peak ?? 0);
  const [narrow, setNarrow] = useState(false);

  // Another archive is another city: nothing chosen in the previous one may survive.
  const [shownModel, setShownModel] = useState(model);
  if (shownModel !== model) {
    setShownModel(model);
    setLean(null);
    setChosen({});
    setHover(null);
    setYear(null);
    setHour(model.hours?.peak ?? 0);
  }

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const root = rootRef.current;
      if (!root) return;
      const box = root.getBoundingClientRect();
      setNarrow(box.width > 0 && box.width < 900);
      const line = window.innerHeight * 0.62;
      let active = -1;
      for (const [index, page] of pagesRef.current) if (page.getBoundingClientRect().top < line && page.getBoundingClientRect().height > 0) active = Math.max(active, index);
      const end = closingRef.current?.getBoundingClientRect();
      if (end && end.height > 0 && end.top < line) active = acts.length;
      const travel = travelRef.current;
      if (travel) {
        if (active !== travel.act && performance.now() < travel.until) return;
        travelRef.current = null;
        if (active === travel.act) {
          setAct(active);
          return;
        }
      }
      setAct(current => {
        if (current !== active) setLean(null);
        return active;
      });
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(read); };
    const release = () => { travelRef.current = null; };
    read();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchmove', release, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchmove', release);
    };
  }, [acts.length]);

  const goTo = useCallback((tower: number) => {
    const district = model.towers[tower]?.district;
    if (district === undefined) return;
    const target = acts.findIndex(item => item.district === district);
    setChosen(current => ({ ...current, [model.districts[district].id]: tower }));
    setLean(tower);
    setYear(null);
    if (target === act || target < 0) return;
    setAct(target);
    travelRef.current = { act: target, until: performance.now() + 2600 };
    pagesRef.current.get(target)?.scrollIntoView?.({ behavior: motion === 'static' ? 'auto' : 'smooth', block: 'start' });
  }, [act, acts, model, motion]);

  const here = acts[act] ?? null;
  const yearEntry = year === null ? null : model.years.find(item => item.year === year) ?? null;
  const focus = useMemo<CityFocus>(() => {
    if (lean !== null) return { kind: 'tower', index: lean };
    return here?.district === null || here === null ? { kind: 'overview' } : { kind: 'district', index: here.district };
  }, [here, lean]);
  const months = useMemo<readonly [number, number] | null>(() => {
    if (act !== -1 || year === null) return null;
    const first = model.months.findIndex(month => month.year === year);
    const last = model.months.findLastIndex(month => month.year === year);
    return first < 0 ? null : [first, last];
  }, [act, model, year]);

  const mirrored = directionFor(lang) === 'rtl';
  const clearance = useMemo<CityClearance>(() => {
    const onPage = here !== null;
    if (narrow) return { slot: 0, floor: onPage ? 0.02 : -0.42 };
    const towards = (side: 'start' | 'end') => ((side === 'start') !== mirrored ? 1 : -1);
    return onPage ? { slot: 0.43 * towards(here.side), floor: -1 } : { slot: 0.2 * towards('start'), floor: -0.74 };
  }, [here, mirrored, narrow]);

  const headline = (year === null ? null : yearHeadline(model, year, lang)) ?? cityHeadline(model, lang);
  const formatPlays = useCallback((plays: number) => formatCount(plays, lang), [lang]);
  const first = model.months[0];
  const last = model.months[model.months.length - 1];
  const legend = copy.legend;
  const meanings: [string, string][] = [
    legend.height,
    model.hours ? legend.light : legend.lightMissing,
    ...(model.years.length ? [legend.beam] : []),
    ...(first && last ? [[legend.horizon[0], legend.horizon[1](monthName(first.year, first.month, lang), monthName(last.year, last.month, lang))] as [string, string]] : []),
    legend.place,
    legend.scenery,
  ];

  return (
    <>
      <section ref={rootRef} className="np" data-act={act} data-empty={model.towers.length === 0} aria-label={cityDescription(model, lang)}>
        <NeopolisStage
          model={model}
          plan={plan}
          focus={focus}
          clearance={clearance}
          tower={lean ?? (act === -1 ? yearEntry?.tower ?? null : null)}
          hover={hover}
          months={months}
          light={lightLevel(model.hours, hour)}
          motion={motion}
          label={cityDescription(model, lang)}
          formatPlays={formatPlays}
          onHover={setHover}
          onPick={goTo}
        />
        <div className="np-acts">
          <header ref={openingRef} className="np-opening">
            {toolbar ? <div className="np-opening__tools">{toolbar}</div> : null}
            <div className="np-opening__words" aria-live="polite">
              <h3 key={headline.title} dir="auto">{headline.title}</h3>
              <p>{headline.deck}</p>
              {yearEntry?.tower !== null && yearEntry?.tower !== undefined ? (
                <button type="button" className="np-link" onClick={() => goTo(yearEntry.tower ?? 0)}>
                  <span>{copy.goTo(model.towers[yearEntry.tower].name)}</span>
                </button>
              ) : null}
            </div>
            <div className="np-opening__controls">
              <HourDial model={model} hour={hour} label={copy.hourLabel} reading={hourSentence(model, hour, lang)} onChange={setHour} />
              <YearKeys
                model={model}
                year={year}
                label={copy.yearsLabel}
                describe={item => yearHeadline(model, item, lang)?.title ?? String(item)}
                onChange={setYear}
              />
            </div>
          </header>
          {acts.map((item, index) => {
            const quarter = item.district === null ? null : model.districts[item.district];
            return (
              <DistrictPage
                key={item.key}
                ref={element => {
                  if (element) pagesRef.current.set(index, element);
                  else pagesRef.current.delete(index);
                }}
                data={data}
                model={model}
                lang={lang}
                district={item.district}
                tower={quarter ? chosen[quarter.id] ?? quarter.towers[0] : null}
                side={item.side}
                reading={item.id ? readings?.[item.id] : undefined}
                onChoose={goTo}
                onHover={setHover}
                onOpenArtist={onOpenArtist}
              />
            );
          })}
          {closing ? <footer ref={closingRef} className="np-closing">{closing}</footer> : null}
        </div>
      </section>
      <section className="np-legend" aria-labelledby="np-legend-title">
        <h3 id="np-legend-title">{copy.legendTitle}</h3>
        <dl>
          {meanings.map(([term, meaning]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
