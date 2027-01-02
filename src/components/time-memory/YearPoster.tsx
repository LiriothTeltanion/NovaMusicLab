import type { Ref } from 'react';
import { useApp } from '../../context/AppContext';
import type { YearlyEra } from '../../types';
import { localeFor } from '../../utils/i18n';
import { localizeDaypart, localizeEraLabel } from '../../utils/localeText';
import RecordCover from './RecordCover';
import YearRecord from './YearRecord';
import type { EraAnthem } from './roomFacts';
import { formatCount } from './roomText';
import { wrappedCopy, type PosterLayout } from './wrappedCopy';
import type { SheetCover } from './yearKeepsakes';

interface YearPosterProps {
  ref?: Ref<HTMLElement>;
  era: YearlyEra;
  layout: PosterLayout;
  anthem: EraAnthem;
  /** Most played record by the artist of the year, when the archive has one. */
  record: string | null;
  months: ReadonlyArray<number | null>;
  sheet: readonly SheetCover[];
  onOpenArtist: () => void;
  onOpenSong: () => void;
}

/** One year on paper. Its colours are its own, so the file looks the same in every theme. */
export default function YearPoster({
  ref, era, layout, anthem, record, months, sheet, onOpenArtist, onOpenSong,
}: YearPosterProps) {
  const { t, lang } = useApp();
  const copy = wrappedCopy(lang);
  const figures = [
    { label: t.wrapped.statPlays, value: formatCount(era.plays, lang) },
    { label: t.wrapped.statArtists, value: formatCount(era.unique_artists, lang) },
    { label: t.wrapped.statTracks, value: formatCount(era.unique_tracks, lang) },
    {
      label: t.wrapped.statDiversity,
      value: `${era.diversity_index.toLocaleString(localeFor(lang), { maximumFractionDigits: 1 })}%`,
    },
  ];

  return (
    <article ref={ref} className="wr-poster" data-layout={layout}>
      <div className="wr-poster__art">
        {layout === 'cover' ? (
          <RecordCover artist={era.top_artist} title={record ?? era.top_artist} kind="album" size={640} />
        ) : null}
        {layout === 'grooves' ? (
          <YearRecord year={era.year} months={months} label={copy.monthsChart(era.year, months)} />
        ) : null}
        {layout === 'sheet' ? (
          <div className="wr-poster__sheet" data-covers={sheet.length}>
            {sheet.map(cover => (
              <RecordCover key={`${cover.artist}-${cover.title}`} {...cover} size={320} />
            ))}
          </div>
        ) : null}
      </div>

      <p className="wr-poster__year" aria-hidden="true">{era.year}</p>
      <h3 className="wr-poster__title">{t.wrapped.cardHeadline(era.year)}</h3>

      <div className="wr-poster__credits">
        <button type="button" onClick={onOpenArtist}>
          <span>{t.wrapped.topArtistLabel}</span>
          <strong><bdi>{era.top_artist}</bdi></strong>
        </button>
        <button type="button" onClick={onOpenSong}>
          <span>{t.wrapped.anthemLabel}</span>
          <strong><bdi>{anthem.title}</bdi></strong>
          {anthem.artist && anthem.artist !== era.top_artist ? <span>{copy.songBy(anthem.artist)}</span> : null}
        </button>
      </div>

      <dl className="wr-poster__figures">
        {figures.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="wr-poster__foot">
        <p>{localizeEraLabel(era.era_label, lang)}</p>
        <p>{t.wrapped.daypartLabel}: {localizeDaypart(era.dominant_daypart, lang)}</p>
        <p>{t.wrapped.footerBrand}</p>
      </div>
    </article>
  );
}
