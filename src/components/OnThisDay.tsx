import { useMemo, useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';

import { playMuseumSound } from '../audio/sonicFeedback';
import { useApp } from '../context/AppContext';
import type { MusicDnaData } from '../types';
import { directionFor, localeFor } from '../utils/i18n';
import {
  calendarDayOf,
  firstListensOnThisDay,
  formatCalendarDay,
  obsessionsOnThisDay,
  playsOnThisDayByYear,
  shiftCalendarDay,
  upcomingFirstListens,
  type CalendarDay,
  type YearOnThisDay,
} from '../utils/onThisDay';
import ArtistAvatar from './ArtistAvatar';
import MethodologyPanel from './MethodologyPanel';
import { StudioPhoto, StudioRoom, StudioSpread } from './studio';
import ArtistFactSheet from './time-memory/ArtistFactSheet';
import ArtistShelf from './time-memory/ArtistShelf';
import CalendarLeaf from './time-memory/CalendarLeaf';
import RecordCover from './time-memory/RecordCover';
import { nearestLoops, sessionsOnThisDay, strongestMemory } from './time-memory/dayMemories';
import { onThisDayCopy, type Evidence } from './time-memory/onThisDayCopy';
import { artistFacts, artistSleeve } from './time-memory/roomFacts';
import { formatCount } from './time-memory/roomText';
import './time-memory/onThisDay.css';

interface OnThisDayProps {
  data: MusicDnaData;
  /** Injectable clock for tests; defaults to the visitor's current local day. */
  now?: Date;
}

const TITLE_ID = 'on-this-day-title';

function EvidenceNote({ kind, label }: { kind: Evidence; label: string }) {
  return (
    <p className="otd-evidence" data-evidence={kind}>
      <span aria-hidden="true" />
      {label}
    </p>
  );
}

export default function OnThisDay({ data, now }: OnThisDayProps) {
  const { lang, setActiveTab, setSelectedArtistName } = useApp();
  const copy = onThisDayCopy(lang);
  const locale = localeFor(lang);

  // Read the clock once per mount so a re-render never moves "today".
  const [clock] = useState(() => now ?? new Date());
  const today = useMemo(() => calendarDayOf(clock), [clock]);
  const referenceYear = clock.getFullYear();
  const [calendar, setCalendar] = useState<{ day: CalendarDay; turn: 'forward' | 'back' }>(
    { day: today, turn: 'forward' },
  );
  const selectedDay = calendar.day;
  const isToday = selectedDay.month === today.month && selectedDay.day === today.day;

  const observedFrom = data.snapshot_freshness?.observedFrom ?? null;
  const observedThrough = data.snapshot_freshness?.observedThrough ?? null;
  const hasFirstListens = Array.isArray(data.artist_first_listens);

  const years = useMemo(
    () => playsOnThisDayByYear(data.daily_plays, selectedDay, observedFrom, observedThrough),
    [data.daily_plays, selectedDay, observedFrom, observedThrough],
  );
  const firstListens = useMemo(
    () => firstListensOnThisDay(data.artist_first_listens, selectedDay, observedFrom),
    [data.artist_first_listens, selectedDay, observedFrom],
  );
  const upcoming = useMemo(
    () => (firstListens.length === 0 ? upcomingFirstListens(data.artist_first_listens, selectedDay, observedFrom) : []),
    [firstListens.length, data.artist_first_listens, selectedDay, observedFrom],
  );
  const loops = useMemo(() => obsessionsOnThisDay(data.obsessions, selectedDay), [data.obsessions, selectedDay]);
  const sessions = useMemo(() => sessionsOnThisDay(data.sessions, selectedDay), [data.sessions, selectedDay]);
  const nearest = useMemo(() => nearestLoops(data.obsessions, selectedDay), [data.obsessions, selectedDay]);

  const totalPlays = years.reduce((sum, row) => sum + row.plays, 0);
  const maxPlays = years.reduce((max, row) => Math.max(max, row.plays), 0);
  const loudest = maxPlays > 0 ? years.find(row => row.plays === maxPlays) : undefined;
  const heardYears = years.filter(row => row.plays > 0).length;
  const dayLabel = formatCalendarDay(selectedDay, locale);
  const dayKey = `${selectedDay.month}-${selectedDay.day}`;
  const memory = strongestMemory(data, loops, sessions, loudest);
  const facts = memory ? artistFacts(data, memory.artist) : null;

  const step = (delta: number) => {
    playMuseumSound('navigate');
    setCalendar(current => ({
      day: shiftCalendarDay(current.day, delta),
      turn: delta < 0 ? 'back' : 'forward',
    }));
  };

  const openArtist = (name: string) => {
    playMuseumSound('open');
    setSelectedArtistName(name);
    setActiveTab('artist');
  };

  const weekdayOf = (year: number) => new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, selectedDay.month - 1, selectedDay.day)));

  const openingHeadline = memory
    ? copy.memoryHeadline(memory)
    : years.length > 0 ? copy.silentHeadline : copy.noDaysHeadline;

  return (
    <StudioRoom className="otd" dir={directionFor(lang)} data-testid="on-this-day-room">
      <section className="studio-spread studio-spread--split otd-open" aria-labelledby={TITLE_ID}>
        <div className="studio-spread__media otd-desk">
          <CalendarLeaf day={selectedDay} year={referenceYear} turn={calendar.turn} headingId={TITLE_ID} />
          {memory ? (
            <figure className="otd-memory" key={dayKey}>
              <RecordCover artist={memory.artist} title={memory.title} kind={memory.cover} size={640} />
              <figcaption>{copy.memoryCaption(memory)}</figcaption>
            </figure>
          ) : null}
        </div>

        <div className="studio-spread__copy">
          <p className="studio-headline">{openingHeadline}</p>
          <p className="studio-body">{copy.intro}</p>
          <div className="tm-keys" role="group" aria-label={copy.eyebrow}>
            <button type="button" className="tm-key studio-steel tm-focus" onClick={() => step(-1)} aria-label={copy.previousDay}>
              <ChevronLeft className="nova-mirror-rtl" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="tm-key tm-key--today studio-steel tm-focus"
              onClick={() => setCalendar({ day: today, turn: 'back' })}
              disabled={isToday}
            >
              {copy.today}
            </button>
            <button type="button" className="tm-key studio-steel tm-focus" onClick={() => step(1)} aria-label={copy.nextDay}>
              <ChevronRight className="nova-mirror-rtl" aria-hidden="true" />
            </button>
          </div>
          <p className="sr-only" aria-live="polite">{copy.showingDay(dayLabel)}</p>
        </div>
      </section>

      <div data-testid="on-this-day-years">
        <StudioSpread
          headingLevel={3}
          headline={years.length > 0 ? copy.yearsHeadline(heardYears, years.length) : copy.yearsUnavailable}
        >
          {years.length > 0 ? (
            <>
              <p className="studio-body">{copy.yearsBody} {copy.yearLeaders}</p>
              <p className="otd-total">
                {copy.totalAcrossYears(formatCount(totalPlays, lang), years.length)}
                {loudest ? <span>{copy.loudestYear(loudest.year)}</span> : null}
              </p>
              <h4 className="otd-title">{copy.yearsTitle}</h4>
              <ol className="otd-years" key={dayKey}>
                {years.map((row: YearOnThisDay, index) => {
                  const leader = data.yearly_eras.find(era => era.year === row.year)?.top_artist;
                  const sleeve = leader ? artistSleeve(artistFacts(data, leader), row.year) : null;
                  return (
                    <li
                      key={row.year}
                      data-loudest={row === loudest || undefined}
                      style={{
                        '--otd-share': maxPlays > 0 ? row.plays / maxPlays : 0,
                        '--otd-order': index,
                      } as CSSProperties}
                    >
                      <span className="otd-years__bar" aria-hidden="true"><span /></span>
                      <span className="otd-years__plays">
                        {row.plays > 0
                          ? <><bdi className="otd-years__count">{formatCount(row.plays, lang)}</bdi>{' '}<span className="sr-only">{copy.playsUnit}</span></>
                          : copy.silentDay}
                      </span>
                      <span className="otd-years__year">
                        <bdi>{row.year}</bdi> <small>{weekdayOf(row.year)}</small>
                      </span>
                      {leader && sleeve ? (
                        <span className="otd-years__leader">
                          <RecordCover artist={leader} title={sleeve.title} kind={sleeve.kind} size={120} decorative />
                          <bdi>{leader}</bdi>
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </>
          ) : null}
          <EvidenceNote
            kind={years.length ? 'observed' : 'unavailable'}
            label={copy.evidence[years.length ? 'observed' : 'unavailable']}
          />
        </StudioSpread>
      </div>

      {facts && memory ? (
        <StudioSpread
          headingLevel={3}
          headline={copy.artistHeadline(
            facts.name,
            facts.rank,
            data.core_metrics.unique_artists,
            data.top_artists.length,
          )}
          mediaSide="start"
          media={<StudioPhoto key={facts.name} artist={facts.name} ratio="4 / 3" size={900} />}
        >
          <ArtistFactSheet facts={facts} />
          <button type="button" className="tm-action" onClick={() => openArtist(facts.name)}>
            {copy.openArtist(facts.name)}
            <ArrowUpRight aria-hidden="true" className="nova-mirror-rtl" />
          </button>
        </StudioSpread>
      ) : null}
      {facts ? <ArtistShelf facts={facts} /> : null}

      <div data-testid="on-this-day-loops">
        <StudioSpread
          headingLevel={3}
          headline={loops.length + sessions.length > 0
            ? copy.keptHeadline(loops.length, sessions.length)
            : copy.noLoops}
        >
          <p className="studio-body">{copy.loopsBody}</p>
          {loops.length + sessions.length > 0 ? (
            <ul className="otd-kept">
              {loops.map(loop => (
                <li key={`${loop.artist}-${loop.track}-${loop.date}`}>
                  <RecordCover artist={loop.artist} title={loop.track} kind="track" size={320} decorative />
                  <div>
                    <p className="studio-name">{loop.track}</p>
                    <p><bdi>{loop.artist}</bdi></p>
                    <p>{copy.timesIn(loop.count, Number(loop.date.slice(0, 4)))}</p>
                  </div>
                </li>
              ))}
              {sessions.map(session => {
                const sleeve = artistSleeve(
                  artistFacts(data, session.top_artist),
                  Number(session.start.slice(0, 4)),
                );
                return (
                  <li key={session.id}>
                    <RecordCover
                      artist={session.top_artist}
                      title={sleeve.title}
                      kind={sleeve.kind}
                      size={320}
                      decorative
                    />
                    <div>
                      <p className="studio-name">{session.top_artist}</p>
                      <p>{copy.sessionLed(session.top_artist)} (<bdi>{session.start.slice(0, 4)}</bdi>)</p>
                      <p>{copy.sessionFacts(session.duration_min, session.tracks_count, session.unique_artists)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {nearest.length > 0 ? (
            <div className="otd-nearest">
              <h4 className="otd-title">{copy.nearestTitle}</h4>
              <ul>
                {nearest.map(({ loop, calendarDay, year, daysAway }) => {
                  const date = formatCalendarDay(calendarDay, locale);
                  return (
                    <li key={`${loop.artist}-${loop.track}-${loop.date}`}>
                      <button
                        type="button"
                        className="otd-nearest__card tm-focus"
                        onClick={() => {
                          playMuseumSound('navigate');
                          setCalendar({ day: calendarDay, turn: daysAway < 0 ? 'back' : 'forward' });
                        }}
                      >
                        <RecordCover artist={loop.artist} title={loop.track} kind="track" size={240} decorative />
                        <span className="otd-nearest__date">
                          <span className="sr-only">{copy.goTo}</span>{' '}{date}
                        </span>{' '}
                        <span>{copy.distance(daysAway)}</span>{' '}
                        <span className="otd-nearest__song">{loop.track}</span>{' '}
                        <span><bdi>{loop.artist}</bdi></span>{' '}
                        <span>{copy.timesIn(loop.count, year)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
          <EvidenceNote kind="observed" label={copy.evidence.observed} />
        </StudioSpread>
      </div>

      <div data-testid="on-this-day-first-listens">
        <StudioSpread
          headingLevel={3}
          headline={!hasFirstListens
            ? copy.firstUnavailable
            : firstListens.length > 0 ? copy.firstHeadline(firstListens.length) : copy.noFirstToday}
        >
          <p className="studio-body">{hasFirstListens ? copy.firstBody : copy.firstUnavailableBody}</p>
          {firstListens.length > 0 ? (
            <ul className="otd-first">
              {firstListens.map(entry => (
                <li key={entry.name} className="otd-first__card">
                  <ArtistAvatar name={entry.name} size={88} tooltip={false} decorative />
                  <div className="otd-first__facts">
                    <button
                      type="button"
                      className="otd-first__name studio-name"
                      onClick={() => openArtist(entry.name)}
                      aria-label={copy.openArtist(entry.name)}
                    >
                      {entry.name}
                    </button>
                    <p>{copy.firstPlayedIn(entry.year)} · {copy.yearsAgo(referenceYear - entry.year)}</p>
                    <p>{copy.playsSince(formatCount(entry.plays, lang))}</p>
                    {entry.nearArchiveStart ? <p>{copy.archiveStartNote}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {upcoming.length > 0 ? (
            <div className="otd-upcoming">
              <h4 className="otd-title">{copy.upcomingTitle}</h4>
              <ul className="otd-first">
                {upcoming.map(entry => (
                  <li key={`${entry.name}-${entry.first_date}`} className="otd-first__card">
                    <ArtistAvatar name={entry.name} size={64} tooltip={false} decorative />
                    <div className="otd-first__facts">
                      <button
                        type="button"
                        className="otd-first__name studio-name"
                        onClick={() => openArtist(entry.name)}
                        aria-label={copy.openArtist(entry.name)}
                      >
                        {entry.name}
                      </button>
                      <p>{copy.inDays(entry.daysAhead)} (<bdi>{entry.year}</bdi>)</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <EvidenceNote
            kind={hasFirstListens ? 'derived' : 'unavailable'}
            label={copy.evidence[hasFirstListens ? 'derived' : 'unavailable']}
          />
        </StudioSpread>
      </div>

      <MethodologyPanel
        eyebrow={copy.method.eyebrow}
        title={copy.method.title}
        subtitle={copy.method.subtitle}
        accent="c2"
        stats={[
          {
            label: copy.method.observedPeriod,
            value: observedFrom && observedThrough ? `${observedFrom} — ${observedThrough}` : copy.evidence.unavailable,
          },
          {
            label: copy.method.firstListenNames,
            value: hasFirstListens ? formatCount(data.artist_first_listens?.length ?? 0, lang) : copy.evidence.unavailable,
          },
        ]}
        points={copy.method.points}
      />
    </StudioRoom>
  );
}
