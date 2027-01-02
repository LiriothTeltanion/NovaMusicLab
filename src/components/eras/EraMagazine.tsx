import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import { directionFor, localeFor, pickLanguage } from '../../utils/i18n';
import type { CastMember } from './cast';
import { ERAS_COPY, spellerFor, type ErasCopy, type Speller } from './copy';
import { coverFileFor } from './coverFiles';
import EraCover from './EraCover';
import EraMonths from './EraMonths';
import EraPeople from './EraPeople';
import EraSong from './EraSong';
import EraStand from './EraStand';
import { buildShelf, type EraIssue } from './issues';
import { hasPortrait } from './portraits';
import { songOf } from './song';
import './magazine.css';

interface EraMagazineProps {
  data: MusicDnaData;
  year: number;
  /** True only for the museum this site publishes, which has illustrated covers of its own. */
  isPublicMuseum: boolean;
  onSelect: (year: number) => void;
  /** What the room already tells about the year; it becomes the centre pages of the issue. */
  children: ReactNode;
}

/** The strongest dated fact of a person, short enough for a cover line. */
function coverFact(person: CastMember, copy: ErasCopy, spell: Speller): string | null {
  for (const proof of person.proofs) {
    if (proof.kind === 'song') return copy.coverSong(proof.title);
    if (proof.kind === 'repeat') return copy.coverRepeat(proof.count);
    if (proof.kind === 'marathon') return copy.coverHours(spell.number(proof.minutes / 60, 1));
    if (proof.kind === 'arrival') return copy.coverArrival;
  }
  return null;
}

export default function EraMagazine({ data, year, isPublicMuseum, onSelect, children }: EraMagazineProps) {
  const { lang } = useApp();
  const still = Boolean(useReducedMotion());
  const copy = pickLanguage(lang, ERAS_COPY);
  const spell = useMemo(() => spellerFor(localeFor(lang)), [lang]);
  const isRtl = directionFor(lang) === 'rtl';
  const { issues } = useMemo(() => buildShelf(data, hasPortrait), [data]);
  const index = issues.findIndex(item => item.year === year);
  const issue = issues[index];
  const song = useMemo(() => (issue ? songOf(data, issue.record) : null), [data, issue]);
  const coverLines = useMemo(() => new Map(issues.map(item => [item.year, item.cast.slice(1, 3).flatMap(person => {
    const fact = coverFact(person, copy, spell);
    return fact ? [{ name: person.name, fact }] : [];
  })])), [copy, issues, spell]);

  const opening = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opensFromTheTop = useRef(false);
  useEffect(() => {
    if (!opensFromTheTop.current) return;
    opensFromTheTop.current = false;
    title.current?.focus({ preventScroll: true });
    opening.current?.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [still, year]);

  // An archive without plays in this year has no issue to show; the room keeps the rest.
  if (!issue) return <>{children}</>;

  const { record, previous, palette } = issue;
  const headlineOf = (item: EraIssue) => copy.headline(item.headline, item.year, spell);
  const turnOf = (name: string) => issues.slice(0, index).filter(item => item.cast.some(person => person.name === name)).length;
  // "42% less" above and "42% fewer" below would say it twice.
  const saidAlready = issue.headline.kind === 'surge' || issue.headline.kind === 'drop';
  const sentences = [saidAlready ? null : copy.change(record, spell), copy.calendarNote(record, previous, spell), copy.peak(record, spell)];
  const isPlate = coverFileFor(issue.year, issue.fingerprint, isPublicMuseum)?.kind === 'plate';
  const neighbours = [
    { item: issues[index - 1], label: copy.previousIssue, Arrow: isRtl ? ArrowRight : ArrowLeft, side: 'previous' },
    { item: issues[index + 1], label: copy.nextIssue, Arrow: isRtl ? ArrowLeft : ArrowRight, side: 'next' },
  ] as const;
  const inks = {
    '--era-deep': palette.deep,
    '--era-dark': palette.dark,
    '--era-hot': palette.hot,
    '--era-light': palette.light,
  } as CSSProperties;

  return (
    <section className="era-issue" aria-label={copy.issue(issue.year)} data-testid="era-issue" data-year={issue.year}>
      <div ref={opening} className="era-opening nova-on-dark" style={inks}>
        <EraStand
          issues={issues}
          index={index}
          isPublicMuseum={isPublicMuseum}
          isRtl={isRtl}
          label={copy.coverLabel(issue.year, issue.artist, headlineOf(issue))}
          lines={coverLines}
          onTurn={onSelect}
        />
        <div className="era-opening__words">
          <h3 ref={title} tabIndex={-1}>{headlineOf(issue)}</h3>
          <p className="era-opening__total"><strong>{spell.number(record.era.plays)}</strong> <span>{copy.period(record, spell)}</span></p>
          <p className="era-opening__text">{sentences.filter(Boolean).join(' ')}</p>
          <EraMonths year={record} previous={previous} copy={copy} spell={spell} />
          {issues.length > 1 && (
            <div className="era-turns">
              {neighbours.map(({ item, label, Arrow, side }) => (
                <button
                  key={side}
                  type="button"
                  className="era-turn"
                  data-side={side}
                  // Not `disabled`: a button that switches itself off under the finger would drop the keyboard's place.
                  aria-disabled={!item || undefined}
                  onClick={() => { if (item) onSelect(item.year); }}
                  aria-label={item ? `${label}: ${item.year}, ${item.artist}` : label}
                >
                  <Arrow aria-hidden="true" />
                  <span><small>{label}</small><b>{item ? item.year : '—'}</b></span>
                </button>
              ))}
              <p>{copy.turnHint}</p>
            </div>
          )}
        </div>
      </div>

      <EraPeople people={issue.cast} year={issue.year} turnOf={turnOf} copy={copy} spell={spell} />
      {song && <EraSong song={song} lead={issue.artist} year={issue.year} copy={copy} spell={spell} />}

      <div className="era-centre">{children}</div>

      <footer className="era-colophon">
        <h4>{copy.evidence}</h4>
        <dl>
          <div><dt>{copy.observed}</dt><dd>{copy.observedText}</dd></div>
          <div><dt>{copy.calculated}</dt><dd>{copy.calculatedText}</dd></div>
          <div><dt>{copy.interpreted}</dt><dd>{copy.interpretedText}</dd></div>
        </dl>
        <p>
          {copy.coverMade({ artist: issue.artist, genre: issue.place.genre, year: issue.year, peak: record.peakMonth === null ? null : spell.month(record.peakMonth) })}{' '}
          {isPlate ? copy.coverPlate : copy.coverCode}{' '}
          {issue.weeks.some(plays => plays > 0) && `${copy.weeks(issue.year)}.`}
        </p>
      </footer>

      {issues.length > 1 && (
        <div className="era-shelf">
          {neighbours.map(({ item, label, side }) => item && (
            <button
              key={side}
              type="button"
              className="era-shelf__issue"
              data-side={side}
              onClick={() => { opensFromTheTop.current = true; onSelect(item.year); }}
            >
              <span className="era-shelf__cover" aria-hidden="true"><EraCover issue={item} isPublicMuseum={isPublicMuseum} size="small" /></span>
              <span className="era-shelf__words">
                <small>{label}</small>
                <b>{item.year}</b>
                <span>{headlineOf(item)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
