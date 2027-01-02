import { useEffect, useMemo, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { AudioLines, Pause, Play, RotateCcw, Upload } from 'lucide-react';
import { DEMO_SCORE } from '../../engines/audio/demoTrack';
import { useContinuousMotion } from '../../hooks/useContinuousMotion';
import { directionFor } from '../../utils/i18n';
import { AUDIO_LAB_COPY, type AudioFileError } from './audioLabCopy';
import {
  certaintyWords,
  figuresFor,
  keyFigure,
  keyName,
  keyNote,
  speedName,
  tempoFigure,
  tempoNote,
  trackLede,
  type BigFigure,
} from './audioLabWords';
import { ListeningProgress, failureWords } from './ListeningProgress';
import { AUDIO_ACCEPT, createSafeLocalAudioUrl, refuseFile, titleOf, type LocalAudioUrl } from './localAudio';
import { createPlayhead } from './playhead';
import { planCut } from './recordGeometry';
import SongReading from './SongReading';
import SongRecord from './SongRecord';
import TrackComparison from './TrackComparison';
import { useFileDrop } from './useFileDrop';
import { useKeptFocus } from './useKeptFocus';
import { useListening } from './useListening';
import { useSongPalette } from './useSongPalette';
import './audioLab.css';

export { AUDIO_LAB_MAX_FILE_BYTES } from './localAudio';
export type AudioLabLanguage = 'en' | 'es' | 'he';

export interface AudioLabFoundationProps {
  lang: AudioLabLanguage;
}

interface AudioSelection extends LocalAudioUrl {
  file: File;
}

const BRAND_MARK = 'KC ✦ LT';
/** Titles longer than this are set in a smaller size. */
const LONG_TITLE = 26;

/** One of the two big figures of the page, with how sure it is and what to know about it. */
function Figure({ name, figure, note, lang }: { name: string; figure: BigFigure; note: string | null; lang: AudioLabLanguage }) {
  const { value, unit, certainty } = figure;
  return (
    <div className="audio-lab__figure-block" data-certainty={certainty}>
      <dt className="sr-only">{name}</dt>
      <dd className={unit === null ? 'audio-lab__sentence' : 'audio-lab__number'}>
        <strong>{value}</strong>
        {unit !== null && <span>{unit}</span>}
      </dd>
      {unit !== null && (
        <dd className="audio-lab__certainty">
          <span className="audio-lab__lamps" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {certaintyWords(certainty, lang)}
        </dd>
      )}
      {note && <dd className="audio-lab__caption">{note}</dd>}
    </div>
  );
}

export default function AudioLabFoundation({ lang }: AudioLabFoundationProps) {
  const copy = AUDIO_LAB_COPY[lang];
  const figures = useMemo(() => figuresFor(lang), [lang]);
  const palette = useSongPalette();
  const room = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const position = useRef<HTMLSpanElement>(null);
  const [playhead] = useState(createPlayhead);
  const [selection, setSelection] = useState<AudioSelection | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [demoSrc, setDemoSrc] = useState<string | null>(null);
  const [fileError, setFileError] = useState<AudioFileError | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [unplayable, setUnplayable] = useState(false);
  const moves = useContinuousMotion(room);
  const { phase, listen, listenDemo, clear } = useListening();
  useKeptFocus(stage, phase.status);

  useEffect(() => {
    if (!selection) return;
    const currentUrl = selection.objectUrl;
    return () => URL.revokeObjectURL(currentUrl);
  }, [selection]);

  const reset = () => {
    playhead.move(0);
    setPlaying(false);
    setUnplayable(false);
    setDurationSeconds(null);
    setFileError(null);
    setSelection(null);
    setIsDemo(false);
    if (input.current) input.current.value = '';
  };

  const clearAll = () => {
    reset();
    clear();
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    reset();
    const refusal = refuseFile(file);
    if (refusal) {
      clear();
      setFileError(refusal);
      return;
    }
    try {
      setSelection({ file, ...createSafeLocalAudioUrl(file) });
    } catch {
      clear();
      setFileError('metadata');
      return;
    }
    listen(file);
  };

  const handleDemo = () => {
    reset();
    setIsDemo(true);
    listenDemo();
  };

  const dropping = useFileDrop(handleFile);

  const result = phase.status === 'ready' ? phase.result : null;
  const wav = result?.wav ?? null;
  useEffect(() => {
    if (!wav) return;
    const { objectUrl, safeMediaSrc } = createSafeLocalAudioUrl(wav);
    setDemoSrc(safeMediaSrc);
    return () => {
      setDemoSrc(null);
      URL.revokeObjectURL(objectUrl);
    };
  }, [wav]);

  const listening = result?.listening ?? null;
  const evidence = listening?.evidence ?? null;
  const seconds = evidence ? (evidence.source.durationSeconds ?? evidence.source.analyzedSeconds) : 0;
  const song = useMemo(
    () => (listening ? { groove: listening.groove, outline: listening.outline, seconds } : null),
    [listening, seconds],
  );
  const src = selection?.safeMediaSrc ?? demoSrc;

  const seek = (wanted: number) => {
    const at = Math.min(seconds, Math.max(0, wanted));
    if (audio.current && audio.current.readyState > 0) audio.current.currentTime = at;
    playhead.move(at);
  };

  const togglePlay = () => {
    const player = audio.current;
    if (!player) return;
    if (player.paused) player.play().catch(() => setPlaying(false));
    else player.pause();
  };

  useEffect(() => {
    if (!playing || !moves) return undefined;
    let frame = 0;
    const step = () => {
      if (audio.current) playhead.move(audio.current.currentTime);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, moves, playhead]);

  useEffect(() => {
    if (seconds === 0) return undefined;
    return playhead.follow((at) => {
      const text = copy.positionOf(figures.clock(at), figures.clock(seconds));
      if (position.current && position.current.textContent !== text) position.current.textContent = text;
    });
  }, [playhead, seconds, copy, figures]);

  const handleMetadata = (event: SyntheticEvent<HTMLAudioElement>) => {
    const { duration } = event.currentTarget;
    setDurationSeconds(Number.isFinite(duration) && duration >= 0 ? duration : null);
  };

  const name = selection ? titleOf(selection.file.name) : isDemo && phase.status !== 'idle' ? copy.demoName : null;
  const lede = evidence ? trackLede(evidence, lang) : null;
  const problem = fileError ? copy.fileErrors[fileError] : phase.status === 'failed' ? failureWords(phase.error, copy, lang) : null;
  const cut = planCut(seconds);
  const rpm = `${speedName(cut.rpm)} ${copy.rpm}`;
  const key = evidence?.key.key;
  const label = evidence
    ? [BRAND_MARK, key && key.kind !== 'unavailable' ? keyName(key.value, lang, true) : figures.clock(seconds), rpm]
    : [BRAND_MARK];
  const [lit, deep, ice] = [palette.mid, palette.low, palette.high].map((color) => `rgb(${color.map(Math.round).join(' ')})`);

  return (
    <section
      ref={room}
      dir={directionFor(lang)}
      aria-labelledby="audio-lab-foundation-title"
      className="audio-lab"
      data-playing={playing || undefined}
      data-dropping={dropping || undefined}
      style={{ '--lit': lit, '--deep': deep, '--ice': ice } as CSSProperties}
    >
      <p role="status" className="sr-only">
        {lede && `${copy.finished} ${lede}`}
      </p>
      <input
        ref={input}
        type="file"
        accept={AUDIO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label={copy.choose}
        onChange={(event) => handleFile(event.target.files?.[0])}
      />

      <div ref={stage} className="audio-lab__panel audio-lab__stage">
        <div className="audio-lab__head">
          <h1
            id="audio-lab-foundation-title"
            className="audio-lab__title"
            dir={name ? 'auto' : undefined}
            tabIndex={-1}
            data-long={(name?.length ?? 0) > LONG_TITLE || undefined}
            data-focus-next={listening ? '' : undefined}
          >
            {name ?? copy.title}
          </h1>
          {(lede || phase.status === 'idle') && <p className="audio-lab__body">{lede ?? copy.intro}</p>}
          {lede && isDemo && (
            <p className="audio-lab__caption">{copy.demoTruth(figures.number(DEMO_SCORE.bpm), keyName(DEMO_SCORE, lang))}</p>
          )}
        </div>

        <div className="audio-lab__turntable">
          <SongRecord
            song={song}
            progress={phase.status === 'working' ? phase.progress.share : null}
            palette={palette}
            playhead={playhead}
            playing={playing}
            moves={moves}
            label={label}
            formatTime={figures.clock}
            onSeek={seek}
          />
          {listening && (
            <p className="audio-lab__caption">
              {copy.recordCaption(figures.amount(cut.secondsPerTurn, 1, 's'), speedName(cut.rpm))}{' '}
              <span className="audio-lab__pointer-only">{copy.recordHint}</span>
            </p>
          )}
        </div>

        <div className="audio-lab__controls">
          {problem && (
            <p role="alert" className="audio-lab__alert">
              {problem}
            </p>
          )}
          {phase.status === 'working' ? (
            <ListeningProgress progress={phase.progress} copy={copy} lang={lang} onCancel={clearAll} />
          ) : (
            <div className="audio-lab__actions">
              {listening && src && !unplayable && (
                <button type="button" className="audio-lab__button audio-lab__button--lead" onClick={togglePlay}>
                  {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                  {playing ? copy.pause : copy.play}
                </button>
              )}
              {listening && <span ref={position} className="audio-lab__position" />}
              <button
                type="button"
                className={`audio-lab__button${listening ? '' : ' audio-lab__button--lead'}`}
                data-focus-next={listening ? undefined : ''}
                onClick={() => input.current?.click()}
              >
                <Upload aria-hidden="true" />
                {listening ? copy.another : copy.choose}
              </button>
              {!listening && (
                <button type="button" className="audio-lab__button" onClick={handleDemo}>
                  <AudioLines aria-hidden="true" />
                  {copy.demo}
                </button>
              )}
            </div>
          )}
          {listening && unplayable && <p className="audio-lab__caption">{copy.unplayable}</p>}
          {!listening && phase.status !== 'working' && (
            <p className="audio-lab__caption">
              {copy.drop} {copy.accepted}. {copy.formats}
            </p>
          )}
        </div>

        {evidence && (
          <dl className="audio-lab__figures">
            <Figure name={copy.tempo} figure={tempoFigure(evidence, lang)} note={tempoNote(evidence, lang)} lang={lang} />
            <Figure name={copy.key} figure={keyFigure(evidence, lang)} note={keyNote(evidence, lang)} lang={lang} />
          </dl>
        )}
      </div>

      {listening && (
        <>
          <SongReading
            listening={listening}
            seconds={seconds}
            palette={palette}
            playhead={playhead}
            copy={copy}
            figures={figures}
            lang={lang}
            onSeek={seek}
          />
          <TrackComparison track={listening} trackName={name ?? ''} offersDemo={!isDemo} copy={copy} lang={lang} />
        </>
      )}

      {src && (
        <div className="audio-lab__spread audio-lab__file">
          <div className="audio-lab__copy">
            <h2 className="audio-lab__subhead">{isDemo ? copy.demoName : copy.fileTitle}</h2>
            <dl className="audio-lab__facts">
              {selection && (
                <>
                  <div>
                    <dt>{copy.fileName}</dt>
                    <dd dir="auto">{selection.file.name}</dd>
                  </div>
                  <div>
                    <dt>{copy.format}</dt>
                    <dd>{selection.file.type || 'audio'}</dd>
                  </div>
                  <div>
                    <dt>{copy.size}</dt>
                    <dd>{figures.amount(selection.file.size / (1024 * 1024), 1, 'MB')}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>{copy.duration}</dt>
                <dd>{seconds > 0 || durationSeconds !== null ? figures.clock(durationSeconds ?? seconds) : unplayable ? copy.noValue : copy.durationPending}</dd>
              </div>
              {result && evidence && (
                <>
                  <div>
                    <dt>{copy.channels}</dt>
                    <dd>{figures.number(result.sourceChannels)}</dd>
                  </div>
                  <div>
                    <dt>{copy.sampleRate}</dt>
                    <dd>{figures.amount(evidence.source.sampleRate / 1000, 1, 'kHz')}</dd>
                  </div>
                </>
              )}
            </dl>
            {result && result.sourceChannels > 2 && <p className="audio-lab__caption">{copy.folded}</p>}
            {result?.resampled && <p className="audio-lab__caption">{copy.resampled}</p>}
          </div>
          <div className="audio-lab__figure">
            <audio
              ref={audio}
              controls
              preload="metadata"
              src={src}
              aria-label={copy.preview}
              onLoadedMetadata={handleMetadata}
              onError={() => setUnplayable(true)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(event) => playhead.move(event.currentTarget.currentTime)}
              onSeeked={(event) => playhead.move(event.currentTarget.currentTime)}
            />
            <button type="button" className="audio-lab__button" onClick={clearAll}>
              <RotateCcw aria-hidden="true" />
              {copy.clear}
            </button>
          </div>
        </div>
      )}

      {!listening && phase.status !== 'working' && (
        <div data-testid="audio-analysis-boundary" className="audio-lab__spread">
          <div className="audio-lab__copy">
            <h2 className="audio-lab__headline">{copy.boundaryTitle}</h2>
            <p className="audio-lab__body">{copy.boundaryBody}</p>
          </div>
          <div className="audio-lab__figure">
            <h3 className="audio-lab__subhead">{copy.plannedTitle}</h3>
            <ul className="audio-lab__planned">
              {copy.planned.map((item) => (
                <li key={item}>
                  <span>{item}</span>
                  <span>{copy.notRun}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="audio-lab__notes-on-trust">
        <div>
          <h2 className="audio-lab__subhead">{copy.trustTitle}</h2>
          {copy.trust.map((paragraph) => (
            <p key={paragraph} className="audio-lab__body">
              {paragraph}
            </p>
          ))}
        </div>
        <div>
          <h2 className="audio-lab__subhead">{copy.privacyTitle}</h2>
          <p className="audio-lab__body">{copy.privacyBody}</p>
          <p className="audio-lab__body">{copy.rightsNote}</p>
        </div>
      </div>
    </section>
  );
}
