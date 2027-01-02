import { useMemo, useRef, useState } from 'react';
import type { MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import { getArtistOriginGeography } from '../utils/analytics';
import { directionFor, localeFor, pickLanguage } from '../utils/i18n';
import { getCulturalSceneTags, localizeCountryName } from '../utils/localizedDatasetText';
import FlagArt from './FlagArt';
import InteractiveGlobe from './InteractiveGlobe';
import ArtistFactSheet from './listener/ArtistFactSheet';
import ArtistPicture from './listener/ArtistPicture';
import ArtistRecord from './listener/ArtistRecord';
import { buildArtistStory, type ArtistStory } from './listener/artistStory';
import { dialCopy } from './listener/dialCopy';
import { getCountryNote } from './listener/dialCountryNotes';
import { buildStations } from './listener/dialStations';
import { formatList, formatShare, playsOf } from './listener/listenerCopy';
import RadioDial from './listener/RadioDial';
import { useSeenOnce } from './listener/useSeenOnce';
import SectionNarrative from './SectionNarrative';
import { StudioMeter, StudioRoom } from './studio';
import './listener/dialRoom.css';

interface CulturalMapProps {
  data: MusicDnaData;
  isPersonalArchive?: boolean;
}

const SHELF_SIZE = 7;

export default function CulturalMap({ data, isPersonalArchive = false }: CulturalMapProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const openingRef = useRef<HTMLElement>(null);
  const openingSeen = useSeenOnce(openingRef);
  const { lang, t } = useApp();
  const copy = dialCopy(lang);
  // Artist-origin geography is compiled from every counted play with a
  // resolved artist home country. Legacy archives lack that optional aggregate,
  // so the helper reports a clearly labeled top-artist fallback instead of
  // pretending it covers all history.
  const originGeography = useMemo(() => getArtistOriginGeography(data), [data]);
  const countries = originGeography.countries;
  // `countries` is deliberately not reused here: it means where the listener
  // was connected from, not where the music came from.
  const listeningCountries = data.countries.filter(c => c.country && c.country !== 'Unknown' && c.plays > 0);
  const locale = localeFor(lang);
  const originNames = countries.slice(0, 3).map(country => localizeCountryName(country.country, lang));
  const originList = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(originNames);
  const visitorNarrative = useMemo(() => ({
    eyebrow: pickLanguage(lang, {
      es: 'Geografía del archivo',
      en: 'Archive geography',
      he: 'גאוגרפיית הארכיון',
    }),
    title: pickLanguage(lang, {
      es: 'Mapea la música sin inventar la identidad del oyente.',
      en: 'Map the music without inventing the listener.',
      he: 'מיפוי המוזיקה בלי להמציא את זהות המאזין.',
    }),
    body: pickLanguage(lang, {
      es: 'Esta vista usa únicamente países de origen de artistas resueltos en el archivo activo. Describe la música representada, no la nacionalidad, las raíces ni la biografía de quien escucha.',
      en: 'This view uses only resolved artist-origin countries from the active archive. It describes the represented music, not the listener’s nationality, roots or biography.',
      he: 'התצוגה משתמשת רק במדינות המוצא של אמנים שזוהו בארכיון הפעיל. היא מתארת את המוזיקה המיוצגת, לא את הלאום, השורשים או הביוגרפיה של המאזין.',
    }),
    insights: [
      {
        title: pickLanguage(lang, { es: 'Origen', en: 'Origin', he: 'מוצא' }),
        body: pickLanguage(lang, {
          es: 'Cada país se pondera por reproducciones con metadatos de origen disponibles.',
          en: 'Each country is weighted by plays with available artist-origin metadata.',
          he: 'כל מדינה משוקללת לפי השמעות שעבורן זמינים נתוני מוצא של האמן.',
        }),
      },
      {
        title: pickLanguage(lang, { es: 'Cobertura', en: 'Coverage', he: 'כיסוי' }),
        body: originGeography.isCompleteHistory
          ? pickLanguage(lang, {
              es: `${Math.round(originGeography.coveragePct)}% de las reproducciones tiene un origen de artista resuelto.`,
              en: `${Math.round(originGeography.coveragePct)}% of plays have a resolved artist origin.`,
              he: `ל־${Math.round(originGeography.coveragePct)}% מההשמעות יש מוצא אמן מזוהה.`,
            })
          : pickLanguage(lang, {
              es: 'Este archivo heredado solo permite mapear los artistas principales disponibles.',
              en: 'This legacy archive can only map its available top artists.',
              he: 'בארכיון הישן הזה אפשר למפות רק את האמנים המובילים הזמינים.',
            }),
      },
      {
        title: pickLanguage(lang, { es: 'Límite', en: 'Boundary', he: 'גבול' }),
        body: pickLanguage(lang, {
          es: 'El país del artista y el país desde donde se escuchó son señales diferentes y se muestran por separado.',
          en: 'Artist origin and the country where listening happened are different signals and remain separate.',
          he: 'מוצא האמן והמדינה שבה התבצעה ההאזנה הם אותות שונים ומוצגים בנפרד.',
        }),
      },
    ],
    dataNote: pickLanguage(lang, {
      es: 'La ausencia de metadatos permanece sin resolver; nunca se convierte en una identidad probable.',
      en: 'Missing metadata remains unresolved; it is never converted into a plausible identity.',
      he: 'מטא־דאטה חסר נשאר בלתי מזוהה; הוא לעולם לא הופך לזהות משוערת.',
    }),
  }), [lang, originGeography.coveragePct, originGeography.isCompleteHistory]);
  const sceneTags = isPersonalArchive
    ? countries.slice(0, 8).map(country => {
        const share = originGeography.knownOriginPlays ? country.plays / originGeography.knownOriginPlays : 0;
        return `${localizeCountryName(country.country, lang)} ${share >= 0.005 ? formatShare(share, lang) : '<1%'}`;
      })
    // The hand-written tags carry an emoji in front, which the room does not use.
    : getCulturalSceneTags(lang).map(({ tag }) => tag.replace(/^[^\p{L}]+/u, ''));
  const originScopeNote = originGeography.isCompleteHistory
    ? t.cultural.originScopeFull(
        originGeography.knownOriginPlays.toLocaleString(locale),
        data.core_metrics.total_plays.toLocaleString(locale),
        Math.round(originGeography.coveragePct),
      )
    : t.cultural.originScopeLegacy;
  const heroTitle = isPersonalArchive
    ? pickLanguage(lang, {
        es: 'Huella de origen de los artistas',
        en: 'Artist-origin footprint',
        he: 'מפת מוצא האמנים',
      })
    : t.cultural.heroTitle;
  const heroDescription = isPersonalArchive
    ? countries.length > 0
      ? pickLanguage(lang, {
          es: `Este archivo contiene evidencia de origen para artistas de ${countries.length} países${originList ? `, con mayor peso en ${originList}` : ''}. Estos datos describen el catálogo, no las raíces de quien escucha.`,
          en: `This archive contains origin evidence for artists from ${countries.length} countries${originList ? `, led by ${originList}` : ''}. These signals describe the catalog, not the listener’s roots.`,
          he: `בארכיון יש עדויות מוצא לאמנים מ־${countries.length} מדינות${originList ? `, בעיקר ${originList}` : ''}. האותות מתארים את הקטלוג, לא את שורשי המאזין.`,
        })
      : pickLanguage(lang, {
          es: 'Este archivo todavía no contiene metadatos de origen de artistas suficientes para construir el mapa.',
          en: 'This archive does not yet contain enough artist-origin metadata to build the map.',
          he: 'בארכיון עדיין אין מספיק נתוני מוצא של אמנים כדי לבנות את המפה.',
        })
    : originGeography.isCompleteHistory
      ? t.cultural.heroDesc(countries.length)
      : t.cultural.heroDescLegacy;
  const conclusionDescription = isPersonalArchive
    ? countries.length > 0
      ? pickLanguage(lang, {
          es: `Los orígenes de artistas resueltos abarcan ${countries.length} países${originList ? `; las señales principales son ${originList}` : ''}. Es una lectura del archivo musical, no una afirmación sobre la nacionalidad o identidad personal del oyente.`,
          en: `Resolved artist origins span ${countries.length} countries${originList ? `; the strongest signals are ${originList}` : ''}. This is a reading of the music archive, not a claim about the listener’s nationality or personal identity.`,
          he: `מוצאי האמנים שזוהו משתרעים על ${countries.length} מדינות${originList ? `; האותות הבולטים הם ${originList}` : ''}. זו קריאה של ארכיון המוזיקה, לא טענה על הלאום או הזהות האישית של המאזין.`,
        })
      : pickLanguage(lang, {
          es: 'Conclusión no disponible: faltan orígenes de artistas resueltos en este archivo.',
          en: 'Conclusion unavailable: this archive has no resolved artist origins yet.',
          he: 'המסקנה אינה זמינה: עדיין אין בארכיון מוצאי אמנים מזוהים.',
        })
    : t.cultural.conclusionDesc;
  const visitorOriginLabel = pickLanguage(lang, {
    es: 'Origen de artista resuelto',
    en: 'Resolved artist origin',
    he: 'מוצא אמן מזוהה',
  });
  const languageDistributionTitle = isPersonalArchive
    ? pickLanguage(lang, {
        es: 'Idioma de las canciones',
        en: 'Song language',
        he: 'שפת השירים',
      })
    : t.cultural.languageDistribution;
  const visitorLanguageUnavailable = pickLanguage(lang, {
    es: 'No disponible con evidencia suficiente. El país de origen de un artista no demuestra el idioma de una canción, por lo que Nova no fabrica esta distribución.',
    en: 'Unavailable with sufficient evidence. An artist’s origin country does not prove a song’s language, so Nova does not fabricate this distribution.',
    he: 'לא זמין ברמת ודאות מספקת. מדינת המוצא של אמן אינה מוכיחה את שפת השיר, ולכן Nova אינה ממציאה את ההתפלגות הזו.',
  });

  // Languages follow the music's origin countries, never the songs themselves.
  const languageData = useMemo(() => {
    const plays = new Map<string, number>();
    countries.forEach(country => {
      const label = getCountryNote(country.country, lang)?.lang ?? copy.somewhereElse;
      plays.set(label, (plays.get(label) ?? 0) + country.plays);
    });
    const total = countries.reduce((sum, country) => sum + country.plays, 0) || 1;
    return [...plays].map(([label, count]) => ({ label, share: count / total })).sort((a, b) => b.share - a.share);
  }, [copy.somewhereElse, countries, lang]);

  const stations = useMemo(() => buildStations(countries, data.top_artists), [countries, data.top_artists]);
  const tunedIndex = Math.max(0, stations.findIndex(station => station.country === selected));
  const tuned = stations.at(tunedIndex);
  const tunedNote = tuned && !isPersonalArchive ? getCountryNote(tuned.country, lang) : undefined;
  const [leader, ...others] = useMemo(
    () => (tuned?.artists ?? []).slice(0, SHELF_SIZE)
      .map(artist => buildArtistStory(data, artist.name))
      .filter((story): story is ArtistStory => story !== null),
    [data, tuned],
  );
  const firstOf = useMemo(
    () => new Map(stations.map(station => [
      station.country,
      station.artists[0] ? buildArtistStory(data, station.artists[0].name) : null,
    ])),
    [data, stations],
  );

  return (
    <StudioRoom data-testid="cultural-map" className="lst min-w-0 overflow-x-clip" dir={directionFor(lang)}>
      {tuned ? (
        <section ref={openingRef} data-seen={openingSeen} className="lst-spread" aria-labelledby="dial-opening">
          <div className="lst-span-12 lst-spread__head">
            <h2 id="dial-opening" className="studio-headline lst-headline lst-headline--lead" style={{ maxWidth: '22ch' }}>
              {leader ? copy.leads(tuned.country, leader.name) : copy.noArtist(tuned.country)}
            </h2>
            <p className="studio-body">
              {copy.share(tuned.plays, tuned.share)}{' '}
              {tuned.artists.length > 0 && copy.ranked(tuned.artists.length, data.top_artists.length)}
            </p>
          </div>
          <div className="lst-span-12 grid gap-3">
            <RadioDial
              stations={stations}
              index={tunedIndex}
              onTune={index => setSelected(stations[index].country)}
              nameOf={country => localizeCountryName(country, lang)}
              valueText={`${localizeCountryName(tuned.country, lang)}, ${playsOf(tuned.plays, lang)}`}
              labels={copy}
              rtl={directionFor(lang) === 'rtl'}
            />
            <p className="lst-small">{copy.tunerNote}</p>
          </div>
          {leader && (
            <>
              <ArtistPicture key={leader.name} story={leader} lang={lang} className="lst-span-5" />
              <div className="lst-span-7 grid content-start gap-8">
                <ArtistFactSheet story={leader} lang={lang} show={['plays', 'sound', 'from', 'since', 'record', 'song', 'members', 'led']} />
                {tunedNote && (
                  <p className="studio-body">
                    <strong className="lst-runin">{copy.scenes}</strong> {formatList(tunedNote.scenes, lang)}.{' '}
                    <strong className="lst-runin">{copy.languages}</strong> {tunedNote.lang}.
                  </p>
                )}
                {others.length > 0 && (
                  <ul className="dial-shelf" aria-label={copy.shelf(tuned.country)}>
                    {others.map(story => (
                      <li key={story.name}>
                        <ArtistRecord story={story} pixels={160} />
                        <bdi dir="auto" className="lst-name">{story.name}</bdi>
                        <span className="lst-small">{playsOf(story.plays, lang)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>
      ) : <p className="studio-body">{t.cultural.originEmpty}</p>}

      <SectionNarrative content={isPersonalArchive ? visitorNarrative : t.deepNarratives.cultural} accent="c4" />

      <section className="lst-spread" aria-labelledby="dial-footprint">
        <h2 id="dial-footprint" className="studio-headline lst-headline lst-span-5">{heroTitle}</h2>
        <div className="lst-span-7 grid content-start gap-4">
          <p className="studio-body">{heroDescription}</p>
          {sceneTags.length > 0 && <p className="lst-name text-lg">{formatList(sceneTags, lang)}</p>}
        </div>
      </section>

      {countries.length > 0 && (
        <section className="grid gap-8" aria-labelledby="dial-atlas">
          <header className="lst-spread__head">
            <h2 id="dial-atlas" className="studio-headline lst-headline">{copy.atlas(countries.length)}</h2>
            <p className="studio-body">
              <strong className="lst-runin">{t.cultural.artistsByCountry}</strong>{' '}
              {originGeography.isCompleteHistory && `${t.cultural.originNote} `}{copy.atlasNote}
            </p>
            <p className="lst-small">{originScopeNote}</p>
          </header>
          <div
            data-testid="cultural-country-grid"
            className="grid min-w-0 gap-x-5 gap-y-8"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 166px), 1fr))' }}
          >
            {stations.map(station => {
              const name = localizeCountryName(station.country, lang);
              const note = getCountryNote(station.country, lang);
              const story = firstOf.get(station.country);
              const details = isPersonalArchive ? [visitorOriginLabel] : note ? [note.lang, ...note.scenes] : copy.noNote;
              const artistId = `dial-artist-${station.country.replace(/\W+/g, '-')}`;
              return (
                <button
                  key={station.country}
                  type="button"
                  data-testid="cultural-country-card"
                  onClick={() => setSelected(selected === station.country ? null : station.country)}
                  aria-pressed={selected === station.country}
                  aria-label={[name, station.plays.toLocaleString(locale), ...details].join(' · ')}
                  aria-describedby={story ? artistId : undefined}
                  className="dial-card min-h-32 min-w-0 w-full text-start"
                >
                  <span className="dial-card__art" aria-hidden="true">
                    {story
                      ? <ArtistRecord story={story} pixels={200} disc="peek" />
                      : <span className="dial-card__flag"><FlagArt country={station.country} size={72} title={name} /></span>}
                  </span>
                  <span className="lst-name dial-card__name">
                    <span aria-hidden="true"><FlagArt country={station.country} size={20} title={name} /></span> {name}
                  </span>
                  {/* The button's own name already says the plays. */}
                  <span className="lst-small" aria-hidden="true">
                    {playsOf(station.plays, lang)}
                    {story && <bdi id={artistId} dir="auto" className="block">{story.name}</bdi>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div data-testid="cultural-analysis-grid" className="grid min-w-0 grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)]">
        <section className="studio-panel grid min-w-0 gap-5" aria-labelledby="dial-globe">
          <div>
            <h2 id="dial-globe" className="studio-name">{t.cultural.spatialTitle}</h2>
            <p className="lst-small mt-2">{copy.globeNote}</p>
          </div>
          <InteractiveGlobe
            countries={countries}
            selectedCountry={selected}
            onSelectCountry={setSelected}
            lang={lang}
            topArtists={data.top_artists}
            homeCountry={isPersonalArchive ? undefined : 'Venezuela'}
          />
        </section>

        <section className="grid min-w-0 content-start gap-6" aria-labelledby="dial-languages">
          <div>
            <h2 id="dial-languages" className="studio-name">{languageDistributionTitle}</h2>
            <p className="studio-body mt-2">{isPersonalArchive ? visitorLanguageUnavailable : copy.languageNote}</p>
          </div>
          {!isPersonalArchive && languageData.map(({ label, share }) => (
            <StudioMeter
              key={label}
              label={label}
              value={share}
              max={1}
              // A tenth of a percent is never rounded up to one.
              valueText={share >= 0.005 ? formatShare(share, lang) : '<1%'}
            />
          ))}
        </section>
      </div>

      {/* A different fact: where Spotify says the listener was connected. */}
      {listeningCountries.length > 0 && (
        <section className="grid gap-5" aria-labelledby="dial-places">
          <div>
            <h2 id="dial-places" className="studio-name">{t.cultural.listeningTitle}</h2>
            <p className="studio-body mt-2">{t.cultural.listeningNote}</p>
          </div>
          <ul className="dial-places">
            {listeningCountries.map(country => (
              <li key={country.country}>
                <FlagArt country={country.country} size={34} title={localizeCountryName(country.country, lang)} />
                <span>
                  <span className="lst-name block">{localizeCountryName(country.country, lang)}</span>
                  <span className="lst-small">{t.cultural.playsLabel(country.plays.toLocaleString(locale))}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="dial-conclusion" className="studio-body">
        <h2 id="dial-conclusion" className="lst-runin">{t.cultural.conclusionTitle}</h2>{' '}
        <p style={{ display: 'inline' }}>{conclusionDescription}</p>
      </section>
    </StudioRoom>
  );
}
