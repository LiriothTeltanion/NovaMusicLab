import { mediaImage } from '../mediaPolicy';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { optimizeRemoteImageUrl } from '../../utils/remoteImage';
import { artMapsVersion, ensureArtMaps, lookupArt, subscribeArtMaps } from '../artMaps';
import type { ErasCopy, Speller } from './copy';
import { artKey, type EraSong as Song } from './song';

interface EraSongProps {
  song: Song;
  lead: string;
  year: number;
  copy: ErasCopy;
  spell: Speller;
}

/** The record's own artwork over its title set in type, which is what stays when there is no picture or it does not arrive. */
function Sleeve({ title, singer, art }: { title: string; singer: string | null; art: string | undefined }) {
  const sources = art ? [...new Set([optimizeRemoteImageUrl(art, 480), art])] : [];
  const [failed, setFailed] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = sources[failed];
  const giveUp = () => { setLoaded(false); setFailed(count => count + 1); };
  return (
    <div className="era-sleeve" aria-hidden="true">
      <div className="era-sleeve__disc" />
      <div className="era-sleeve__cover">
        <p dir="auto">{title}</p>
        {singer && <p dir="auto">{singer}</p>}
        {src && (
          <img
            key={src}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            data-loaded={loaded}
            onLoad={() => setLoaded(true)}
            onError={giveUp}
          />
        )}
      </div>
    </div>
  );
}

/** The song of the year: the record half out of its sleeve, its title as the headline. */
export default function EraSong({ song, lead, year, copy, spell }: EraSongProps) {
  useEffect(() => { ensureArtMaps('track'); ensureArtMaps('album'); }, []);
  useSyncExternalStore(subscribeArtMaps, artMapsVersion, artMapsVersion);
  // An artwork catalogue is not evidence of who performed a visitor's
  // song. Only the archive itself can settle ownership.
  const singer = song.singer;
  const filed = singer ? mediaImage(lookupArt('track', artKey(singer, song.title))?.thumb, 480) : undefined;
  return (
    <article className="era-song" aria-labelledby="era-song-title">
      <Sleeve key={`${singer} ${song.title}`} title={song.title} singer={singer} art={filed} />
      <div className="era-song__words">
        <h4 id="era-song-title" dir="auto">{song.title}</h4>
        <p className="era-song__place">{copy.song(year)}</p>
        <p>{copy.songBy(singer, lead)}</p>
        {song.loop && <p>{copy.songLoop(song.loop.count, spell.day(song.loop.date))}</p>}
        {song.archivePlays !== null && <p>{copy.archivePlays(spell.number(song.archivePlays))}</p>}
      </div>
    </article>
  );
}
