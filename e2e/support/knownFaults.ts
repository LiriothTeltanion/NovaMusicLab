export interface KnownFault {
  /** The check that reports it, for example `another language`. */
  check: string;
  /** Limits the entry to some screens. Leave it out when the fault is everywhere. */
  where?: RegExp;
  detail: RegExp;
  /** How many of these one page may have. One more than that is a new fault. */
  atMost?: number;
  /** What a visitor sees, and where the cause is. */
  seen: string;
}

/**
 * Faults that were already in the museum when these tests were written. Each
 * one was seen in a real browser. Delete an entry as soon as its fault is
 * fixed: from then on the tests protect the fix.
 */
export const KNOWN_FAULTS: readonly KnownFault[] = [
  // A visitor with their own archive
  {
    check: 'tells Kevin\'s story', detail: /2015.2026/,
    seen: 'Chart titles say 2015-2026 above an archive of six days. Dashboard, StatsDeepDive and the years view write the years by hand.',
  },
  {
    check: 'tells Kevin\'s story', detail: /^achievements: .*\b11 years\b/i,
    seen: 'Everyone gets the Decade Master medal for 11 years of music. Achievements.tsx gives it without looking at the archive.',
  },
  {
    check: 'tells Kevin\'s story', where: /^hero$/, detail: /^after a genre correction/,
    seen: 'After correcting one genre, the cover calls Kevin\'s public archive "Personal archive, private, saved locally".',
  },
  {
    check: 'room breaks', where: /^awkward names$/, detail: /^(?:hero|achievements|artist|compare|emotions|inner|insights|top|wrapped): /,
    seen: 'A band called "constructor" or "toString" breaks the room: names are looked up in plain objects, which already have those words.',
  },
  {
    check: 'wrong date', detail: /in America\/Los_Angeles/,
    seen: 'West of Greenwich the archive panel shows the day before. ArchiveCapsule.tsx reads a day as midnight UTC and writes it in local time.',
  },
  {
    check: 'wrong figure', where: /^achievements$/, detail: /^Night Owl has no %/,
    seen: 'The medal says 11 and not 11%. Achievements.tsx counts up to the number and drops its sign.',
  },
  {
    check: 'wrong figure', where: /^achievements$/, detail: /^Global Citizen does not say/,
    seen: 'The medal counts the 4 countries Kevin listened from and calls them the countries of his artists, which are 30.',
  },

  // Text in another language
  {
    check: 'another language', where: /^(?:achievements|artist|compare|emotions|hero|insights|timecapsule|top|wrapped) (?:es|he)$/,
    detail: /<(?:United Kingdom|United States|Finland|Sweden|Brazil|Germany|France|Norway|Denmark|Netherlands|Switzerland|Ireland|Iceland|Italy|Spain|Poland|Japan)>$/,
    seen: 'Country names stay in English in the artist lists, flags and portraits. Only the map and the globe translate them.',
  },
  {
    check: 'another language', where: /^(?:top|artist) (?:es|he)$/, detail: /<(?:vocals|drums|keyboard)>$/,
    seen: 'What each band member plays stays in English.',
  },
  {
    check: 'another language', where: /^(?:museums|aiassistant) /, detail: /<Datos>$/,
    seen: 'The archive carries a Spanish title inside its data, and both rooms show it as it is.',
  },
  {
    check: 'another language', where: /^statsdeep (?:en|he)$/, detail: /^(?:Noche|Tarde|Mañana|Madrugada) \d/,
    seen: 'The yearly table shows the time of day in Spanish. YearlyErasTable.tsx does not use localizeDaypart.',
  },
  {
    check: 'another language', where: /^emotions /,
    detail: /^(?:futurismo|melancolia|rebeldia|romanticismo|Era de Oliver Tree|Catharsis \/ force|Cathartic melancholy|Dopamine \/ brightness) </,
    seen: 'Moods and one era keep the language of the data in every language.',
  },
  {
    check: 'another language', where: /^(?:dashboard|statsdeep) (?:es|he)$/, detail: /^year </,
    seen: 'The data table under each chart uses the field name as its heading. chartKit.tsx needs a label for it.',
  },

  {
    check: 'another language', where: /^compare es$/, detail: /^Overlap de artistas/,
    seen: 'One heading mixes the two languages: "Overlap de artistas y tracks".',
  },
  {
    check: 'another language', where: /^platforms he$/, detail: /^plays </,
    seen: 'The unit stays in English next to the Hebrew figures.',
  },

  // Pages that slide sideways on a phone
  {
    check: 'wider than the window', where: /^inner /, detail: /^(?:8[0-9]|90)px$/,
    seen: 'The twelve year keys of Neopolis make one row that is wider than the phone, so the whole page slides.',
  },
  {
    check: 'wider than a 360 pixel phone', where: /^inner /, detail: /^1[12]\dpx$/,
    seen: 'The same row of year keys, on a narrower phone.',
  },
  {
    check: 'wider than the window', where: /^compare (?:en|es)$/, detail: /^[1-6]px$/,
    seen: 'The three columns of each stage need more room than the phone has (SpotifyVsLastfm.tsx, line 614).',
  },
  {
    check: 'wider than a 360 pixel phone', where: /^compare (?:en|es)$/, detail: /^(?:[12]?\d|3[0-7])px$/,
    seen: 'The same three columns, on a narrower phone.',
  },

  // Text a visitor cannot finish reading
  {
    check: 'text cut off', where: /^hero /, detail: /Kevin Cusnir \/ Lirioth Teltanion/, atMost: 1,
    seen: 'The line that says whose archive this is ends in dots on a computer.',
  },
  {
    check: 'text cut off', where: /^top /, detail: /./, atMost: 65,
    seen: 'Country, genre, members and instruments end in dots, and nothing shows the rest.',
  },
  {
    check: 'text cut off', where: /^obsessions /, detail: /:/, atMost: 7,
    seen: 'The title of the song of each obsession ends in dots.',
  },
  {
    check: 'text cut off', where: /^timecapsule /, detail: /./, atMost: 4,
    seen: 'On a phone the small cards cut their own labels and the time of day.',
  },
  {
    check: 'text cut off', where: /^artist /, detail: /./, atMost: 3,
    seen: 'The three main artists, and names as long as "Bring Me the Horizon", end in dots.',
  },
  {
    check: 'text cut off', where: /^eras es$/, detail: /^(?:Pulso del archivo|Intensidad anual)$/, atMost: 2,
    seen: 'Two Spanish labels are longer than their box.',
  },
  {
    check: 'text cut off', where: /^dashboard /, detail: /^Metalcore \/ Alternative/, atMost: 1,
    seen: 'The genre of the first artist ends in dots.',
  },
  {
    check: 'text cut off', where: /^statsdeep /, detail: /^Synthwave \/ Darksynth/, atMost: 1,
    seen: 'One genre ends in dots.',
  },
  {
    check: 'text cut off', where: /^museums /, detail: /^Nova Music Lab - Datos Importados/, atMost: 1,
    seen: 'The title of the archive ends in dots.',
  },

  // Rules for people who use a keyboard, a voice or a screen reader
  {
    check: 'accessibility', detail: /^label-content-name-mismatch:/,
    where: /^(?:artist|cultural|dashboard|eras|museums|obsessions|pulse|timecapsule|top) /,
    seen: 'The name read aloud is not the text on the button, so asking for it by voice does nothing.',
  },
  {
    check: 'accessibility', detail: /^scrollable-region-focusable:/, where: /^(?:compare|dashboard|obsessions) /,
    seen: 'A box that scrolls cannot be reached with the keyboard, so part of it stays out of sight.',
  },
  {
    check: 'accessibility', detail: /^color-contrast:/, where: /^(?:quality|top) he$/,
    seen: 'In the light theme some letters are too pale: the genre list in quality, and the chips and ranks in top.',
  },
  {
    check: 'focus cannot be seen', where: /^statsdeep$/, detail: /Show monthly breakdown/,
    seen: 'The rows of the yearly table open with the keyboard and never show which one is chosen.',
  },

  // Motion
  {
    check: 'keeps moving after switching to static', where: /^eras$/, detail: /in era-poster /, atMost: 3,
    seen: 'The poster goes on turning. EraExplorer.tsx repeats it for ever and never hears that the mode changed.',
  },
];
