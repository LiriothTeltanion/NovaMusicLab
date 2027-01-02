import { useMemo, useRef, useState } from 'react';
import { AudioLines, Upload } from 'lucide-react';
import { compareToReference, type TrackListening } from '../../engines/audio';
import type { Lang } from '../../utils/i18n';
import type { AudioFileError, AudioLabCopy } from './audioLabCopy';
import { comparisonRows, comparisonWords } from './audioLabWords';
import { ListeningProgress, failureWords } from './ListeningProgress';
import { AUDIO_ACCEPT, refuseFile, titleOf } from './localAudio';
import { DifferenceMeters } from './songCharts';
import { useListening } from './useListening';

interface TrackComparisonProps {
  track: TrackListening;
  trackName: string;
  /** The synthetic piece is no reference for itself. */
  offersDemo: boolean;
  copy: AudioLabCopy;
  lang: Lang;
}

/** A second track beside the first: what a producer checks before a release. */
export default function TrackComparison({ track, trackName, offersDemo, copy, lang }: TrackComparisonProps) {
  const reference = useListening();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [fileError, setFileError] = useState<AudioFileError | null>(null);
  const { phase } = reference;
  const other = phase.status === 'ready' ? phase.result.listening : null;
  const comparison = useMemo(() => (other ? compareToReference(track, other) : null), [track, other]);

  const choose = (file: File | undefined) => {
    if (!file) return;
    const refusal = refuseFile(file);
    setFileError(refusal);
    if (refusal) {
      reference.clear();
      return;
    }
    setName(titleOf(file.name));
    reference.listen(file);
  };
  const clear = () => {
    setFileError(null);
    reference.clear();
    if (input.current) input.current.value = '';
  };
  const problem = fileError ? copy.fileErrors[fileError] : phase.status === 'failed' ? failureWords(phase.error, copy, lang) : null;
  const words = comparison ? comparisonWords(comparison, lang) : { headline: copy.compareTitle, note: copy.compareBody };

  return (
    <div className="audio-lab__panel audio-lab__comparison">
      <div className="audio-lab__copy">
        <h2 className="audio-lab__headline">{words.headline}</h2>
        {words.note && <p className="audio-lab__body">{words.note}</p>}
        {problem && (
          <p role="alert" className="audio-lab__alert">
            {problem}
          </p>
        )}
        {phase.status === 'working' ? (
          <ListeningProgress progress={phase.progress} copy={copy} lang={lang} onCancel={clear} />
        ) : (
          <div className="audio-lab__actions">
            <button type="button" className="audio-lab__button" onClick={() => input.current?.click()}>
              <Upload aria-hidden="true" />
              {copy.compareChoose}
            </button>
            {!comparison && offersDemo && (
              <button
                type="button"
                className="audio-lab__button"
                onClick={() => {
                  setFileError(null);
                  setName(copy.demoName);
                  reference.listenDemo();
                }}
              >
                <AudioLines aria-hidden="true" />
                {copy.compareDemo}
              </button>
            )}
            {comparison && (
              <button type="button" className="audio-lab__button" onClick={clear}>
                {copy.compareClear}
              </button>
            )}
          </div>
        )}
        <input
          ref={input}
          type="file"
          accept={AUDIO_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-label={copy.compareChoose}
          onChange={(event) => choose(event.target.files?.[0])}
        />
      </div>

      {comparison && other && (
        <>
          <table className="audio-lab__table">
              <caption className="sr-only">{words.headline}</caption>
              <thead>
                <tr>
                  <th scope="col">{copy.compareMeasure}</th>
                  <th scope="col">
                    {copy.compareThis}
                    <bdi>{trackName}</bdi>
                  </th>
                  <th scope="col">
                    {copy.compareOther}
                    <bdi>{name}</bdi>
                  </th>
                  <th scope="col">{copy.compareDifference}</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows(comparison, track.evidence, other.evidence, lang).map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    <td>{row.mine ?? copy.noValue}</td>
                    <td>{row.theirs ?? copy.noValue}</td>
                    <td>{row.difference ?? copy.noValue}</td>
                  </tr>
                ))}
              </tbody>
          </table>
          {comparison.spectralBalance && (
            <div>
              <h3 className="audio-lab__subhead">{copy.compareBalance}</h3>
              <DifferenceMeters differences={comparison.spectralBalance} lang={lang} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
