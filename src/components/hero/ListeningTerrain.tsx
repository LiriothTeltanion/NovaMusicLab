import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import type { ScenePalette, Stage } from '../../scene/glStage';
import type { ListeningTerrainScene, TerrainLayout, TerrainMarker } from '../../scene/scenes/listeningTerrain';
import type { MotionMode } from '../museumVisualIdentity';
import type { HeroHorizonPoint, HeroHorizonSeries, HeroRange } from './heroHorizonSeries';
import { buildStillRidges, indexAt, peakIndex, placeOf, STILL_HEIGHT, STILL_WIDTH, type TerrainFocusStore } from './terrainFocus';
import './ListeningTerrain.css';

const COPY = {
  en: {
    month: { legend: 'Every range is a year, every ridge a month', peak: 'Loudest month', slider: 'Travel through the months of this archive', silent: 'A silent month' },
    year: { legend: 'Every mountain is a year', peak: 'Loudest year', slider: 'Travel through the years of this archive', silent: 'A silent year' },
    plays: (count: string) => `${count} plays`,
    empty: 'No dated listening yet. The sea stays calm until an archive with dates arrives.',
  },
  es: {
    month: { legend: 'Cada cordillera es un año; cada cresta, un mes', peak: 'El mes más intenso', slider: 'Recorrer los meses de este archivo', silent: 'Un mes en silencio' },
    year: { legend: 'Cada montaña es un año', peak: 'El año más intenso', slider: 'Recorrer los años de este archivo', silent: 'Un año en silencio' },
    plays: (count: string) => `${count} reproducciones`,
    empty: 'Aún no hay escuchas con fecha. El mar sigue en calma hasta que llegue un archivo con fechas.',
  },
  he: {
    month: { legend: 'כל רכס הוא שנה, כל פסגה היא חודש', peak: 'החודש העמוס ביותר', slider: 'מסע בין חודשי הארכיון', silent: 'חודש של שקט' },
    year: { legend: 'כל הר הוא שנה', peak: 'השנה העמוסה ביותר', slider: 'מסע בין שנות הארכיון', silent: 'שנה של שקט' },
    plays: (count: string) => `${count} השמעות`,
    empty: 'עדיין אין האזנות עם תאריך. הים נשאר רגוע עד שיגיע ארכיון עם תאריכים.',
  },
} satisfies Record<Lang, unknown>;

function describePoint(point: HeroHorizonPoint, lang: Lang) {
  const locale = localeFor(lang);
  const copy = pickLanguage(lang, COPY);
  const when = point.month === undefined
    ? String(point.year)
    : new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(point.year, point.month, 1));
  const unit = point.month === undefined ? copy.year : copy.month;
  return { when, amount: point.plays > 0 ? copy.plays(point.plays.toLocaleString(locale)) : unit.silent };
}

/** Without WebGL2 (older devices, tests, print) the still ridgelines are the whole picture. */
const CAN_RENDER_STAGE = typeof WebGL2RenderingContext !== 'undefined';

const useFocusedIndex = (store: TerrainFocusStore) => useSyncExternalStore(store.subscribe, store.get, store.get);

/** Layout position inside an ancestor, ignoring entrance transforms. */
function layoutBox(element: HTMLElement, ancestor: HTMLElement) {
  let left = 0;
  let top = 0;
  for (let node: HTMLElement | null = element; node && node !== ancestor; node = node.offsetParent as HTMLElement | null) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}

interface ListeningTerrainProps {
  series: HeroHorizonSeries;
  ranges: readonly HeroRange[];
  focus: TerrainFocusStore;
  lang: Lang;
  motion: MotionMode;
  /** The block the landscape fills; its pointer movement steers the camera. */
  frameRef: RefObject<HTMLElement | null>;
  /** The portrait that stands in front of the sun. */
  sunRef: RefObject<HTMLElement | null>;
}

