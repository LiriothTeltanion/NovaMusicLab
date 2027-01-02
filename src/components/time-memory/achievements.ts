import type { MusicDnaData } from '../../types';
import { getNightRatio, getPeakYear, getRecords } from '../../utils/analytics';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { localizeCountryName } from '../../utils/localizedDatasetText';
import {
  nextStep,
  tierFor,
  yearsObserved,
  type AchievementId,
  type ProfileChannel,
  type Tier,
} from './achievementRules';
import { artistFacts, artistSleeve, nameKey } from './roomFacts';
import { formatCount, isolate } from './roomText';

export interface Earner {
  artist: string;
  title: string;
  kind: 'album' | 'track';
}

export interface Achievement {
  id: AchievementId;
  tier: Tier;
  /** What the disc says, already formatted. A year is never grouped. */
  value: string;
  label: string;
  unit: string;
  description: string;
  /** Who the disc belongs to and why, or a fact of its own. */
  reason: string | null;
  earner: Earner | null;
  next: { tier: Tier; at: string } | null;
}

interface Draft {
  id: AchievementId;
  /** `null` or zero means that the archive cannot back this disc. */
  amount: number | null;
  value?: string;
  label: string;
  unit: string;
  description: string;
  reason?: string | null;
  earner?: Earner | null;
}

function countryDebut(data: MusicDnaData): { artist: string; country: string } | null {
  const origins = [...(data.artist_origin_countries ?? [])].sort((a, b) => a.plays - b.plays);
  for (const { country } of origins) {
    const artist = data.top_artists.find(entry => entry.country === country);
    if (artist) return { artist: artist.name, country };
  }
  return null;
}

/** Artist with the most songs in the published ranking. */
function busiestSongwriter(data: MusicDnaData): { artist: string; songs: number } | null {
  const songs = new Map<string, { artist: string; songs: number }>();
  for (const track of data.top_tracks) {
    const entry = songs.get(nameKey(track.artist)) ?? { artist: track.artist, songs: 0 };
    entry.songs += 1;
    songs.set(nameKey(track.artist), entry);
  }
  const best = [...songs.values()].sort((a, b) => b.songs - a.songs)[0];
  return best && best.songs > 1 ? best : null;
}

