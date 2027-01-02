import type { ReactNode } from 'react';
import type { TrackListening } from '../../engines/audio';
import type { Lang } from '../../utils/i18n';
import type { AudioLabCopy } from './audioLabCopy';
import {
  balanceHeadline,
  certaintyWords,
  loudnessWords,
  notesHeadline,
  peakWords,
  rangeWords,
  readingRows,
  reasonWords,
  relativeNote,
  scaleOf,
  stereoWords,
  tapeHeadline,
  type Figures,
  type ReadingRow,
} from './audioLabWords';
import type { Playhead } from './playhead';
import ReadingTable from './ReadingTable';
import { BalanceMeters, LoudnessLine, NoteKeys, StereoScreen } from './songCharts';
import type { SongPalette } from './songPainters';
import SongTape from './SongTape';

interface SongReadingProps {
  listening: TrackListening;
  seconds: number;
  palette: SongPalette;
  playhead: Playhead;
  copy: AudioLabCopy;
  figures: Figures;
  lang: Lang;
  onSeek: (seconds: number) => void;
}

/** One figure a line, each with what it means for a listener. */
function Facts({ rows, notes = {}, lang }: { rows: ReadingRow[]; notes?: Record<string, string | null>; lang: Lang }) {
  return (
    <dl className="audio-lab__facts">
      {rows.map((row) => (
        <div key={row.id}>
          <dt>{row.label}</dt>
          <dd>
            <strong>{row.value ?? certaintyWords(row.certainty, lang)}</strong>
            {row.value !== null && notes[row.id] && <span>{notes[row.id]}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Headline({ children, notes }: { children: ReactNode; notes: Array<string | null> }) {
  return (
    <>
      <h2 className="audio-lab__headline">{children}</h2>
      {notes.map(
        (note) =>
          note && (
            <p key={note} className="audio-lab__body">
              {note}
            </p>
          ),
      )}
    </>
  );
}

/** What the engine read, one idea a spread: the song over time, its notes, its loudness, its stereo and its spectrum. */
export default function SongReading({ listening, seconds, palette, playhead, copy, figures, lang, onSeek }: SongReadingProps) {
  const { evidence, balance, loudnessCurve, scope } = listening;
  const { key, loudness, stereo } = evidence;
  const rows = readingRows(listening, lang);
  const pick = (...ids: string[]) => rows.filter((row) => ids.includes(row.id));
  const loudnessText = loudnessWords(evidence, lang);
  const stereoText = stereoWords(evidence, lang);
  const firstStereoRow = rows.findIndex((row) => row.id === 'width');

  return (
    <>
      <div className="audio-lab__wide">
        <Headline notes={[]}>{tapeHeadline(listening, lang)}</Headline>
        <SongTape
          listening={listening}
          seconds={seconds}
          palette={palette}
          playhead={playhead}
          label={copy.position}
          positionOf={copy.positionOf}
          formatTime={figures.clock}
          formatHertz={(hertz) => (hertz < 1000 ? figures.amount(hertz, 0, 'Hz') : figures.amount(hertz / 1000, 0, 'kHz'))}
          onSeek={onSeek}
        />
        <p className="audio-lab__caption">{copy.tapeCaption}</p>
      </div>

      <div className="audio-lab__spread">
        <div className="audio-lab__copy">
          <Headline notes={[reasonWords(key.key, lang), relativeNote(evidence, lang), key.chroma && copy.notesCaption]}>
            {notesHeadline(evidence, lang)}
          </Headline>
          <Facts rows={pick('key', 'keyOther', 'tuning')} notes={{ key: certaintyWords(rows.find((row) => row.id === 'key')?.certainty ?? 'guess', lang) }} lang={lang} />
        </div>
        {key.chroma && (
          <div className="audio-lab__figure">
            <NoteKeys
              chroma={key.chroma}
              scale={key.key.kind === 'unavailable' ? [] : scaleOf(key.key.value)}
              mode={key.key.kind === 'unavailable' ? 'minor' : key.key.value.mode}
              lang={lang}
            />
          </div>
        )}
      </div>

      <div className="audio-lab__panel audio-lab__spread">
        <div className="audio-lab__copy">
          <Headline notes={[loudnessText.note]}>{loudnessText.headline}</Headline>
          <Facts
            rows={pick('integrated', 'range', 'truePeak')}
            notes={{
              range: loudness.range.kind === 'unavailable' ? null : rangeWords(loudness.range.value, lang),
              truePeak: loudness.truePeak.kind === 'unavailable' ? null : peakWords(loudness.truePeak.value, lang),
            }}
            lang={lang}
          />
        </div>
        {loudnessCurve && (
          <div className="audio-lab__figure">
            <LoudnessLine
              curve={loudnessCurve}
              seconds={seconds}
              average={loudness.integrated.kind === 'unavailable' ? null : loudness.integrated.value}
              averageLabel={copy.average}
              streamingLabel={copy.streamingLevel}
              description={`${copy.loudnessCaption} ${loudnessText.headline}.`}
              lang={lang}
            />
            <p className="audio-lab__caption">{copy.loudnessCaption}</p>
          </div>
        )}
      </div>

      <div className="audio-lab__spread" data-figure-first>
        <div className="audio-lab__copy">
          <Headline notes={[stereoText.note]}>{stereoText.headline}</Headline>
          {stereo.width.kind !== 'unavailable' && (
            <Facts rows={pick('width', 'correlation', 'sides')} notes={{ correlation: copy.correlationHelp }} lang={lang} />
          )}
        </div>
        {scope && (
          <div className="audio-lab__figure">
            <StereoScreen scope={scope} palette={palette} description={`${copy.scopeCaption} ${stereoText.headline}.`} />
            <p className="audio-lab__caption">{copy.scopeCaption}</p>
          </div>
        )}
      </div>

      {balance && (
        <div className="audio-lab__spread">
          <div className="audio-lab__copy">
            <Headline notes={[]}>{balanceHeadline(balance, lang)}</Headline>
          </div>
          <div className="audio-lab__figure">
            <BalanceMeters balance={balance} lang={lang} />
          </div>
        </div>
      )}

      <div className="audio-lab__tables">
        <ReadingTable caption={copy.tableTitle} rows={rows.slice(0, firstStereoRow)} copy={copy} lang={lang} />
        <ReadingTable caption={copy.tableStereo} rows={rows.slice(firstStereoRow)} copy={copy} lang={lang} />
      </div>
    </>
  );
}
