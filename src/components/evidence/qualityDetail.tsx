import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import type {
  ArtistEnrichmentPriority,
  ArtistEnrichmentQueueItem,
  ArtistKnowledgeSummary,
  TopAlbum,
  TopArtist,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { localeFor } from '../../utils/i18n';
import ArtistAvatar, { getArtistPrimaryImageCandidate } from '../ArtistAvatar';
import { useArtistPhotoMap } from '../artistPhotoMap';
import { CoverTile, useOpenArtist } from './kit';
import { artistKey, useArtistFacts } from './artistFacts';
import { aboutArtist, playsLabel, roomLabels } from './qualityCopy';
import { PRIORITY_LIGHTS, type ConfidenceKind, type Signal } from './qualitySignals';
import { formatCount } from './stories';
import './qualityDetail.css';

/** Tables and definition lists of the deep dive. None of them has a box of its own. */

/** One decimal at most, the way the knowledge figures have always been written. */
function percentLabel(value: number, locale: string): string {
  return `${value.toLocaleString(locale, { maximumFractionDigits: 1 })}%`;
}

/** How a figure was obtained: a mark to scan for and always the word itself. */
function Confidence({ kind }: { kind: ConfidenceKind }) {
  const { t } = useApp();
  return (
    <span className="qual-confidence">
      <span className="qual-mark" data-kind={kind} aria-hidden="true" />
      {t.dataQuality[kind]}
    </span>
  );
}

/** Up to four lights and the word that says what they mean. */
function Priority({ level }: { level: ArtistEnrichmentPriority }) {
  const { t } = useApp();
  return (
    <span className="qual-confidence">
      <span className="qual-lights" aria-hidden="true">
        {[1, 2, 3, 4].map(step => <span key={step} data-on={step <= PRIORITY_LIGHTS[level]} />)}
      </span>
      {t.dataQuality.knowledge.priorityLabels[level]}
    </span>
  );
}

/**
 * Small portrait with the artist's name as the way into their room, and what
 * the museum knows about them: genre, country and the first year on record.
 * Someone without a portrait gets their most played record instead.
 */
function Person({ artist, albums, children }: {
  artist: TopArtist;
  albums: readonly TopAlbum[];
  children: ReactNode;
}) {
  const { lang } = useApp();
  const openArtist = useOpenArtist();
  const { name } = artist;
  const labels = roomLabels(lang);
  const begin = useArtistFacts(name)?.begin;
  const about = aboutArtist(artist, lang);
  useArtistPhotoMap();
  const record = getArtistPrimaryImageCandidate(name)
    ? undefined
    : albums.find(album => artistKey(album.artist) === artistKey(name));
  return (
    <div className="qual-person">
      {record ? (
        <CoverTile className="qual-person__record" artist={name} title={record.title} size={120} />
      ) : (
        <ArtistAvatar name={name} size={60} tooltip={false} decorative />
      )}
      <div className="qual-person__text">
        <button
          type="button"
          className="ev-link qual-person__name"
          aria-label={labels.open(name)}
          onClick={() => openArtist(name)}
        >
          <bdi>{name}</bdi>
        </button>
        {children}
        {about ? <p className="ev-note">{about}</p> : null}
        {begin ? <p className="ev-note">{labels.since(begin)}</p> : null}
      </div>
    </div>
  );
}

/* ── Source profile ───────────────────────────────────────────────────────── */

export interface ProfileFact {
  term: string;
  value: string;
  note: string;
}

export function SourceProfile({ facts, note, signals }: {
  facts: readonly ProfileFact[];
  note: string;
  signals: readonly Signal[];
}) {
  const { t, lang } = useApp();
  const labels = roomLabels(lang);
  return (
    <section className="ev-stack" aria-labelledby="quality-profile">
      <h2 id="quality-profile" className="ev-title">{t.dataQuality.sourceProfileTitle}</h2>
      <p className="studio-body">{note}</p>
      <div className="qual-profile">
        <dl className="qual-sheet">
          {facts.map(fact => (
            <div key={fact.term}>
              <dt>{fact.term}</dt>
              <dd className="qual-sheet__value">{fact.value}</dd>
              <dd className="ev-note">{fact.note}</dd>
            </div>
          ))}
        </dl>
        <div className="studio-panel">
          <table className="qual-signals">
            <thead>
              <tr>
                <th scope="col">{labels.signal}</th>
                <th scope="col" className="qual-signals__count">{labels.count}</th>
                <th scope="col">{labels.confidence}</th>
              </tr>
            </thead>
            <tbody>
              {signals.map(signal => (
                <tr key={signal.label}>
                  <th scope="row"><bdi>{t.dataQuality[signal.label]}</bdi></th>
                  <td className="qual-signals__count">{signal.value === null ? '—' : formatCount(signal.value, lang)}</td>
                  <td><Confidence kind={signal.kind} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ── What the catalog knows ─────────────────────────────────────────────── */

export function KnowledgeReport({ artists, albums, summary, queue }: {
  artists: readonly TopArtist[];
  albums: readonly TopAlbum[];
  summary: ArtistKnowledgeSummary;
  queue: readonly ArtistEnrichmentQueueItem[];
}) {
  const { t, lang } = useApp();
  const copy = t.dataQuality.knowledge;
  const labels = roomLabels(lang);
  const locale = localeFor(lang);
  // Ranks are positions in the same list, so the archive answers for each row.
  const atRank = (rank: number, name: string, plays: number) => (
    artists[rank - 1] ?? { name, plays, genre: '', country: '' }
  );
  // Without artists there is no share to print, and a zero would look like one.
  const measured = (value: string) => (summary.total_artists ? value : '—');
  const measuredNote = (note: string) => (summary.total_artists ? note : t.dataQuality.unavailable);
  const figures = [
    {
      term: copy.matchedArtists,
      value: measured(`${summary.matched_artists}/${summary.total_artists}`),
      note: measuredNote(percentLabel(summary.match_rate_pct, locale)),
    },
    {
      term: copy.playCoverage,
      value: measured(percentLabel(summary.matched_play_rate_pct, locale)),
      note: measuredNote(playsLabel(summary.matched_plays, lang)),
    },
    {
      term: copy.localCache,
      value: formatCount(summary.cache_artist_count, lang),
      note: copy.wikidataProfiles(formatCount(summary.wikidata_profile_count, lang)),
    },
    {
      term: copy.missingProfiles,
      value: measured(formatCount(summary.unmatched_artists, lang)),
      note: measuredNote(summary.unmatched_artists ? copy.needsEnrichment : copy.complete),
    },
  ];

  return (
    <section className="ev-stack" aria-labelledby="quality-knowledge">
      <h2 id="quality-knowledge" className="ev-title">{copy.title}</h2>
      <p className="studio-body">{copy.subtitle}</p>
      <p className="ev-note">{copy.sourceNote}</p>
      <dl className="ev-figures">
        {figures.map(figure => (
          <div key={figure.term}>
            <dt>{figure.term}</dt>
            <dd className="ev-figures__value"><span className="nova-number-ltr">{figure.value}</span></dd>
            <dd className="ev-figures__note">{figure.note}</dd>
          </div>
        ))}
      </dl>

      {summary.top_matches.length ? (
        <div className="ev-stack qual-block">
          <h3 className="studio-name">{copy.topMatches}</h3>
          <ul className="qual-people" role="list">
            {summary.top_matches.slice(0, 8).map(match => (
              <li key={`${match.mbid}-${match.name}`}>
                <Person artist={atRank(match.rank, match.name, match.plays)} albums={albums}>
                  <p className="ev-note">{playsLabel(match.plays, lang)}, {labels.onFile(match.releaseGroupCount)}</p>
                  {match.matchedName && artistKey(match.matchedName) !== artistKey(match.name) ? (
                    <p className="ev-note">{labels.knownAs(match.matchedName)}</p>
                  ) : null}
                </Person>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {summary.total_artists ? (
        <div className="ev-stack qual-block">
          <h3 className="studio-name">{copy.topMissing}</h3>
          {summary.top_missing.length ? (
            <ul className="qual-people" role="list">
              {summary.top_missing.slice(0, 8).map(artist => (
                <li key={artist.name}>
                  <Person artist={atRank(artist.rank, artist.name, artist.plays)} albums={albums}>
                    <p className="ev-note">{playsLabel(artist.plays, lang)}</p>
                  </Person>
                </li>
              ))}
            </ul>
          ) : <p className="studio-body">{copy.noMissing}</p>}
        </div>
      ) : null}

      <div className="ev-stack qual-block">
        <h3 className="studio-name qual-queue__title">
          {copy.enrichmentQueueTitle}
          <span className="qual-queue__size nova-number-ltr">{formatCount(queue.length, lang)}</span>
        </h3>
        <p className="studio-body">{queue.length ? copy.enrichmentQueueHint : copy.noEnrichmentQueue}</p>
        {queue.length ? (
          <ol className="qual-queue" role="list">
            {queue.map(item => (
              <li key={`${item.rank}-${item.name}`} className="qual-queue__row">
                <Person artist={atRank(item.rank, item.name, item.plays)} albums={albums}>
                  <p className="ev-note">
                    {labels.place} {formatCount(item.rank, lang)}, {playsLabel(item.plays, lang)}
                  </p>
                </Person>
                <ul className="qual-queue__gaps" role="list" aria-label={labels.missing}>
                  {item.gaps.map(gap => <li key={gap}>{copy.gaps[gap] ?? gap}</li>)}
                </ul>
                <p className="qual-queue__priority">
                  <span className="sr-only">{labels.priority}: </span>
                  <Priority level={item.priority} />
                  <span className="ev-note">{copy.queueScore}: {formatCount(item.score, lang)}</span>
                </p>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </section>
  );
}

/* ── How far to trust each metric ─────────────────────────────────────────── */

export function ConfidenceMatrix({ kindOf }: { kindOf: (metricId: string) => ConfidenceKind }) {
  const { t } = useApp();
  return (
    <section className="ev-stack" aria-labelledby="quality-confidence">
      <h2 id="quality-confidence" className="ev-title">{t.dataQuality.metricConfidenceTitle}</h2>
      <dl className="qual-rows qual-rows--three">
        {t.dataQuality.metrics.map(metric => {
          const kind = kindOf(metric.id);
          return (
            <div key={metric.id}>
              <dt>{metric.label}</dt>
              <dd>{metric.method}</dd>
              <dd className="qual-rows__verdict">
                <Confidence kind={kind} />
                <span className="ev-note">{t.dataQuality.confidenceCopy[kind]}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/* ── The manual ───────────────────────────────────────────────────────────── */

export function QualityManual() {
  const { t } = useApp();
  return (
    <>
      <section className="ev-stack" aria-labelledby="quality-method">
        <h2 id="quality-method" className="ev-title">{t.dataQuality.methodologyTitle}</h2>
        <dl className="qual-rows">
          {t.dataQuality.methodology.map(method => (
            <div key={method.title}>
              <dt>
                {method.title}
                <small>{method.tag}</small>
              </dt>
              <dd>{method.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="ev-stack" aria-labelledby="quality-glossary">
        <h2 id="quality-glossary" className="ev-title">{t.dataQuality.glossaryTitle}</h2>
        <p className="studio-body">{t.dataQuality.glossaryIntro}</p>
        <div className="qual-glossary">
          {t.dataQuality.glossary.map(group => (
            <div key={group.group} className="qual-glossary__group">
              <h3 className="studio-name">{group.group}</h3>
              <dl className="qual-terms">
                {group.terms.map(term => (
                  <div key={term.term}>
                    <dt>{term.term}</dt>
                    <dd>{term.definition}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="ev-stack" aria-labelledby="quality-checklist">
        <h2 id="quality-checklist" className="ev-title">{t.dataQuality.checklistTitle}</h2>
        <ul className="qual-checklist" role="list">
          {t.dataQuality.checklist.map(item => (
            <li key={item}>
              <Check aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