/** Every disc on the wall, computed from the active archive and nothing else. */
export function buildAchievements(data: MusicDnaData, lang: Lang): Achievement[] {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (value: number) => formatCount(value, lang);
  const day = (key: string) => new Date(`${key.slice(0, 10)}T00:00:00Z`)
    .toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  const metrics = data.core_metrics;
  const records = getRecords(data);
  const peakYear = getPeakYear(data);
  const night = getNightRatio(data);
  const topArtist = data.top_artists[0];
  const topSong = data.top_tracks[0];
  const topAlbum = data.top_albums[0];
  const lastRanked = data.top_artists.at(-1);
  const songwriter = busiestSongwriter(data);
  const origins = data.artist_origin_countries;
  const debut = countryDebut(data);
  const eras = [...data.yearly_eras].sort((a, b) => a.year - b.year);
  const firstEra = eras[0];
  const lastEra = eras.at(-1);
  const years = yearsObserved(data);

  const byArtist = (artist: string, year?: number): Earner => {
    const facts = artistFacts(data, artist);
    const sleeve = artistSleeve(facts, year);
    return { artist: facts.name, title: sleeve.title, kind: sleeve.kind };
  };
  const ledYear = (year: number) => eras.find(era => era.year === year)?.top_artist ?? null;

  const streakYear = records.longest_streak_start ? Number(records.longest_streak_start.slice(0, 4)) : null;
  const streakArtist = streakYear ? ledYear(streakYear) : null;
  const marathon = data.sessions.find(session => session.start === records.longest_session_start)
    ?? [...data.sessions].sort((a, b) => b.duration_min - a.duration_min)[0];
  const repeatLeader = eras
    .map(era => artistFacts(data, era.top_artist))
    .sort((a, b) => b.yearsLed.length - a.yearsLed.length)[0];
  const lateHours = data.heatmap.slice(0, 6).map(row => row.reduce((sum, plays) => sum + plays, 0));
  const lateHour = lateHours.indexOf(Math.max(...lateHours));

  const drafts: Draft[] = [
    {
      id: 'scrobble_master',
      amount: metrics.total_plays,
      label: t('Scrobble Master', 'Maestro del Scrobble', 'מאסטר ה־Scrobble'),
      unit: t('total plays', 'reproducciones totales', 'השמעות בסך הכול'),
      description: t(
        `The archive holds ${n(metrics.total_plays)} plays, enough to see eras and habits in it.`,
        `El archivo guarda ${n(metrics.total_plays)} reproducciones, suficientes para ver en él eras y costumbres.`,
        `בארכיון יש ${n(metrics.total_plays)} השמעות, מספיק כדי לראות בו תקופות והרגלים.`,
      ),
      reason: topSong && t(
        `The most played song is ${isolate(topSong.title)} by ${isolate(topSong.artist)}, ${n(topSong.plays)} times.`,
        `La canción más escuchada es ${isolate(topSong.title)} de ${isolate(topSong.artist)}, ${n(topSong.plays)} veces.`,
        `השיר המושמע ביותר הוא ${isolate(topSong.title)} מאת ${isolate(topSong.artist)}, ${n(topSong.plays)} פעמים.`,
      ),
      earner: topSong && { artist: topSong.artist, title: topSong.title, kind: 'track' },
    },
    {
      id: 'peak_year',
      amount: peakYear?.plays ?? null,
      // Years must render as "2021", never as "2,021".
      value: String(peakYear?.year ?? ''),
      label: t('Legendary Year', 'Año de Leyenda', 'שנת האגדה'),
      unit: t(
        `your peak year, ${n(peakYear?.plays ?? 0)} plays`,
        `tu año cumbre, ${n(peakYear?.plays ?? 0)} reproducciones`,
        `שנת השיא שלך, ${n(peakYear?.plays ?? 0)} השמעות`,
      ),
      description: t(
        `${peakYear?.year} holds ${n(peakYear?.plays ?? 0)} plays, more than any other year of this archive.`,
        `${peakYear?.year} guarda ${n(peakYear?.plays ?? 0)} reproducciones, más que ningún otro año de este archivo.`,
        `ב־${peakYear?.year} יש ${n(peakYear?.plays ?? 0)} השמעות, יותר מבכל שנה אחרת בארכיון הזה.`,
      ),
      reason: peakYear && t(
        `${isolate(peakYear.top_artist)} led that year.`,
        `${isolate(peakYear.top_artist)} lideró ese año.`,
        `${isolate(peakYear.top_artist)} בראש אותה שנה.`,
      ),
      earner: peakYear && byArtist(peakYear.top_artist, peakYear.year),
    },
    {
      id: 'decade_master',
      // The name promises ten years, so a shorter archive does not get it.
      amount: years >= 10 ? years : null,
      value: String(years),
      label: t('Decade Master', 'Maestro de la Década', 'מאסטר העשור'),
      unit: t(
        'full years of documented music',
        'años completos de música documentada',
        'שנים מלאות של מוזיקה מתועדת',
      ),
      description: data.snapshot_freshness?.observedFrom && data.snapshot_freshness.observedThrough
        ? t(
          `The archive runs from ${day(data.snapshot_freshness.observedFrom)} to ${day(data.snapshot_freshness.observedThrough)}.`,
          `El archivo va del ${day(data.snapshot_freshness.observedFrom)} al ${day(data.snapshot_freshness.observedThrough)}.`,
          `הארכיון נמשך מ־${day(data.snapshot_freshness.observedFrom)} ועד ${day(data.snapshot_freshness.observedThrough)}.`,
        )
        : t(
          `The archive runs from ${firstEra?.year} to ${lastEra?.year}.`,
          `El archivo va de ${firstEra?.year} a ${lastEra?.year}.`,
          `הארכיון נמשך מ־${firstEra?.year} ועד ${lastEra?.year}.`,
        ),
      reason: firstEra && t(
        `${isolate(firstEra.top_artist)} led ${firstEra.year}, the first year.`,
        `${isolate(firstEra.top_artist)} lideró ${firstEra.year}, el primer año.`,
        `${isolate(firstEra.top_artist)} בראש ${firstEra.year}, השנה הראשונה.`,
      ),
      earner: firstEra && byArtist(firstEra.top_artist, firstEra.year),
    },
    {
      id: 'time_lord',
      amount: metrics.listening_hours,
      label: t('Time Lord', 'Señor del Tiempo', 'אדון הזמן'),
      unit: t('hours of music listened', 'horas de música escuchada', 'שעות של מוזיקה'),
      description: t(
        `${n(metrics.listening_hours)} hours equals ${n(metrics.listening_days)} full days of music in a row.`,
        `${n(metrics.listening_hours)} horas equivalen a ${n(metrics.listening_days)} días completos de música seguida.`,
        `${n(metrics.listening_hours)} שעות שוות ל־${n(metrics.listening_days)} ימים מלאים של מוזיקה ברצף.`,
      ),
      reason: topAlbum && t(
        `The record with the most plays is ${isolate(topAlbum.title)} by ${isolate(topAlbum.artist)}, with ${n(topAlbum.plays)}.`,
        `El disco con más reproducciones es ${isolate(topAlbum.title)} de ${isolate(topAlbum.artist)}, con ${n(topAlbum.plays)}.`,
        `האלבום עם הכי הרבה השמעות הוא ${isolate(topAlbum.title)} מאת ${isolate(topAlbum.artist)}, עם ${n(topAlbum.plays)}.`,
      ),
      earner: topAlbum && { artist: topAlbum.artist, title: topAlbum.title, kind: 'album' },
    },
    {
      id: 'streak_king',
      amount: records.longest_streak_days,
      label: t('Streak King', 'Rey de la Racha', 'מלך הרצף'),
      unit: t('consecutive listening days', 'días consecutivos de escucha', 'ימי האזנה רצופים'),
      description: records.longest_streak_start && records.longest_streak_end
        ? t(
          `The longest streak ran from ${day(records.longest_streak_start)} to ${day(records.longest_streak_end)}.`,
          `La racha más larga fue del ${day(records.longest_streak_start)} al ${day(records.longest_streak_end)}.`,
          `הרצף הארוך ביותר נמשך מ־${day(records.longest_streak_start)} ועד ${day(records.longest_streak_end)}.`,
        )
        : t(
          `The longest streak found lasts ${n(records.longest_streak_days)} days.`,
          `La racha más larga detectada dura ${n(records.longest_streak_days)} días.`,
          `הרצף הארוך ביותר שזוהה נמשך ${n(records.longest_streak_days)} ימים.`,
        ),
      reason: streakArtist && t(
        `${isolate(streakArtist)} led ${streakYear}, the year of the streak.`,
        `${isolate(streakArtist)} lideró ${streakYear}, el año de la racha.`,
        `${isolate(streakArtist)} בראש ${streakYear}, שנת הרצף.`,
      ),
      earner: streakArtist ? byArtist(streakArtist, streakYear ?? undefined) : null,
    },
    {
      id: 'loyal_fan',
      amount: topArtist?.plays ?? null,
      label: t('Unconditional Fan', 'Fan Incondicional', 'מעריץ ללא תנאים'),
      unit: t(
        `plays of ${isolate(topArtist?.name ?? '')}`,
        `reproducciones de ${isolate(topArtist?.name ?? '')}`,
        `השמעות של ${isolate(topArtist?.name ?? '')}`,
      ),
      description: t(
        `${isolate(topArtist?.name ?? '')} leads the archive with ${n(topArtist?.plays ?? 0)} plays.`,
        `${isolate(topArtist?.name ?? '')} lidera el archivo con ${n(topArtist?.plays ?? 0)} reproducciones.`,
        `${isolate(topArtist?.name ?? '')} בראש הארכיון עם ${n(topArtist?.plays ?? 0)} השמעות.`,
      ),
      reason: topArtist && topArtist.plays > 0 ? t(
        `That is one in every ${n(metrics.total_plays / topArtist.plays)} plays.`,
        `Es una de cada ${n(metrics.total_plays / topArtist.plays)} reproducciones.`,
        `זו אחת מכל ${n(metrics.total_plays / topArtist.plays)} השמעות.`,
      ) : null,
      earner: topArtist && byArtist(topArtist.name),
    },
    {
      id: 'explorer',
      amount: metrics.unique_artists,
      label: t('Grand Explorer', 'Gran Explorador', 'החוקר הגדול'),
      unit: t('artist-name entries', 'entradas de nombres de artista', 'רשומות שמות אמנים'),
      description: t(
        `${n(metrics.unique_artists)} names as the services wrote them. Known variants of one artist stay apart until a reversible merge.`,
        `${n(metrics.unique_artists)} nombres tal como los escribieron los servicios. Las variantes conocidas de un artista siguen separadas hasta una fusión reversible.`,
        `${n(metrics.unique_artists)} שמות כפי שהשירותים כתבו אותם. גרסאות מוכרות של אותו אמן נשארות נפרדות עד למיזוג הפיך.`,
      ),
      reason: lastRanked && data.top_artists.length >= 50 ? t(
        `Number ${data.top_artists.length} on the list is ${isolate(lastRanked.name)}, still with ${n(lastRanked.plays)} plays.`,
        `El número ${data.top_artists.length} de la lista es ${isolate(lastRanked.name)}, todavía con ${n(lastRanked.plays)} reproducciones.`,
        `במקום ${data.top_artists.length} ברשימה: ${isolate(lastRanked.name)}, ועדיין עם ${n(lastRanked.plays)} השמעות.`,
      ) : null,
      earner: lastRanked && data.top_artists.length >= 50 ? byArtist(lastRanked.name) : null,
    },
    {
      id: 'diverse',
      amount: metrics.unique_tracks,
      label: t('Sound Collector', 'Coleccionista Sonoro', 'אספן הסאונד'),
      unit: t('unique tracks listened', 'canciones únicas escuchadas', 'שירים ייחודיים ששמעת'),
      description: t(
        `${n(metrics.unique_tracks)} different songs, so each one played ${n(metrics.total_plays / Math.max(1, metrics.unique_tracks))} times on average.`,
        `${n(metrics.unique_tracks)} canciones distintas, así que cada una sonó ${n(metrics.total_plays / Math.max(1, metrics.unique_tracks))} veces de media.`,
        `${n(metrics.unique_tracks)} שירים שונים, כך שכל אחד הושמע ${n(metrics.total_plays / Math.max(1, metrics.unique_tracks))} פעמים בממוצע.`,
      ),
      reason: songwriter && t(
        `${isolate(songwriter.artist)} has ${songwriter.songs} songs in the top ${data.top_tracks.length}, more than anyone.`,
        `${isolate(songwriter.artist)} tiene ${songwriter.songs} canciones entre las ${data.top_tracks.length} primeras, más que nadie.`,
        `עם ${isolate(songwriter.artist)} יש ${songwriter.songs} שירים ב־${data.top_tracks.length} הראשונים, יותר מכל אמן אחר.`,
      ),
      earner: songwriter && byArtist(songwriter.artist),
    },
    {
      id: 'marathon_runner',
      amount: records.longest_session_minutes,
      value: String(Math.round(records.longest_session_minutes)),
      label: t('Marathon Runner', 'Corredor de Maratón', 'רץ המרתון'),
      unit: t(
        `minutes in the longest session (${records.longest_session_tracks} songs)`,
        `minutos en la sesión más larga (${records.longest_session_tracks} canciones)`,
        `דקות בסשן הארוך ביותר (${records.longest_session_tracks} שירים)`,
      ),
      description: marathon ? t(
        `It began on ${day(marathon.start)} and went through ${n(marathon.unique_artists)} artists.`,
        `Empezó el ${day(marathon.start)} y pasó por ${n(marathon.unique_artists)} artistas.`,
        `הוא התחיל ב־${day(marathon.start)} ועבר דרך ${n(marathon.unique_artists)} אמנים.`,
      ) : '',
      reason: marathon && t(
        `${isolate(marathon.top_artist)} played the most in it.`,
        `${isolate(marathon.top_artist)} fue lo que más sonó en ella.`,
        `הכי הרבה השמעות בו: ${isolate(marathon.top_artist)}.`,
      ),
      earner: marathon && byArtist(marathon.top_artist, Number(marathon.start.slice(0, 4))),
    },
    {
      id: 'consistency',
      amount: metrics.active_days,
      label: t('Steady & Consistent', 'Constante y Firme', 'עקבי ואיתן'),
      unit: t('active listening days', 'días activos de escucha', 'ימי האזנה פעילים'),
      description: t(
        `On ${n(metrics.active_days)} days there was at least one play.`,
        `En ${n(metrics.active_days)} días hubo al menos una reproducción.`,
        `ב־${n(metrics.active_days)} ימים הייתה לפחות השמעה אחת.`,
      ),
      reason: repeatLeader && repeatLeader.yearsLed.length > 1 ? t(
        `${isolate(repeatLeader.name)} is the steadiest name: it led ${repeatLeader.yearsLed.length} years.`,
        `${isolate(repeatLeader.name)} es el nombre más constante: lideró ${repeatLeader.yearsLed.length} años.`,
        `${isolate(repeatLeader.name)} הוא השם העקבי ביותר: בראש ${repeatLeader.yearsLed.length === 2 ? 'שנתיים' : `${repeatLeader.yearsLed.length} שנים`}.`,
      ) : null,
      earner: repeatLeader && repeatLeader.yearsLed.length > 1
        ? byArtist(repeatLeader.name, repeatLeader.yearsLed.at(-1))
        : null,
    },
    {
      id: 'night_owl',
      amount: night,
      value: `${night}%`,
      label: t('Night Owl', 'Búho Nocturno', 'ינשוף לילה'),
      unit: t(
        'of plays between midnight and 6 AM',
        'de las reproducciones entre la medianoche y las 6',
        'מההשמעות בין חצות ל־06:00',
      ),
      description: t(
        `The share of plays that began between 00:00 and 05:59. It says when music played, not why.`,
        `La parte de las reproducciones que empezó entre las 00:00 y las 05:59. Dice cuándo sonó la música, no por qué.`,
        `חלק ההשמעות שהתחילו בין 00:00 ל־05:59. זה אומר מתי המוזיקה הושמעה, לא למה.`,
      ),
      reason: t(
        `The loudest of those hours is ${String(lateHour).padStart(2, '0')}:00, with ${n(lateHours[lateHour] ?? 0)} plays.`,
        `La hora más intensa de ese tramo son las ${String(lateHour).padStart(2, '0')}:00, con ${n(lateHours[lateHour] ?? 0)} reproducciones.`,
        `השעה העמוסה ביותר בטווח הזה היא ${String(lateHour).padStart(2, '0')}:00, עם ${n(lateHours[lateHour] ?? 0)} השמעות.`,
      ),
    },
    {
      id: 'global_citizen',
      amount: origins?.length ?? data.countries.length,
      label: t('Global Citizen', 'Ciudadano Global', 'אזרח העולם'),
      unit: origins
        ? t('countries of origin of your artists', 'países de origen de tus artistas', 'מדינות המוצא של האמנים שלך')
        : t('countries or regions in the source', 'países o regiones en la fuente', 'מדינות או אזורים במקור'),
      description: origins
        ? t(
          `Only artists with a reviewed country count, behind ${n(origins.reduce((sum, origin) => sum + origin.plays, 0))} plays.`,
          `Solo cuentan los artistas con un país revisado, que suman ${n(origins.reduce((sum, origin) => sum + origin.plays, 0))} reproducciones.`,
          `נספרים רק אמנים שמדינתם נבדקה, עם ${n(origins.reduce((sum, origin) => sum + origin.plays, 0))} השמעות.`,
        )
        : t(
          `The source lists ${data.countries.length} countries or regions.`,
          `La fuente registra ${data.countries.length} países o regiones.`,
          `במקור רשומות ${data.countries.length} מדינות או אזורים.`,
        ),
      reason: debut && t(
        `${isolate(debut.artist)} brings ${localizeCountryName(debut.country, lang)} to the list.`,
        `${isolate(debut.artist)} trae ${localizeCountryName(debut.country, lang)} a la lista.`,
        `${localizeCountryName(debut.country, lang)} ברשימה בזכות ${isolate(debut.artist)}.`,
      ),
      earner: debut && byArtist(debut.artist),
    },
  ];

  return drafts.flatMap(draft => {
    const { amount } = draft;
    if (amount === null || !Number.isFinite(amount) || amount <= 0) return [];
    const next = nextStep(draft.id, amount);
    return [{
      id: draft.id,
      tier: tierFor(draft.id, amount),
      value: draft.value ?? n(amount),
      label: draft.label,
      unit: draft.unit,
      description: draft.description,
      reason: draft.reason || null,
      earner: draft.earner ?? null,
      next: next && { tier: next.tier, at: n(next.at) },
    }];
  });
}