/** Decorative landscape behind the first screen. Its data is reachable through TerrainReader. */
export default function ListeningTerrain({ series, ranges, focus, lang, motion, frameRef, sunRef }: ListeningTerrainProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const sceneRef = useRef<ListeningTerrainScene | null>(null);
  const motionRef = useRef(motion);
  const [live, setLive] = useState(false);
  const gradientId = useId();
  const ridges = useMemo(() => buildStillRidges(ranges), [ranges]);
  const index = useFocusedIndex(focus);
  const point = index === null ? null : series.points[index];
  const reading = point ? describePoint(point, lang) : null;

  useEffect(() => {
    motionRef.current = motion;
    stageRef.current?.setMotion(motion);
  }, [motion]);

  useEffect(() => {
    sceneRef.current?.setFocus(placeOf(series, ranges, index));
    stageRef.current?.wake();
  }, [index, ranges, series]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!root || !frame) return undefined;
    let cancelled = false;
    let stopWatching = () => {};

    const measure = (): TerrainLayout => {
      const own = layoutBox(root, frame);
      const width = Math.max(1, own.width);
      const height = Math.max(1, own.height);
      const portrait = sunRef.current ? layoutBox(sunRef.current, frame) : null;
      const radius = portrait ? portrait.width * 0.64 : Math.min(width, height) * 0.2;
      const x = portrait ? portrait.left + portrait.width / 2 - own.left : width / 2;
      const y = portrait ? portrait.top + portrait.height / 2 - own.top : height * 0.4;
      const horizon = Math.min(height * 0.8, y + radius * 0.74);
      root.style.setProperty('--sun-x', `${x}px`);
      root.style.setProperty('--sun-y', `${y}px`);
      root.style.setProperty('--sun-r', `${radius}px`);
      root.style.setProperty('--horizon', `${horizon}px`);
      return { sunX: (x / width) * 2 - 1, sunY: 1 - (y / height) * 2, sunRadius: radius / (height / 2), horizonY: 1 - (horizon / height) * 2 };
    };
    let layout = measure();
    const resizer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
        layout = measure();
        sceneRef.current?.setLayout(layout);
        stageRef.current?.wake();
      })
      : null;
    resizer?.observe(frame);
    if (sunRef.current) resizer?.observe(sunRef.current);

    const placeTag = (markers: readonly TerrainMarker[]) => {
      const tag = tagRef.current;
      if (!tag) return;
      const place = placeOf(series, ranges, focus.get());
      const marker = place && markers.find(item => item.range === place.range && item.slot === place.slot);
      tag.dataset.visible = String(Boolean(marker));
      if (!marker) return;
      tag.style.setProperty('--tag-x', `${Math.min(92, Math.max(8, marker.x * 100)).toFixed(2)}%`);
      tag.style.setProperty('--tag-y', `${(marker.y * 100).toFixed(2)}%`);
    };

    const start = async (surface: HTMLCanvasElement) => {
      const [{ createStage }, { createListeningTerrain }, { linearColor }] = await Promise.all([
        import('../../scene/glStage'), import('../../scene/scenes/listeningTerrain'), import('../../scene/math'),
      ]);
      if (cancelled) return;
      const readPalette = (): ScenePalette => {
        const style = getComputedStyle(document.documentElement);
        const color = (name: string, fallback: readonly [number, number, number]) => linearColor(style.getPropertyValue(name), fallback);
        return {
          cyan: color('--c1', [0, 0.89, 0.99]), pink: color('--c2', [0.93, 0.02, 0.24]), violet: color('--c3', [0.4, 0.09, 0.93]),
          blue: color('--c4', [0.07, 0.59, 0.87]), background: color('--bg', [0, 0, 0.01]),
          light: document.documentElement.getAttribute('data-mode') === 'light',
        };
      };
      const scene = createListeningTerrain(ranges, layout, placeTag);
      scene.setFocus(placeOf(series, ranges, focus.get()));
      const stage = createStage({
        canvas: surface, scene, motion: motionRef.current, palette: readPalette(), pointerTarget: frame,
        onState: state => { if (!cancelled) setLive(state === 'ready'); },
      });
      if (!stage) return;
      sceneRef.current = scene;
      stageRef.current = stage;
      const themes = new MutationObserver(() => stage.setPalette(readPalette()));
      themes.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-mode', 'data-theme', 'class'] });
      stopWatching = () => {
        themes.disconnect();
        stage.dispose();
        stageRef.current = null;
        sceneRef.current = null;
      };
    };

    // The still ridgelines are already on screen; the live version waits for an idle moment.
    let idle = 0;
    let timer = 0;
    if (canvas) {
      const run = () => { start(canvas).catch(() => { if (!cancelled) setLive(false); }); };
      const requestIdle = Reflect.get(window, 'requestIdleCallback') as Window['requestIdleCallback'] | undefined;
      if (requestIdle) idle = requestIdle.call(window, run, { timeout: 900 });
      else timer = window.setTimeout(run, 160);
    }

    const onPointer = (event: PointerEvent) => {
      const scene = sceneRef.current;
      if (!scene || !canvas) return;
      if (event.target instanceof Element && event.target.closest('button,a,input,p,h1,dl')) {
        focus.hover(null);
        return;
      }
      const box = canvas.getBoundingClientRect();
      let best: TerrainMarker | null = null;
      let distance = 64;
      for (const marker of scene.markers()) {
        const gap = Math.hypot(marker.x * box.width + box.left - event.clientX, (marker.y * box.height + box.top - event.clientY) * 1.3);
        if (gap < distance) {
          best = marker;
          distance = gap;
        }
      }
      focus.hover(best ? indexAt(series, ranges, best.range, best.slot) : null);
    };
    const onLeave = () => focus.hover(null);
    frame.addEventListener('pointermove', onPointer, { passive: true });
    frame.addEventListener('pointerdown', onPointer, { passive: true });
    frame.addEventListener('pointerleave', onLeave, { passive: true });

    return () => {
      cancelled = true;
      if (idle) (Reflect.get(window, 'cancelIdleCallback') as Window['cancelIdleCallback'] | undefined)?.call(window, idle);
      window.clearTimeout(timer);
      resizer?.disconnect();
      frame.removeEventListener('pointermove', onPointer);
      frame.removeEventListener('pointerdown', onPointer);
      frame.removeEventListener('pointerleave', onLeave);
      stopWatching();
    };
  }, [focus, frameRef, ranges, series, sunRef]);

  return (
    <div ref={rootRef} className="nova-terrain" data-live={live} data-testid="hero-terrain" aria-hidden="true">
      <div className="nova-terrain__still">
        <span className="nova-terrain__sun" />
        <svg viewBox={`0 0 ${STILL_WIDTH} ${STILL_HEIGHT}`} preserveAspectRatio="none" focusable="false">
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="color-mix(in srgb, var(--bg) 78%, var(--c3))" />
              <stop offset="0.7" stopColor="var(--bg)" />
            </linearGradient>
          </defs>
          {ridges.map(ridge => (
            <g key={ridge.year}>
              <path d={ridge.area} fill={`url(#${gradientId})`} />
              <path d={ridge.line} className="nova-terrain__ridge" style={{ stroke: `color-mix(in srgb, var(--c1) ${Math.round(ridge.nearness * 100)}%, var(--c2))` }} />
            </g>
          ))}
        </svg>
      </div>
      {CAN_RENDER_STAGE ? <canvas ref={canvasRef} className="nova-terrain__canvas" /> : null}
      <div className="nova-terrain__scrim" />
      {live && reading ? (
        <div ref={tagRef} className="nova-terrain__tag" data-visible="false" dir="auto">
          <strong>{reading.when}</strong>
          <span>{reading.amount}</span>
        </div>
      ) : null}
    </div>
  );
}

