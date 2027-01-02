/**
 * Sentences and figures built from a reading, in the three languages of the
 * museum. Every headline of the room is computed here, so a test can check
 * that the words say what the numbers say and no more.
 */
import type {
  AudioAnalysisEvidenceV1,
  AudioUnavailableReason,
  ComparedValue,
  EvidenceValue,
  KeyMode,
  KeyRelation,
  ReferenceComparison,
  SpectralRegionId,
  SpectralRegionShare,
  TempoRelation,
  TrackListening,
} from '../../engines/audio';
import { localeFor, type Lang } from '../../utils/i18n';

/** Level several large streaming services bring every track to. */
export const STREAMING_LUFS = -14;

/* ── Figures ───────────────────────────────────────────────────────────── */

export interface Figures {
  /** At most `digits` decimals. */
  number: (value: number, digits?: number) => string;
  /** Exactly `digits` decimals and a unit; `signed` writes the plus. */
  amount: (value: number, digits: number, unit: string, signed?: boolean) => string;
  percent: (share: number) => string;
  /** 3:07, or 1:02:09 from one hour. */
  clock: (seconds: number) => string;
  list: (items: string[]) => string;
}

export function figuresFor(lang: Lang): Figures {
  const locale = localeFor(lang);
  // In Hebrew a number and its unit read left to right as one piece.
  const piece = (text: string) => (lang === 'he' ? `\u2066${text}\u2069` : text);
  return {
    number: (value, digits = 0) => piece(new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)),
    amount: (value, digits, unit, signed = false) => {
      const format = new Intl.NumberFormat(locale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        signDisplay: signed ? 'exceptZero' : 'negative',
      });
      return piece(unit ? `${format.format(value)}\u00a0${unit}` : format.format(value));
    },
    percent: (share) => piece(new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: share < 0.1 ? 1 : 0 }).format(share)),
    clock: (seconds) => {
      const total = Math.max(0, Math.round(seconds));
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      const rest = String(total % 60).padStart(2, '0');
      return piece(hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`);
    },
    list: (items) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items),
  };
}

/* ── How sure a reading is ─────────────────────────────────────────────── */

export type Certainty = 'measured' | 'firm' | 'likely' | 'guess' | 'unavailable';

/**
 * Confidence in words. Key never reaches `firm`: on real songs its highest
 * confidences were right about half of the time, unlike those of tempo.
 */
export function certaintyOf(value: EvidenceValue<unknown>): Certainty {
  if (value.kind !== 'estimated') return value.kind;
  const confidence = value.confidence ?? 0;
  if (confidence >= 0.75 && value.algorithm !== 'key') return 'firm';
  return confidence >= 0.5 ? 'likely' : 'guess';
}

const CERTAINTY: Record<Lang, Record<Certainty, string>> = {
  en: {
    measured: 'Measured',
    firm: 'Firm reading',
    likely: 'Likely',
    guess: 'A guess: check it by ear',
    unavailable: 'Not reliable here',
  },
  es: {
    measured: 'Medido',
    firm: 'Lectura firme',
    likely: 'Probable',
    guess: 'Suposición: compruébalo de oído',
    unavailable: 'Aquí no es fiable',
  },
  he: {
    measured: 'נמדד',
    firm: 'קריאה יציבה',
    likely: 'סביר',
    guess: 'השערה: כדאי לבדוק באוזן',
    unavailable: 'לא אמין כאן',
  },
};

export function certaintyWords(certainty: Certainty, lang: Lang): string {
  return CERTAINTY[lang][certainty];
}

const REASONS: Record<Lang, Record<AudioUnavailableReason, string>> = {
  en: {
    silence: 'There is only silence.',
    'too-short': 'The file is too short for this reading.',
    'mono-source': 'The file has a single channel, so there is no stereo to measure.',
    'silent-channel': 'One of the two channels is silent.',
    'no-stable-pulse': 'No regular hits to count: it may be free tempo, speech or ambient sound.',
    'not-tonal': 'Mostly noise or percussion, with few clear notes.',
    'ambiguous-key': 'Two keys fit the notes equally well.',
    'unstable-tuning': 'The notes do not settle on one tuning.',
    'segmented-analysis': 'Only part of the file was read.',
    'depends-on-unavailable-value': 'It depends on another value that could not be read.',
  },
  es: {
    silence: 'Solo hay silencio.',
    'too-short': 'El archivo es demasiado corto para esta lectura.',
    'mono-source': 'El archivo tiene un solo canal, así que no hay estéreo que medir.',
    'silent-channel': 'Uno de los dos canales está en silencio.',
    'no-stable-pulse': 'No hay golpes regulares que contar: puede ser tempo libre, voz hablada o sonido ambiental.',
    'not-tonal': 'Casi todo es ruido o percusión, con pocas notas claras.',
    'ambiguous-key': 'Dos tonalidades encajan igual de bien con las notas.',
    'unstable-tuning': 'Las notas no se asientan en una afinación.',
    'segmented-analysis': 'Solo se leyó una parte del archivo.',
    'depends-on-unavailable-value': 'Depende de otro dato que no se pudo leer.',
  },
  he: {
    silence: 'יש רק שקט.',
    'too-short': 'הקובץ קצר מדי לקריאה הזאת.',
    'mono-source': 'בקובץ יש ערוץ אחד, ולכן אין סטריאו למדוד.',
    'silent-channel': 'אחד משני הערוצים שקט.',
    'no-stable-pulse': 'אין מכות סדירות לספור: ייתכן שזה קצב חופשי, דיבור או צליל סביבה.',
    'not-tonal': 'כמעט הכול רעש או כלי הקשה, עם מעט צלילים ברורים.',
    'ambiguous-key': 'שני סולמות מתאימים לצלילים באותה מידה.',
    'unstable-tuning': 'הצלילים אינם מתייצבים על כוונון אחד.',
    'segmented-analysis': 'נקרא רק חלק מהקובץ.',
    'depends-on-unavailable-value': 'זה תלוי בערך אחר שלא ניתן היה לקרוא.',
  },
};

/** Why a value is missing; `null` when it is there. */
export function reasonWords(value: EvidenceValue<unknown>, lang: Lang): string | null {
  return value.kind === 'unavailable' ? REASONS[lang][value.reason] : null;
}

/* ── Notes and keys ────────────────────────────────────────────────────── */

/** Usual spelling of each tonic: a letter, with `b` or `#` after it. */
const SPELLING: Record<KeyMode, string[]> = {
  major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
};
const STEPS = 'CDEFGAB';
const STEP_NAMES: Record<Lang, string[]> = {
  en: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  es: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
  he: ['דו', 'רה', 'מי', 'פה', 'סול', 'לה', 'סי'],
};
const ACCIDENTALS: Record<Lang, { '#': string; b: string }> = {
  en: { '#': ' sharp', b: ' flat' },
  es: { '#': ' sostenido', b: ' bemol' },
  he: { '#': ' דיאז', b: ' במול' },
};
const MODES: Record<Lang, Record<KeyMode, string>> = {
  en: { major: 'major', minor: 'minor' },
  es: { major: 'mayor', minor: 'menor' },
  he: { major: 'מז׳ור', minor: 'מינור' },
};

/** Name of a note. `short` uses the signs ♯ and ♭ instead of words, except in Hebrew. */
export function noteName(pitchClass: number, mode: KeyMode, lang: Lang, short = false): string {
  const spelled = SPELLING[mode][pitchClass];
  const name = STEP_NAMES[lang][STEPS.indexOf(spelled[0])];
  const accidental = spelled[1] as '#' | 'b' | undefined;
  if (!accidental) return name;
  if (short && lang !== 'he') return name + (accidental === '#' ? '♯' : '♭');
  return name + ACCIDENTALS[lang][accidental];
}

export function keyName(key: { tonicIndex: number; mode: KeyMode }, lang: Lang, short = false): string {
  return `${noteName(key.tonicIndex, key.mode, lang, short)} ${MODES[lang][key.mode]}`;
}

/** Semitones above the tonic of the seven notes of each mode. */
const SCALES: Record<KeyMode, number[]> = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

/** Pitch classes of a key, from its tonic up. */
export function scaleOf(key: { tonicIndex: number; mode: KeyMode }): number[] {
  return SCALES[key.mode].map((step) => (key.tonicIndex + step) % 12);
}

/* ── The sentence under the title ──────────────────────────────────────── */

type Sure = 'firm' | 'likely' | 'guess';

const TEMPO_PHRASE: Record<Lang, Record<Sure, (bpm: string) => string> & { none: string }> = {
  en: {
    firm: (bpm) => `A steady ${bpm} beats per minute`,
    likely: (bpm) => `About ${bpm} beats per minute`,
    guess: (bpm) => `Perhaps ${bpm} beats per minute`,
    none: 'No steady beat',
  },
  es: {
    firm: (bpm) => `Un pulso firme de ${bpm} por minuto`,
    likely: (bpm) => `Unos ${bpm} pulsos por minuto`,
    guess: (bpm) => `Quizá ${bpm} pulsos por minuto`,
    none: 'Sin un pulso estable',
  },
  he: {
    firm: (bpm) => `קצב יציב של ${bpm} פעימות בדקה`,
    likely: (bpm) => `בערך ${bpm} פעימות בדקה`,
    guess: (bpm) => `אולי ${bpm} פעימות בדקה`,
    none: 'בלי פעימה יציבה',
  },
};

const KEY_PHRASE: Record<Lang, { likely: (key: string) => string; guess: (key: string) => string; between: (one: string, other: string) => string; none: string }> = {
  en: {
    likely: (key) => `probably in ${key}`,
    guess: (key) => `perhaps in ${key}`,
    between: (one, other) => `between ${one} and ${other}`,
    none: 'with no clear key',
  },
  es: {
    likely: (key) => `probablemente en ${key}`,
    guess: (key) => `quizá en ${key}`,
    between: (one, other) => `entre ${one} y ${other}`,
    none: 'sin una tonalidad clara',
  },
  he: {
    likely: (key) => `כנראה ב${key}`,
    guess: (key) => `אולי ב${key}`,
    between: (one, other) => `בין ${one} ל${other}`,
    none: 'בלי סולם ברור',
  },
};

const LEVEL_PHRASE: Record<Lang, { quieter: (by: string) => string; louder: (by: string) => string; equal: string }> = {
  en: {
    quieter: (by) => `It sits ${by} below the level most streaming services play at.`,
    louder: (by) => `It sits ${by} above the level most streaming services play at.`,
    equal: 'Its level is the one most streaming services play at.',
  },
  es: {
    quieter: (by) => `Está ${by} por debajo del nivel al que reproduce la mayoría de los servicios de streaming.`,
    louder: (by) => `Está ${by} por encima del nivel al que reproduce la mayoría de los servicios de streaming.`,
    equal: 'Su nivel es el que usa la mayoría de los servicios de streaming.',
  },
  he: {
    quieter: (by) => `הוא ${by} מתחת לרמה שבה מנגנים רוב שירותי הסטרימינג.`,
    louder: (by) => `הוא ${by} מעל הרמה שבה מנגנים רוב שירותי הסטרימינג.`,
    equal: 'הרמה שלו היא זו שבה מנגנים רוב שירותי הסטרימינג.',
  },
};

/** The two keys that tie when the engine prefers not to choose; `null` otherwise. */
export function tiedKeys(evidence: AudioAnalysisEvidenceV1): [{ tonicIndex: number; mode: KeyMode }, { tonicIndex: number; mode: KeyMode }] | null {
  const { key, candidates } = evidence.key;
  if (key.kind !== 'unavailable' || key.reason !== 'ambiguous-key' || candidates.length < 2) return null;
  return [candidates[0], candidates[1]];
}

/** Tempo, key and level of a track in one line, with the doubt of each reading in the words. */
export function trackLede(evidence: AudioAnalysisEvidenceV1, lang: Lang): string {
  const figures = figuresFor(lang);
  const { bpm } = evidence.tempo;
  const { key } = evidence.key;
  const tempoWords =
    bpm.kind === 'unavailable'
      ? TEMPO_PHRASE[lang].none
      : TEMPO_PHRASE[lang][bpm.kind === 'measured' ? 'firm' : (certaintyOf(bpm) as Sure)](figures.number(bpm.value, 1));
  const tie = tiedKeys(evidence);
  let keyWords = KEY_PHRASE[lang].none;
  if (tie) keyWords = KEY_PHRASE[lang].between(keyName(tie[0], lang), keyName(tie[1], lang));
  else if (key.kind !== 'unavailable') keyWords = KEY_PHRASE[lang][certaintyOf(key) === 'guess' ? 'guess' : 'likely'](keyName(key.value, lang));

  const { integrated } = evidence.loudness;
  if (integrated.kind === 'unavailable') return `${tempoWords}, ${keyWords}.`;
  const away = integrated.value - STREAMING_LUFS;
  const by = figures.amount(Math.abs(away), 1, 'dB');
  const level = Math.abs(away) < 1 ? LEVEL_PHRASE[lang].equal : LEVEL_PHRASE[lang][away < 0 ? 'quieter' : 'louder'](by);
  return `${tempoWords}, ${keyWords}. ${level}`;
}

/* ── The two big figures ───────────────────────────────────────────────── */

export interface BigFigure {
  value: string;
  /** Small word under the figure; `null` when `value` is already a sentence. */
  unit: string | null;
  certainty: Certainty;
}

const BEATS: Record<Lang, string> = { en: 'beats per minute', es: 'pulsos por minuto', he: 'פעימות בדקה' };
const KEY_KIND: Record<Lang, Record<KeyMode, string>> = {
  en: { major: 'major key', minor: 'minor key' },
  es: { major: 'tonalidad mayor', minor: 'tonalidad menor' },
  he: { major: 'סולם מז׳ור', minor: 'סולם מינור' },
};

export function tempoFigure(evidence: AudioAnalysisEvidenceV1, lang: Lang): BigFigure {
  const { bpm } = evidence.tempo;
  const certainty = certaintyOf(bpm);
  if (bpm.kind === 'unavailable') return { value: certaintyWords(certainty, lang), unit: null, certainty };
  return { value: figuresFor(lang).number(bpm.value, 1), unit: BEATS[lang], certainty };
}

/** The tonic in large and the mode under it, or the two keys that tie. */
export function keyFigure(evidence: AudioAnalysisEvidenceV1, lang: Lang): BigFigure {
  const { key } = evidence.key;
  const certainty = certaintyOf(key);
  if (key.kind !== 'unavailable') {
    return { value: noteName(key.value.tonicIndex, key.value.mode, lang, true), unit: KEY_KIND[lang][key.value.mode], certainty };
  }
  const tie = tiedKeys(evidence);
  const value = tie
    ? new Intl.ListFormat(localeFor(lang), { type: 'disjunction' }).format(tie.map((candidate) => keyName(candidate, lang, true)))
    : certaintyWords(certainty, lang);
  return { value, unit: null, certainty };
}

/* ── Notes next to the two big figures ─────────────────────────────────── */

const ALSO_COUNTED: Record<Lang, (bpm: string) => string> = {
  en: (bpm) => `It can also be counted at ${bpm}.`,
  es: (bpm) => `También se puede contar a ${bpm}.`,
  he: (bpm) => `אפשר לספור אותו גם ב־${bpm}.`,
};

const KEY_WARNING: Record<Lang, string> = {
  en: 'This reading misses often. Check it on an instrument.',
  es: 'Esta lectura falla a menudo. Compruébala con un instrumento.',
  he: 'הקריאה הזאת טועה לעיתים קרובות. כדאי לבדוק אותה בכלי נגינה.',
};

const SAME_NOTES: Record<Lang, (key: string) => string> = {
  en: (key) => `${key} uses the same seven notes, so the two are easy to confuse.`,
  es: (key) => `${key} usa las mismas siete notas, así que es fácil confundirlas.`,
  he: (key) => `${key} משתמש באותם שבעה צלילים, ולכן קל להתבלבל בין השניים.`,
};

/** What to know about the tempo figure: the other speeds a listener could tap, or why there is none. */
export function tempoNote(evidence: AudioAnalysisEvidenceV1, lang: Lang): string | null {
  const { bpm, alternatives } = evidence.tempo;
  const reason = reasonWords(bpm, lang);
  if (reason) return reason;
  if (alternatives.length === 0) return null;
  const figures = figuresFor(lang);
  return ALSO_COUNTED[lang](figures.list(alternatives.map((other) => figures.number(other.bpm, 1))));
}

/** What to know about the key figure: why there is none, or how often this reading misses. */
export function keyNote(evidence: AudioAnalysisEvidenceV1, lang: Lang): string {
  return reasonWords(evidence.key.key, lang) ?? KEY_WARNING[lang];
}

/** The key that shares every note with the one that was read, the easiest mistake to make. */
export function relativeNote(evidence: AudioAnalysisEvidenceV1, lang: Lang): string | null {
  const { key, candidates } = evidence.key;
  const relative = candidates.find((candidate) => candidate.relation === 'relative');
  return key.kind === 'unavailable' || !relative ? null : SAME_NOTES[lang](keyName(relative, lang));
}

const SPEED_NAMES: Array<[number, string]> = [
  [25 / 3, '8⅓'],
  [50 / 3, '16⅔'],
  [100 / 3, '33⅓'],
];

/** Speed of a record the way its label prints it: 45, 33⅓. */
export function speedName(rpm: number): string {
  return SPEED_NAMES.find(([speed]) => Math.abs(speed - rpm) < 0.01)?.[1] ?? String(rpm);
}

/* ── Headlines of the spreads ──────────────────────────────────────────── */

const TAPE_HEADLINE: Record<Lang, { loudest: (at: string) => string; even: string; whole: string }> = {
  en: {
    loudest: (at) => `The loudest stretch starts at ${at}`,
    even: 'It holds the same level from start to end',
    whole: 'The whole sound, moment by moment',
  },
  es: {
    loudest: (at) => `El tramo más fuerte empieza en ${at}`,
    even: 'Mantiene el mismo nivel de principio a fin',
    whole: 'Todo el sonido, instante a instante',
  },
  he: {
    loudest: (at) => `הקטע החזק ביותר מתחיל ב־${at}`,
    even: 'הוא שומר על אותה עוצמה מההתחלה ועד הסוף',
    whole: 'כל הצליל, רגע אחר רגע',
  },
};

/** Where the song is loudest, or that it does not change. */
export function tapeHeadline(listening: TrackListening, lang: Lang): string {
  const words = TAPE_HEADLINE[lang];
  const { loudnessCurve, evidence } = listening;
  const { range } = evidence.loudness;
  if (!loudnessCurve || range.kind === 'unavailable') return words.whole;
  if (range.value < 2) return words.even;
  let loudest = 0;
  loudnessCurve.values.forEach((value, index) => {
    if (value > loudnessCurve.values[loudest]) loudest = index;
  });
  // A point is the centre of a three-second window.
  const from = Math.max(0, loudnessCurve.startSeconds + loudest * loudnessCurve.stepSeconds - 1.5);
  return words.loudest(figuresFor(lang).clock(from));
}

const NOTES_HEADLINE: Record<Lang, { most: (notes: string) => string; none: string }> = {
  en: { most: (notes) => `${notes} sound the most`, none: 'Few clear notes' },
  es: { most: (notes) => `${notes} son las notas que más suenan`, none: 'Pocas notas claras' },
  he: { most: (notes) => `${notes} נשמעים הכי הרבה`, none: 'מעט צלילים ברורים' },
};

/** The three notes that sound the most. */
export function notesHeadline(evidence: AudioAnalysisEvidenceV1, lang: Lang): string {
  const { chroma, key } = evidence.key;
  if (!chroma) return NOTES_HEADLINE[lang].none;
  const mode = key.kind === 'unavailable' ? 'minor' : key.value.mode;
  const top = chroma
    .map((share, pitchClass) => ({ share, pitchClass }))
    .sort((one, other) => other.share - one.share)
    .slice(0, 3)
    .map(({ pitchClass }) => noteName(pitchClass, mode, lang));
  return NOTES_HEADLINE[lang].most(figuresFor(lang).list(top));
}

const LOUDNESS_HEADLINE: Record<Lang, { quieter: (by: string) => string; louder: (by: string) => string; equal: string; none: string }> = {
  en: {
    quieter: (by) => `${by} quieter than streaming`,
    louder: (by) => `${by} louder than streaming`,
    equal: 'As loud as streaming plays it',
    none: 'Too short to weigh its loudness',
  },
  es: {
    quieter: (by) => `${by} más baja que el streaming`,
    louder: (by) => `${by} más fuerte que el streaming`,
    equal: 'Tan fuerte como la pone el streaming',
    none: 'Demasiado corta para pesar su sonoridad',
  },
  he: {
    quieter: (by) => `${by} שקט יותר מהסטרימינג`,
    louder: (by) => `${by} חזק יותר מהסטרימינג`,
    equal: 'בדיוק בעוצמה של הסטרימינג',
    none: 'קצר מדי כדי לשקול את העוצמה',
  },
};

const LOUDNESS_NOTE: Record<Lang, { quieter: string; louder: (by: string) => string; equal: string }> = {
  en: {
    quieter: 'Many services play every track at about −14 LUFS. Some would turn this one up, if its peaks leave room, and others would leave it as it is.',
    louder: (by) => `Many services play every track at about −14 LUFS. They would turn this one down by about ${by}, and its extra push would be lost.`,
    equal: 'Many services play every track at about −14 LUFS, so they would hardly touch this one.',
  },
  es: {
    quieter: 'Muchos servicios ponen todas las canciones a unos −14 LUFS. Algunos subirían esta, si sus picos dejan sitio, y otros la dejarían como está.',
    louder: (by) => `Muchos servicios ponen todas las canciones a unos −14 LUFS. A esta la bajarían unos ${by}, y su empuje extra se perdería.`,
    equal: 'Muchos servicios ponen todas las canciones a unos −14 LUFS, así que a esta casi no la tocarían.',
  },
  he: {
    quieter: 'שירותים רבים מנגנים כל שיר בערך ב־‎−14 LUFS. חלקם יגבירו אותו, אם השיאים משאירים מקום, ואחרים ישאירו אותו כפי שהוא.',
    louder: (by) => `שירותים רבים מנגנים כל שיר בערך ב־‎−14 LUFS. הם ינמיכו אותו בערך ב־${by}, והדחיפה הנוספת שלו תלך לאיבוד.`,
    equal: 'שירותים רבים מנגנים כל שיר בערך ב־‎−14 LUFS, ולכן כמעט לא ייגעו בו.',
  },
};

/** Headline and explanation of the loudness spread. */
export function loudnessWords(evidence: AudioAnalysisEvidenceV1, lang: Lang): { headline: string; note: string | null } {
  const { integrated } = evidence.loudness;
  if (integrated.kind === 'unavailable') return { headline: LOUDNESS_HEADLINE[lang].none, note: reasonWords(integrated, lang) };
  const away = integrated.value - STREAMING_LUFS;
  const by = figuresFor(lang).amount(Math.abs(away), 1, 'dB');
  if (Math.abs(away) < 1) return { headline: LOUDNESS_HEADLINE[lang].equal, note: LOUDNESS_NOTE[lang].equal };
  return away < 0
    ? { headline: LOUDNESS_HEADLINE[lang].quieter(by), note: LOUDNESS_NOTE[lang].quieter }
    : { headline: LOUDNESS_HEADLINE[lang].louder(by), note: LOUDNESS_NOTE[lang].louder(by) };
}

const RANGE: Record<Lang, [string, string, string, string]> = {
  en: ['very even', 'moderate contrast', 'wide contrast', 'very wide contrast'],
  es: ['muy pareja', 'contraste moderado', 'contraste amplio', 'contraste muy amplio'],
  he: ['אחיד מאוד', 'ניגוד מתון', 'ניגוד רחב', 'ניגוד רחב מאוד'],
};

/** Contrast between the quiet and the loud parts, in words. */
export function rangeWords(rangeLu: number, lang: Lang): string {
  return RANGE[lang][[4, 8, 14].filter((limit) => rangeLu >= limit).length];
}

const PEAK: Record<Lang, [string, string, string]> = {
  en: ['leaves room under the ceiling', 'close to the ceiling: a compressed copy may clip', 'over the ceiling: some players will distort'],
  es: ['deja margen bajo el techo', 'muy cerca del techo: una copia comprimida puede saturar', 'por encima del techo: algunos reproductores distorsionarán'],
  he: ['משאיר מרווח מתחת לתקרה', 'קרוב מאוד לתקרה: עותק דחוס עלול להיחתך', 'מעל התקרה: חלק מהנגנים יעוותו'],
};

/** What the true peak means for a listener. */
export function peakWords(truePeakDb: number, lang: Lang): string {
  return PEAK[lang][truePeakDb > 0 ? 2 : truePeakDb > -1 ? 1 : 0];
}

const STEREO: Record<Lang, { one: string; silent: string; short: string; safe: string; wide: (by: string) => string; risk: string; safeNote: string; wideNote: string; riskNote: string }> = {
  en: {
    one: 'One channel: no stereo to measure',
    silent: 'One side is silent',
    short: 'No stereo reading here',
    safe: 'In mono it keeps its weight',
    wide: (by) => `Wide: in mono it drops ${by}`,
    risk: 'In mono, part of it disappears',
    safeNote: 'Phones, speakers and clubs that add both sides together will play it whole.',
    wideNote: 'Some of the sound lives only in the difference between the sides. Listen to it once in mono before you release it.',
    riskNote: 'Left and right cancel each other for long stretches. On a phone or a club system, some instruments may vanish.',
  },
  es: {
    one: 'Un solo canal: no hay estéreo que medir',
    silent: 'Un lado está en silencio',
    short: 'Aquí no hay lectura de estéreo',
    safe: 'En mono conserva su cuerpo',
    wide: (by) => `Amplia: en mono baja ${by}`,
    risk: 'En mono, una parte desaparece',
    safeNote: 'Los teléfonos, altavoces y clubes que suman los dos lados la reproducirán entera.',
    wideNote: 'Parte del sonido vive solo en la diferencia entre los lados. Escúchala una vez en mono antes de publicarla.',
    riskNote: 'Izquierda y derecha se anulan durante tramos largos. En un teléfono o en un club, algunos instrumentos pueden desaparecer.',
  },
  he: {
    one: 'ערוץ אחד: אין סטריאו למדוד',
    silent: 'צד אחד שקט',
    short: 'אין כאן קריאת סטריאו',
    safe: 'במונו הוא שומר על הגוף שלו',
    wide: (by) => `רחב: במונו הוא יורד ${by}`,
    risk: 'במונו, חלק ממנו נעלם',
    safeNote: 'טלפונים, רמקולים ומועדונים שמחברים את שני הצדדים ינגנו אותו במלואו.',
    wideNote: 'חלק מהצליל קיים רק בהבדל בין הצדדים. כדאי להאזין לו פעם אחת במונו לפני שמפרסמים.',
    riskNote: 'שמאל וימין מבטלים זה את זה לאורך קטעים ארוכים. בטלפון או במועדון, כלים מסוימים עלולים להיעלם.',
  },
};

/** Headline and explanation of the stereo spread. */
export function stereoWords(evidence: AudioAnalysisEvidenceV1, lang: Lang): { headline: string; note: string | null } {
  const words = STEREO[lang];
  const { monoCompatibility: rating, monoFoldDown } = evidence.stereo;
  if (rating.kind === 'unavailable') {
    const headline = rating.reason === 'mono-source' ? words.one : rating.reason === 'silent-channel' ? words.silent : words.short;
    return { headline, note: reasonWords(rating, lang) };
  }
  if (rating.value === 'compatible') return { headline: words.safe, note: words.safeNote };
  if (rating.value === 'cancellation-risk') return { headline: words.risk, note: words.riskNote };
  const loss = monoFoldDown.kind === 'unavailable' ? 0 : Math.max(0, -monoFoldDown.value);
  return { headline: words.wide(figuresFor(lang).amount(loss, 1, 'dB')), note: words.wideNote };
}

const REGIONS: Record<Lang, Record<SpectralRegionId, { name: string; inside: string }>> = {
  en: {
    sub: { name: 'Sub-bass', inside: 'the sub-bass' },
    bass: { name: 'Bass', inside: 'the bass' },
    'low-mid': { name: 'Low mids', inside: 'the low mids' },
    mid: { name: 'Mids', inside: 'the mids' },
    presence: { name: 'Presence', inside: 'the presence range' },
    air: { name: 'Air', inside: 'the air band' },
  },
  es: {
    sub: { name: 'Subgrave', inside: 'el subgrave' },
    bass: { name: 'Graves', inside: 'los graves' },
    'low-mid': { name: 'Medios graves', inside: 'los medios graves' },
    mid: { name: 'Medios', inside: 'los medios' },
    presence: { name: 'Presencia', inside: 'la presencia' },
    air: { name: 'Aire', inside: 'el aire' },
  },
  he: {
    sub: { name: 'תת־בס', inside: 'בתת־בס' },
    bass: { name: 'בס', inside: 'בבס' },
    'low-mid': { name: 'אמצע נמוך', inside: 'באמצע הנמוך' },
    mid: { name: 'אמצע', inside: 'באמצע' },
    presence: { name: 'נוכחות', inside: 'בתחום הנוכחות' },
    air: { name: 'אוויר', inside: 'באוויר' },
  },
};

export function regionName(region: SpectralRegionId, lang: Lang): string {
  return REGIONS[lang][region].name;
}

/** Limits of a region, as 60–250 Hz. */
export function regionLimits(region: { fromHz: number; toHz: number }, lang: Lang): string {
  const { amount, number } = figuresFor(lang);
  const text = `${number(region.fromHz)}–${amount(region.toHz, 0, 'Hz')}`.replace(/[\u2066\u2069]/g, '');
  return lang === 'he' ? `\u2066${text}\u2069` : text;
}

const BALANCE_HEADLINE: Record<Lang, (region: string, share: string) => string> = {
  en: (region, share) => `The most energy is in ${region}: ${share}`,
  es: (region, share) => `Donde más energía hay es en ${region}: ${share}`,
  he: (region, share) => `הכי הרבה אנרגיה יש ${region}: ${share}`,
};

export function balanceHeadline(balance: SpectralRegionShare[], lang: Lang): string {
  const most = balance.reduce((best, region) => (region.share > best.share ? region : best));
  return BALANCE_HEADLINE[lang](REGIONS[lang][most.id].inside, figuresFor(lang).percent(most.share));
}

/* ── Every value, for the table ────────────────────────────────────────── */

const ROWS: Record<Lang, Record<string, string>> = {
  en: {
    tempo: 'Tempo',
    tempoOther: 'Also countable at',
    firstBeat: 'First beat',
    key: 'Key',
    keyOther: 'Next candidates',
    tuning: 'Tuning of the A',
    integrated: 'Loudness',
    range: 'Loudness range',
    shortTermMax: 'Loudest 3 seconds',
    momentaryMax: 'Loudest 0.4 seconds',
    truePeak: 'True peak',
    samplePeak: 'Sample peak',
    plr: 'Peak above the loudness',
    width: 'Stereo width',
    correlation: 'Correlation between sides',
    mono: 'Change in mono',
    sides: 'Left minus right',
    centroid: 'Centre of the spectrum',
    rolloff: '85% of the energy is below',
  },
  es: {
    tempo: 'Tempo',
    tempoOther: 'También se cuenta a',
    firstBeat: 'Primer pulso',
    key: 'Tonalidad',
    keyOther: 'Siguientes candidatas',
    tuning: 'Afinación del La',
    integrated: 'Sonoridad',
    range: 'Rango de sonoridad',
    shortTermMax: 'Los 3 segundos más fuertes',
    momentaryMax: 'Los 0,4 segundos más fuertes',
    truePeak: 'Pico real',
    samplePeak: 'Pico de muestra',
    plr: 'Pico por encima de la sonoridad',
    width: 'Anchura estéreo',
    correlation: 'Correlación entre los lados',
    mono: 'Cambio en mono',
    sides: 'Izquierda menos derecha',
    centroid: 'Centro del espectro',
    rolloff: 'El 85 % de la energía está por debajo de',
  },
  he: {
    tempo: 'קצב',
    tempoOther: 'אפשר לספור גם ב־',
    firstBeat: 'הפעימה הראשונה',
    key: 'סולם',
    keyOther: 'המועמדים הבאים',
    tuning: 'כוונון הצליל לה',
    integrated: 'עוצמה',
    range: 'טווח העוצמה',
    shortTermMax: '3 השניות החזקות ביותר',
    momentaryMax: '0.4 השניות החזקות ביותר',
    truePeak: 'שיא אמיתי',
    samplePeak: 'שיא דגימה',
    plr: 'השיא מעל העוצמה',
    width: 'רוחב הסטריאו',
    correlation: 'מתאם בין הצדדים',
    mono: 'שינוי במונו',
    sides: 'שמאל פחות ימין',
    centroid: 'מרכז הספקטרום',
    rolloff: '85% מהאנרגיה נמצאת מתחת ל־',
  },
};

export interface ReadingRow {
  id: string;
  label: string;
  /** `null` when the sound cannot support it. */
  value: string | null;
  certainty: Certainty;
  /** Why there is no value. */
  reason: string | null;
}

/** Every reading of a track as rows of a table. */
export function readingRows(listening: TrackListening, lang: Lang): ReadingRow[] {
  const figures = figuresFor(lang);
  const names = ROWS[lang];
  const { evidence, balance } = listening;
  const { tempo, key, loudness, stereo, timbre } = evidence;
  const row = <T,>(id: string, value: EvidenceValue<T>, write: (value: T) => string): ReadingRow => ({
    id,
    label: names[id],
    value: value.kind === 'unavailable' ? null : write(value.value),
    certainty: certaintyOf(value),
    reason: reasonWords(value, lang),
  });
  const amount = (digits: number, unit: string, signed = false) => (value: number) => figures.amount(value, digits, unit, signed);

  const rows = [row('tempo', tempo.bpm, (bpm) => `${figures.number(bpm, 1)} BPM`)];
  if (tempo.alternatives.length > 0) {
    rows.push({
      id: 'tempoOther',
      label: names.tempoOther,
      value: figures.list(tempo.alternatives.map((other) => figures.number(other.bpm, 1))),
      certainty: 'guess',
      reason: null,
    });
  }
  rows.push(row('firstBeat', tempo.beatGrid, (grid) => figures.amount(grid.firstBeatSeconds, 2, 's')));
  rows.push(row('key', key.key, (value) => keyName(value, lang)));
  const others = key.candidates.slice(key.key.kind === 'unavailable' ? 0 : 1);
  if (others.length > 0) {
    rows.push({
      id: 'keyOther',
      label: names.keyOther,
      value: figures.list(others.map((candidate) => keyName(candidate, lang))),
      certainty: 'guess',
      reason: null,
    });
  }
  rows.push(
    row('tuning', key.tuning, (cents) => figures.amount(440 * 2 ** (cents / 1200), 1, 'Hz')),
    row('integrated', loudness.integrated, amount(1, 'LUFS')),
    row('range', loudness.range, amount(1, 'LU')),
    row('shortTermMax', loudness.shortTermMax, amount(1, 'LUFS')),
    row('momentaryMax', loudness.momentaryMax, amount(1, 'LUFS')),
    row('truePeak', loudness.truePeak, amount(1, 'dBTP')),
    row('samplePeak', loudness.samplePeak, amount(1, 'dBFS')),
    row('plr', loudness.peakToLoudnessRatio, amount(1, 'dB')),
    row('width', stereo.width, figures.percent),
    row('correlation', stereo.correlation, amount(2, '', true)),
    row('mono', stereo.monoFoldDown, amount(1, 'dB', true)),
    row('sides', stereo.balance, amount(1, 'dB', true)),
    row('centroid', timbre.centroid, amount(0, 'Hz')),
    row('rolloff', timbre.rolloff, amount(0, 'Hz')),
  );
  for (const region of balance ?? []) {
    rows.push({
      id: region.id,
      label: `${regionName(region.id, lang)}, ${regionLimits(region, lang)}`,
      value: figures.percent(region.share),
      certainty: 'measured',
      reason: null,
    });
  }
  return rows;
}

/* ── Against a reference ───────────────────────────────────────────────── */

const COMPARISON: Record<Lang, { equal: string; louder: (by: string) => string; quieter: (by: string) => string; up: (by: string) => string; down: (by: string) => string; none: string }> = {
  en: {
    equal: 'Both are equally loud',
    louder: (by) => `This track is ${by} louder`,
    quieter: (by) => `The reference is ${by} louder`,
    up: (by) => `To compare them fairly by ear, turn this track up by ${by}.`,
    down: (by) => `To compare them fairly by ear, turn this track down by ${by}.`,
    none: 'Side by side',
  },
  es: {
    equal: 'Las dos suenan igual de fuerte',
    louder: (by) => `Esta canción suena ${by} más fuerte`,
    quieter: (by) => `La referencia suena ${by} más fuerte`,
    up: (by) => `Para compararlas de oído en igualdad, sube esta canción ${by}.`,
    down: (by) => `Para compararlas de oído en igualdad, baja esta canción ${by}.`,
    none: 'Una al lado de la otra',
  },
  he: {
    equal: 'שניהם באותה עוצמה',
    louder: (by) => `השיר הזה חזק יותר ב־${by}`,
    quieter: (by) => `הרפרנס חזק יותר ב־${by}`,
    up: (by) => `כדי להשוות ביניהם באוזן בהגינות, צריך להגביר את השיר הזה ב־${by}.`,
    down: (by) => `כדי להשוות ביניהם באוזן בהגינות, צריך להנמיך את השיר הזה ב־${by}.`,
    none: 'זה לצד זה',
  },
};

const TEMPO_RELATION: Record<Lang, Record<'same' | TempoRelation | 'different', string>> = {
  en: { same: 'Same tempo', half: 'Half the tempo', double: 'Double the tempo', third: 'A third of the tempo', triple: 'Three times the tempo', different: 'Different tempo' },
  es: { same: 'El mismo tempo', half: 'La mitad del tempo', double: 'El doble del tempo', third: 'Un tercio del tempo', triple: 'El triple del tempo', different: 'Tempo distinto' },
  he: { same: 'אותו קצב', half: 'חצי מהקצב', double: 'כפול מהקצב', third: 'שליש מהקצב', triple: 'פי שלושה מהקצב', different: 'קצב שונה' },
};

const KEY_RELATION: Record<Lang, Record<KeyRelation, string>> = {
  en: { best: 'Same key', relative: 'Relative keys: the same notes', parallel: 'Same tonic, other mode', dominant: 'A fifth above', subdominant: 'A fifth below', other: 'Distant keys' },
  es: { best: 'La misma tonalidad', relative: 'Relativas: las mismas notas', parallel: 'La misma tónica, otro modo', dominant: 'Una quinta por encima', subdominant: 'Una quinta por debajo', other: 'Tonalidades lejanas' },
  he: { best: 'אותו סולם', relative: 'סולמות מקבילים: אותם צלילים', parallel: 'אותה טוניקה, מודוס אחר', dominant: 'קווינטה למעלה', subdominant: 'קווינטה למטה', other: 'סולמות רחוקים' },
};

export function comparisonWords(comparison: ReferenceComparison, lang: Lang): { headline: string; note: string | null } {
  const words = COMPARISON[lang];
  const { difference } = comparison.integratedLoudness;
  if (difference === null) return { headline: words.none, note: null };
  const by = figuresFor(lang).amount(Math.abs(difference), 1, 'dB');
  if (Math.abs(difference) < 0.5) return { headline: words.equal, note: null };
  return difference > 0 ? { headline: words.louder(by), note: words.down(by) } : { headline: words.quieter(by), note: words.up(by) };
}

export interface ComparisonRow {
  id: string;
  label: string;
  mine: string | null;
  theirs: string | null;
  difference: string | null;
}

/** The differences a producer checks before a release, one row each. */
export function comparisonRows(
  comparison: ReferenceComparison,
  mine: AudioAnalysisEvidenceV1,
  theirs: AudioAnalysisEvidenceV1,
  lang: Lang,
): ComparisonRow[] {
  const figures = figuresFor(lang);
  const names = ROWS[lang];
  const bpm = ({ tempo }: AudioAnalysisEvidenceV1) => (tempo.bpm.kind === 'unavailable' ? null : `${figures.number(tempo.bpm.value, 1)} BPM`);
  const key = ({ key: reading }: AudioAnalysisEvidenceV1) => (reading.key.kind === 'unavailable' ? null : keyName(reading.key.value, lang));
  const row = (id: string, value: ComparedValue, write: (value: number, signed: boolean) => string): ComparisonRow => ({
    id,
    label: names[id],
    mine: value.mix === null ? null : write(value.mix, false),
    theirs: value.reference === null ? null : write(value.reference, false),
    difference: value.difference === null ? null : write(value.difference, true),
  });
  const amount = (digits: number, unit: string) => (value: number, signed: boolean) => figures.amount(value, digits, unit, signed);
  const points = (value: number, signed: boolean) => (signed ? figures.amount(100 * value, 0, '%', true) : figures.percent(value));
  return [
    {
      id: 'tempo',
      label: names.tempo,
      mine: bpm(mine),
      theirs: bpm(theirs),
      difference: comparison.tempo.relation === null ? null : TEMPO_RELATION[lang][comparison.tempo.relation],
    },
    {
      id: 'key',
      label: names.key,
      mine: key(mine),
      theirs: key(theirs),
      difference: comparison.keyRelation === null ? null : KEY_RELATION[lang][comparison.keyRelation],
    },
    row('integrated', comparison.integratedLoudness, amount(1, 'LUFS')),
    row('range', comparison.loudnessRange, amount(1, 'LU')),
    row('truePeak', comparison.truePeak, amount(1, 'dBTP')),
    row('width', comparison.stereoWidth, points),
    row('correlation', comparison.stereoCorrelation, amount(2, '')),
    row('centroid', comparison.spectralCentroid, amount(0, 'Hz')),
  ];
}
