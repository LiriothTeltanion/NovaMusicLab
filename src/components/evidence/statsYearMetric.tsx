import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { YearlyEra } from '../../types';
import type { DatasetCoverage } from '../../utils/chartIntegrity';
import { localeFor, pickLanguage } from '../../utils/i18n';
import { ChartCanvas, ChartFrame, ChartSwap } from '../chartKit';
import { peakYearOf, yearMetricValue, type YearMetric } from './statsMonths';
import type { ShelfYear } from './statsShelf';
import YearLine from './statsYearLine';
import { formatCount } from './stories';
import { useArrival } from './useArrival';

interface YearMetricProps {
  /** Same years as `years`, in the same order, with every measure. */
  eras: readonly YearlyEra[];
  years: readonly ShelfYear[];
  coverage: DatasetCoverage;
}

/**
 * Plays, artists or variety, one at a time and each on its own scale. It opens
 * on the artists, because the shelf at the top of the room already draws plays.
 */
export default function YearMetricChart({ eras, years, coverage }: YearMetricProps) {
  const { lang, t } = useApp();
  const [metric, setMetric] = useState<YearMetric>('artistas');
  // Kept outside the swap: choosing a measure changes the line, it does not replay it.
  const [ref, arrived] = useArrival<HTMLDivElement>(0.3);

  const measures = {
    plays: {
      label: t.statsDeepDive.plays,
      unit: pickLanguage(lang, { en: 'counted listens', es: 'escuchas contadas', he: 'השמעות שנספרו' }),
    },
    artistas: {
      label: t.statsDeepDive.uniqueArtists,
      unit: pickLanguage(lang, { en: 'distinct artist names', es: 'nombres de artista distintos', he: 'שמות אמנים מובחנים' }),
    },
    diversidad: { label: t.statsDeepDive.diversityPct, unit: '%' },
  } as const;
  const { label, unit } = measures[metric];
  const write = (value: number) => (metric === 'diversidad'
    ? `${value.toLocaleString(localeFor(lang), { maximumFractionDigits: 1 })}%`
    : formatCount(value, lang));
  const values = useMemo(() => eras.map(era => yearMetricValue(era, metric)), [eras, metric]);
  const peak = peakYearOf(eras, metric);
  const highest = peak ? write(yearMetricValue(peak, metric)) : '';
  const span = [...new Set([eras[0]?.year, eras.at(-1)?.year])].join('\u2013');
  const through = coverage.maxDate
    ? ` · ${pickLanguage(lang, { en: 'observed through', es: 'observado hasta', he: 'נצפה עד' })} ${coverage.maxDate}`
    : '';

  return (
    <div className="studio-panel">
      <ChartFrame
        // The stored title names the years of one archive; every other one has its own.
        title={t.statsDeepDive.genreEvolutionTitle.replace('2015–2026', span)}
        subtitle={`${label} · ${unit}${through}`}
        summary={peak ? pickLanguage(lang, {
          en: `${peak.year} has the highest ${label.toLowerCase()} value in this view: ${highest}. Metrics use separate scales.`,
          es: `${peak.year} tiene el valor más alto de ${label.toLowerCase()} en esta vista: ${highest}. Las métricas usan escalas separadas.`,
          he: `${peak.year} היא השנה עם הערך הגבוה ביותר של ${label}: ${highest}. לכל מדד מוצג קנה מידה נפרד.`,
        }) : ''}
        status={coverage.isPartialYear ? ['exact', 'ytd'] : 'exact'}
        tableRows={eras.map(era => ({
          year: coverage.isPartialYear && era.year === coverage.maxYear ? `${era.year} YTD` : String(era.year),
          value: yearMetricValue(era, metric),
          metric: label,
        }))}
        fileName={`nova-yearly-${metric}.csv`}
      >
        <div
          className="stats-metrics"
          role="group"
          aria-label={pickLanguage(lang, { en: 'Yearly metric', es: 'Métrica anual', he: 'מדד שנתי' })}
        >
          {(Object.keys(measures) as YearMetric[]).map(key => (
            <button key={key} type="button" className="ev-button" aria-pressed={metric === key} onClick={() => setMetric(key)}>
              {measures[key].label}
            </button>
          ))}
        </div>
        <div ref={ref} data-arrived={arrived}>
          <ChartCanvas>
            <ChartSwap swapKey={metric}>
              <YearLine years={years} values={values} format={write} />
            </ChartSwap>
          </ChartCanvas>
        </div>
      </ChartFrame>
    </div>
  );
}