interface TerrainReaderProps { series: HeroHorizonSeries; focus: TerrainFocusStore; lang: Lang }

/** The accessible side of the landscape: one slider that walks every month and says its number. */
export function TerrainReader({ series, focus, lang }: TerrainReaderProps) {
  const copy = pickLanguage(lang, COPY);
  const index = useFocusedIndex(focus);
  const point = index === null ? null : series.points[index];
  if (!series.unit || !point || index === null) return <p className="nova-terrain-reader nova-terrain-reader--empty">{copy.empty}</p>;
  const unit = copy[series.unit];
  const reading = describePoint(point, lang);
  const last = series.points.length - 1;
  return (
    <div className="nova-terrain-reader">
      <p className="nova-terrain-reader__reading">
        <span>{index === peakIndex(series) ? unit.peak : unit.legend}</span>
        <strong><bdi>{reading.when}</bdi> <em><bdi>{reading.amount}</bdi></em></strong>
      </p>
      <div className="nova-terrain-reader__track" dir="ltr">
        <span aria-hidden="true">{series.points[0].year}</span>
        <input
          type="range" min={0} max={last} step={1} value={index} disabled={last === 0}
          aria-label={unit.slider} aria-valuetext={`${reading.when}, ${reading.amount}`}
          style={{ '--progress': `${last ? (index / last) * 100 : 100}%` } as React.CSSProperties}
          onChange={event => focus.pick(Number(event.target.value))}
        />
        <span aria-hidden="true">{series.points[last].year}</span>
      </div>
    </div>
  );
}
