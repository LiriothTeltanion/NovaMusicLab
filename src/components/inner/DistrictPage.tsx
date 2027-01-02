import { localMediaOnly, mediaImage } from '../mediaPolicy';
import { useId, useState, type ReactNode, type Ref } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { genreFamilyLabel } from '../../utils/genreTaxonomy';
import type { Lang } from '../../utils/i18n';
import type { MusicDnaData } from '../../types';
import { CITY_COPY } from './cityCopy';
import { cityPortraitOf, type CityPortrait } from './cityPortraits';
import type { CityModel } from './neopolisModel';
import { formatCount, listOf, towerStory } from './towerStory';

export interface DistrictReading { title: string; body: ReactNode }

interface ArtistPhotoProps { portrait: CityPortrait; name: string; credit: string }

/** A reviewed photograph with its credit beside it, never over it. Steps aside when it cannot load. */
function ArtistPhoto({ portrait, name, credit }: ArtistPhotoProps) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  const last = portrait.files[portrait.files.length - 1];
  const source = mediaImage((portrait.files.find(file => file.width >= 960) ?? last).url, 960);
  if (!source) return null;
  return (
    <figure className="np-photo">
      <img
        src={source}
        srcSet={localMediaOnly() ? undefined : portrait.files.map(file => `${file.url} ${file.width}w`).join(', ')}
        sizes="(min-width: 64rem) 34rem, 100vw"
        width={portrait.width}
        height={portrait.height}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        style={{ objectPosition: portrait.position }}
        onError={() => setBroken(true)}
      />
      <figcaption>
        {credit}: <a href={portrait.sourceUrl} target="_blank" rel="noreferrer"><bdi>{portrait.author}</bdi></a>
        {' · '}
        {portrait.licenseUrl
          ? <a href={portrait.licenseUrl} target="_blank" rel="noreferrer"><bdi>{portrait.license}</bdi></a>
          : <bdi>{portrait.license}</bdi>}
      </figcaption>
    </figure>
  );
}

interface DistrictPageProps {
  data: MusicDnaData;
  model: CityModel;
  lang: Lang;
  /** Position in `model.districts`, or null for a text whose quarter has no towers in this archive. */
  district: number | null;
  /** Artist on the page: the tallest of the quarter until the visitor chooses another. */
  tower: number | null;
  side: 'start' | 'end';
  reading?: DistrictReading;
  ref?: Ref<HTMLElement>;
  onChoose(tower: number): void;
  onHover(tower: number | null): void;
  onOpenArtist?(name: string): void;
}

/** One quarter as a magazine page over the city: the artist first, then the numbers, then the reading. */
export default function DistrictPage({
  data, model, lang, district, tower, side, reading, ref, onChoose, onHover, onOpenArtist,
}: DistrictPageProps) {
  const id = useId();
  const copy = CITY_COPY[lang];
  const quarter = district === null ? null : model.districts[district];
  const artist = tower === null ? null : model.towers[tower];
  const portrait = artist ? cityPortraitOf(artist.name) : null;
  const families = quarter ? listOf(quarter.families.map(family => genreFamilyLabel(family, lang)), lang) : '';

  return (
    <article ref={ref} className="np-act" data-side={side} aria-labelledby={`${id}name`}>
      <div className="np-page">
        {artist ? (
          <header className="np-page__artist" key={artist.name} data-photo={Boolean(portrait)}>
            {portrait ? <ArtistPhoto portrait={portrait} name={artist.name} credit={copy.photo} /> : null}
            <h4 id={`${id}name`} dir="auto"><bdi>{artist.name}</bdi></h4>
            <p className="np-page__number"><strong>{formatCount(artist.plays, lang)}</strong> {copy.plays}</p>
            <div className="np-page__story">
              {towerStory(data, model, tower ?? 0, lang).map(sentence => <p key={sentence}>{sentence}</p>)}
            </div>
            {onOpenArtist ? (
              <button type="button" className="np-link" onClick={() => onOpenArtist(artist.name)}>
                <span>{copy.open(artist.name)}</span><ArrowUpRight aria-hidden="true" />
              </button>
            ) : null}
          </header>
        ) : null}
        {reading ? (
          <div className="np-page__reading">
            <h5 id={artist ? undefined : `${id}name`}>{reading.title}</h5>
            {reading.body}
            <p className="np-page__source">{copy.reading}</p>
          </div>
        ) : null}
        {quarter ? (
          <fieldset className="np-roll" data-city-directory onPointerLeave={() => onHover(null)}>
            <legend>{copy.quarter(families, formatCount(quarter.towers.length, lang), formatCount(quarter.plays, lang), quarter.towers.length)}</legend>
            {quarter.towers.map(index => {
              const item = model.towers[index];
              return (
                <label key={item.name} onPointerEnter={() => onHover(index)}>
                  <input
                    type="radio"
                    name={`${id}quarter`}
                    checked={index === tower}
                    onChange={() => onChoose(index)}
                    onClick={() => onChoose(index)}
                  />
                  <span><bdi>{item.name}</bdi> <em>{formatCount(item.plays, lang)}</em></span>
                </label>
              );
            })}
          </fieldset>
        ) : null}
      </div>
    </article>
  );
}
