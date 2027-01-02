import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import { buildGenreDistribution } from '../../utils/chartIntegrity';
import { localeFor } from '../../utils/i18n';
import { localizeGenreName } from '../../utils/localizedDatasetText';
import GenreArt from '../GenreArt';
import { ChartFrame, type ChartTableColumn } from '../chartKit';
import { CoverTile } from './kit';
import { genreMapWords, statsWords } from './statsCopy';
import { layoutGenreMap, planTile, type GenreLeader } from './statsGenres';
import { useBoxWidth } from './statsSize';
import { formatCount, isolate } from './stories';
import { useArrival } from './useArrival';
import './statsCharts.css';

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
type Distribution = ReturnType<typeof buildGenreDistribution>;

/** One row of the exact table. `family` only picks the emblem and is never exported. */
interface GenreTableRow extends Record<string, unknown> {
  family: string;
  genre: string;
  plays: number;
  share: string;
  artist: string;
  record: string;
}

/** Taller on a phone, where the same tiles have a third of the width. */
function mapHeight(width: number): number {
  if (width >= 896) return 520;
  return width >= 560 ? 600 : 680;
}

interface GenreMapProps {
  data: MusicDnaData;
  distribution: Distribution;
  leaders: ReadonlyMap<string, GenreLeader>;
}

/**
 * The archive by genre, each one as large as its plays and wearing the most
 * played record of its most played artist. A genre with nobody in the top list
 * stays a plain tile: no cover is borrowed for it.
 */
export default function GenreMap({ data, distribution, leaders }: GenreMapProps) {
  const { lang, t } = useApp();
  const words = statsWords(lang);
  const mapWords = genreMapWords(distribution, lang);
  const [boxRef, width] = useBoxWidth<HTMLDivElement>(1040);
  const [mapRef, arrived] = useArrival<HTMLUListElement>(0.2);
  const height = mapHeight(width);
  // Unclassified plays can outnumber every genre, and they are not one.
  const firstGenre = distribution.rows.find(row => row.kind === 'family')?.name;

  const tiles = useMemo(() => {
    const rects = layoutGenreMap(distribution.rows, width, height);
    const most = Math.max(1, ...distribution.rows.filter(row => row.kind === 'family').map(row => row.plays));
    return distribution.rows.map((row, index) => {
      const name = row.kind === 'grouped' ? mapWords.grouped : localizeGenreName(row.name, lang);
      const leader = leaders.get(row.name) ?? null;
      const count = formatCount(row.plays, lang);
      return {
        row, name, leader, count,
        rect: rects[index],
        // The more plays, the more light in the glass behind the label.
        light: row.kind === 'family' ? Math.round(5 + (row.plays / most) * 15) : 0,
        plan: planTile({ name, count, artist: leader?.name ?? '', hasCover: Boolean(leader?.record) }, rects[index]),
      };
    });
  }, [distribution.rows, height, lang, leaders, mapWords.grouped, width]);

  const share = (value: number) => `${value.toLocaleString(localeFor(lang))}%`;
  const columns: ChartTableColumn<GenreTableRow>[] = [
    {
      key: 'genre',
      label: words.genreNames.genre,
      format: (_, row) => (
        <span className="stats-genre-cell">
          <GenreArt genre={row.family} size={28} />
          <bdi>{row.genre}</bdi>
        </span>
      ),
    },
    { key: 'plays', label: words.genreNames.plays, format: (_, row) => formatCount(row.plays, lang) },
    { key: 'share', label: words.genreNames.share },
    { key: 'artist', label: words.genreNames.artist, format: (_, row) => <bdi>{row.artist}</bdi> },
    { key: 'record', label: words.genreNames.record, format: (_, row) => <bdi>{row.record}</bdi> },
  ];
  const tableRows = tiles.map<GenreTableRow>(tile => ({
    family: tile.row.name,
    genre: tile.name,
    plays: tile.row.plays,
    share: share(tile.row.share),
    artist: tile.leader?.name ?? '',
    record: tile.leader?.record?.title ?? '',
  }));

  return (
    <ChartFrame
      title={t.statsDeepDive.genreTreemapTitle}
      subtitle={words.covers(formatCount(data.top_artists.length, lang))}
      summary={mapWords.small}
      tableRows={tableRows}
      tableColumns={columns}
      fileName="nova-genres.csv"
    >
      <p data-testid="stats-genre-treemap-summary" className="ev-note stats-genres__note">{mapWords.summary}</p>
      <div
        ref={boxRef}
        data-testid="stats-genre-treemap"
        data-grouped-family-count={distribution.groupedFamilyCount}
        data-grouped-plays={distribution.groupedPlays}
      >
        <ul ref={mapRef} data-arrived={arrived} className="stats-genres nova-data-ltr" dir="ltr" style={{ blockSize: height }}>
          {tiles.map(({ row, name, leader, count, rect, light, plan }, index) => (
            <li
              key={`${row.kind}:${row.name}`}
              data-kind={row.kind}
              data-first={row.kind === 'family' && row.name === firstGenre}
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.width,
                height: rect.height,
                '--stats-turn': index,
                '--stats-light': `${light}%`,
              } as Vars}
            >
              <span className="sr-only">
                {`${isolate(name)}: ${count} ${t.statsDeepDive.plays}, ${share(row.share)}${leader ? `. ${isolate(leader.name)}` : ''}`}
              </span>
              <span className="stats-genre" aria-hidden="true">
                {plan.art && leader?.record ? (
                  <CoverTile
                    className="stats-genre__art"
                    artist={leader.record.artist}
                    title={leader.record.title}
                    kind={leader.record.kind}
                    size={Math.ceil(Math.max(rect.width, rect.height))}
                    decorative
                  />
                ) : null}
                {plan.count ? (
                  <span className="stats-genre__words" dir="auto">
                    {plan.nameSize ? <b style={{ fontSize: plan.nameSize }}>{name}</b> : null}
                    <span className="nova-number-ltr">{count}</span>
                    {plan.artist && leader ? <span><bdi>{leader.name}</bdi></span> : null}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </ChartFrame>
  );
}
