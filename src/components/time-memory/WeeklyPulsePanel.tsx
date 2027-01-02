import { Fingerprint } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useExperienceDepth } from '../../context/ExperienceContext';
import { localeFor } from '../../utils/i18n';
import type { WeeklyPulseLimitation, WeeklyPulseSummary } from '../../utils/recentPulseSnapshot';
import BrandIcon from '../BrandIcon';
import { WEEKLY_PULSE_COPY } from './pulseCopy';
import { formatCount } from './roomText';

interface WeeklyPulsePanelProps {
  summary: WeeklyPulseSummary;
  formatDate: (date: string) => string;
}

/** A saved week of Last.fm: direct counts and rankings, never remote artwork. */
export default function WeeklyPulsePanel({ summary, formatDate }: WeeklyPulsePanelProps) {
  const { lang } = useApp();
  const experienceDepth = useExperienceDepth();
  const copy = WEEKLY_PULSE_COPY[lang];
  const number = (value: number) => formatCount(value, lang);
  const leadArtist = summary.top_artists[0] ?? null;
  const leadTrack = summary.top_tracks[0] ?? null;
  const range = copy.dateRange(formatDate(summary.period_start), formatDate(summary.period_end));
  const metrics = [
    { label: copy.scrobbles, value: number(summary.counts.scrobbles) },
    { label: copy.artists, value: number(summary.counts.artists) },
    { label: copy.tracks, value: number(summary.counts.tracks) },
    {
      label: copy.albums,
      value: summary.counts.albums === null ? copy.unavailable : number(summary.counts.albums),
    },
  ];
  const rankingCount = (count: number | undefined) => (count === undefined
    ? null
    : <small>{number(count)} {copy.scrobbles.toLocaleLowerCase(localeFor(lang))}</small>);

  return (
    <section className="studio-panel pu-week" data-testid="weekly-pulse-summary">
      <div className="pu-week__head">
        <h2 className="studio-name">{copy.title}</h2>
        <p>{range}</p>
        <p className="pu-source"><BrandIcon name="lastfm" size={16} /> {copy.eyebrow}</p>
      </div>

      <dl className="pu-week__counts">
        {metrics.map(metric => (
          <div key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{metric.value}</dd>
          </div>
        ))}
      </dl>

      <div className="pu-week__fingerprint" data-testid="weekly-pulse-fingerprint">
        <h3><Fingerprint aria-hidden="true" /> {copy.fingerprint}</h3>
        <p>{copy.fingerprintBody(number(summary.counts.artists), number(summary.counts.scrobbles))}</p>
        {leadArtist || leadTrack ? (
          <dl>
            {leadArtist ? (
              <div>
                <dt>{copy.leadArtist}</dt>
                <dd><bdi>{leadArtist.name}</bdi></dd>
              </div>
            ) : null}
            {leadTrack ? (
              <div>
                <dt>{copy.leadTrack}</dt>
                <dd><bdi>{leadTrack.title}</bdi>, <bdi>{leadTrack.artist}</bdi></dd>
              </div>
            ) : null}
          </dl>
        ) : <p>{copy.noRanking}</p>}
      </div>

      <div className="pu-week__rankings">
        <div>
          <h3>{copy.topArtists}</h3>
          {summary.top_artists.length > 0 ? (
            <ol data-testid="weekly-pulse-top-artists">
              {summary.top_artists.slice(0, 5).map(artist => (
                <li key={artist.name}>
                  <bdi>{artist.name}</bdi>
                  {rankingCount(artist.scrobbles)}
                </li>
              ))}
            </ol>
          ) : <p>{copy.noRanking}</p>}
        </div>
        <div>
          <h3>{copy.topTracks}</h3>
          {summary.top_tracks.length > 0 ? (
            <ol data-testid="weekly-pulse-top-tracks">
              {summary.top_tracks.slice(0, 5).map(track => (
                <li key={`${track.artist}\u0000${track.title}`}>
                  <span><bdi>{track.title}</bdi>, <bdi>{track.artist}</bdi></span>
                  {rankingCount(track.scrobbles)}
                </li>
              ))}
            </ol>
          ) : <p>{copy.noRanking}</p>}
        </div>
      </div>

      {experienceDepth === 'guided' ? (
        <p data-testid="weekly-pulse-guidance">{copy.guidedNote}</p>
      ) : null}

      {experienceDepth !== 'deep-dive' ? <p>{copy.simpleBoundary}</p> : (
        <div className="pu-week__source" data-testid="weekly-pulse-provenance">
          <h3>{copy.technicalTitle}</h3>
          <dl>
            <div>
              <dt>{copy.sourceLabel}</dt>
              <dd>{summary.source === 'lastfm_api' ? copy.sourceApi : copy.sourceExport}</dd>
              <dd><code>{summary.source}</code></dd>
            </div>
            <div>
              <dt>{copy.capturedLabel}</dt>
              <dd>{formatDate(summary.captured_at)}</dd>
            </div>
            <div>
              <dt>{copy.periodLabel}</dt>
              <dd>{range}</dd>
            </div>
            <div>
              <dt>{copy.countsLabel}</dt>
              <dd>{copy.countsValue}</dd>
            </div>
          </dl>
          {summary.limitations.length > 0 ? (
            <>
              <h4>{copy.limitationsLabel}</h4>
              <ul>
                {summary.limitations.map((limitation: WeeklyPulseLimitation) => (
                  <li key={limitation}>{copy.limitationCopy[limitation]}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
