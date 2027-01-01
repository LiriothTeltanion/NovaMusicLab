import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useApp } from '../../context/AppContext';
import type { ImportProgress } from '../../workers/listeningImport/types';
import { importCopy, type ImportStep } from './importCopy';
import { formatBytes, formatCount } from './importFormat';
import type { ProgressFeed } from './progressFeed';
import YearRidges from './YearRidges';
import './importRoom.css';

/** What the room is waiting for: the histories, MusicBee's library or the save. */
export type ImportPhase = 'history' | 'library' | 'saving';

const STEPS: readonly ImportStep[] = ['reading', 'checking', 'building', 'connecting', 'saving'];

interface StepReading {
  step: ImportStep;
  position: number;
  /** 0 to 1, or null when the step is one computation that cannot be measured. */
  done: number | null;
}

function readStep(phase: ImportPhase, progress: ImportProgress | null): StepReading {
  if (phase === 'saving') return { step: 'saving', position: STEPS.length - 1, done: null };
  if (phase === 'library') return { step: 'library', position: 0, done: null };
  const { stage: step = 'reading', bytesRead = 0, bytesTotal = 0, rowsRead = 0, rowsTotal = 0 }: Partial<ImportProgress> = progress ?? {};
  const share = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0);
  if (step === 'opening') return { step, position: 0, done: null };
  if (step === 'reading') return { step, position: 0, done: share(bytesRead, bytesTotal) };
  if (step === 'checking') return { step, position: 1, done: share(rowsRead, rowsTotal) };
  return { step, position: STEPS.indexOf(step), done: null };
}

interface ImportProgressPanelProps {
  feed: ProgressFeed;
  phase: ImportPhase;
  status: string;
  barLabel: string;
  logLabel: string;
  logs: readonly string[];
  onCancel: () => void;
}

export default function ImportProgressPanel({
  feed,
  phase,
  status,
  barLabel,
  logLabel,
  logs,
  onCancel,
}: ImportProgressPanelProps) {
  const { lang } = useApp();
  const copy = importCopy(lang).progress;
  const progress = useSyncExternalStore(feed.subscribe, feed.read, feed.read);
  const { step, position, done } = readStep(phase, progress);
  const overall = Math.round(((position + (done ?? 0)) / STEPS.length) * 100);
  const stage = copy.stages[step];
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  return (
    <div className="import-room import-progress" aria-busy="true">
      <div className="import-progress__head">
        <div role="status" aria-live="polite" aria-atomic="true">
          <p className="import-progress__status">{status}</p>
          <p className="import-progress__stage">{stage}</p>
        </div>
        {phase === 'saving'
          ? <p className="import-note">{copy.cannotCancel}</p>
          : <button type="button" className="import-action" onClick={onCancel}>{copy.cancel}</button>}
      </div>

      <div
        role="progressbar"
        aria-label={barLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={overall}
        aria-valuetext={`${copy.stepOf(position + 1, STEPS.length)}: ${stage}`}
        className="import-meter"
      >
        {STEPS.map((name, index) => (
          <span
            key={name}
            data-state={index < position ? 'done' : index > position ? 'next' : done === null ? 'working' : 'measured'}
          >
            {index === position && done !== null && <i style={{ transform: `scaleX(${done})` }} />}
          </span>
        ))}
      </div>

      {progress && progress.bytesTotal > 0 && (
        <div className="import-progress__reading">
          <dl className="import-progress__figures">
            <div>
              <dt>{copy.bytesRead}</dt>
              <dd><bdi>{formatBytes(progress.bytesRead, lang)}</bdi></dd>
              <dd className="import-note">{copy.ofBytes(formatBytes(progress.bytesTotal, lang))}</dd>
            </div>
            {progress.rowsTotal > 0 && (
              <div>
                <dt>{copy.rowsRead}</dt>
                <dd><bdi>{formatCount(progress.rowsRead, lang)}</bdi></dd>
                <dd className="import-note">{copy.ofRows(formatCount(progress.rowsTotal, lang))}</dd>
              </div>
            )}
          </dl>
          {progress.ridges.length > 0 && (
            <figure className="import-progress__years">
              <YearRidges ridges={progress.ridges} />
              <figcaption className="import-note">{copy.years}</figcaption>
            </figure>
          )}
        </div>
      )}

      {/* A scrollable region needs a name and a stop on the Tab route. */}
      <div ref={logRef} role="log" aria-live="off" aria-label={logLabel} tabIndex={0} className="import-log">
        {logs.map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
      </div>
    </div>
  );
}