/** What each fader of the profile measures, with its figure. */
export function channelText(id: ProfileChannel, value: number, max: number, lang: Lang) {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (amount: number) => formatCount(amount, lang);
  switch (id) {
    case 'volume':
      return {
        value: n(value),
        meaning: t('plays per active day, on a scale to 100', 'reproducciones por día activo, en una escala hasta 100', 'השמעות ליום פעיל, בסולם עד 100'),
      };
    case 'diversity':
      return {
        value: n(value),
        meaning: t('average of the yearly diversity index', 'media del índice anual de diversidad', 'ממוצע מדד הגיוון השנתי'),
      };
    case 'consistency':
      return {
        value: `${n(value)}%`,
        meaning: t('of the observed days have music', 'de los días observados tienen música', 'מהימים שנצפו יש בהם מוזיקה'),
      };
    case 'exploration':
      return {
        value: n(value),
        meaning: t('different songs in every 100 plays', 'canciones distintas en cada 100 reproducciones', 'שירים שונים בכל 100 השמעות'),
      };
    case 'dedication':
      return {
        value: `${n(value)}%`,
        meaning: t('of the plays go to the ten most played artists', 'de las reproducciones son de los diez artistas más escuchados', 'מההשמעות הן של עשרת האמנים המושמעים ביותר'),
      };
    default:
      return {
        value: t(`${value} of ${max}`, `${value} de ${max}`, `${value} מתוך ${max}`),
        meaning: t('past years were led by an artist who is still in the top ten', 'años pasados los lideró un artista que sigue entre los diez primeros', 'שנים קודמות היו עם אמן שעדיין בעשירייה הראשונה'),
      };
  }
}
