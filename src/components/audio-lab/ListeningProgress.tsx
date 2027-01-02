import type { AudioLabCopy } from './audioLabCopy';
import { figuresFor } from './audioLabWords';
import type { ListenError, ListenProgress } from './listenClient';
import type { Lang } from '../../utils/i18n';

interface ListeningProgressProps {
  progress: ListenProgress;
  copy: AudioLabCopy;
  lang: Lang;
  onCancel: () => void;
}

/** What the engine is doing right now, how far it is, and the way to stop it. */
export function ListeningProgress({ progress, copy, lang, onCancel }: ListeningProgressProps) {
  const share = figuresFor(lang).percent(Math.round(100 * progress.share) / 100);
  const work = copy.work[progress.work];
  return (
    <div className="audio-lab__working">
      <p className="audio-lab__work">
        <span>{work}</span>
        <strong>{share}</strong>
      </p>
      <div
        className="audio-lab__meter"
        role="progressbar"
        aria-label={copy.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(100 * progress.share)}
        aria-valuetext={`${work}, ${share}`}
      >
        <i style={{ inlineSize: `${100 * progress.share}%` }} />
      </div>
      <button type="button" className="audio-lab__button" data-focus-next onClick={onCancel}>
        {copy.cancel}
      </button>
    </div>
  );
}

/** Why the analysis stopped, in words a visitor can act on. */
export function failureWords(error: ListenError, copy: AudioLabCopy, lang: Lang): string {
  const { clock } = figuresFor(lang);
  return error.code === 'too-long' ? copy.tooLong(clock(error.seconds ?? 0), clock(error.limitSeconds ?? 0)) : copy.failures[error.code];
}
