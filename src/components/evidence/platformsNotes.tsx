import { useApp } from '../../context/AppContext';
import type { TopAlbum } from '../../types';
import { pickLanguage } from '../../utils/i18n';
import { CoverTile, useOpenArtist } from './kit';
import { familyName, platformsWords } from './platformsCopy';
import type { PlatformsWall } from './platformsWall';
import { formatCount } from './stories';

/** What is written under the shelf: how to read it, what it leaves out and who hangs on it. */

/** The most played record, or the most played song of an archive without records. */
export interface LeadRecord {
  kind: 'album' | 'track';
  artist: string;
  title: string;
  plays: number;
}

/** Names the record that opens the wall, with a way to its artist. */
function RecordLine({ lead, opens }: { lead: LeadRecord; opens: boolean }) {
  const { lang } = useApp();
  const openArtist = useOpenArtist();
  const title = <bdi className="platforms-opener__title">{lead.title}</bdi>;
  const artist = (
    <button type="button" className="ev-link" onClick={() => openArtist(lead.artist)}>
      <bdi>{lead.artist}</bdi>
    </button>
  );
  const plays = formatCount(lead.plays, lang);
  const song = lead.kind === 'track';

  return (
    <div className="platforms-opener" data-testid="platforms-opener">
      <CoverTile kind={lead.kind} artist={lead.artist} title={lead.title} size={120} decorative />
      <p className="studio-body">
        {pickLanguage(lang, {
          en: opens
            ? <>{title} by {artist} opens the wall. It is the most played record here, with {plays} plays.</>
            : <>{title} by {artist} is the most played {song ? 'song' : 'record'} here, with {plays} plays.</>,
          es: opens
            ? <>{title}, de {artist}, abre la pared. Es el disco más escuchado de aquí, con {plays} reproducciones.</>
            : <>{title}, de {artist}, es {song ? 'la canción más escuchada' : 'el disco más escuchado'} de aquí, con {plays} reproducciones.</>,
          he: opens
            ? <>{title} של {artist} פותח את הקיר. זה האלבום המושמע ביותר כאן, עם {plays} השמעות.</>
            : <>{title} של {artist} הוא {song ? 'השיר המושמע' : 'האלבום המושמע'} ביותר כאן, עם {plays} השמעות.</>,
        })}
      </p>
    </div>
  );
}

/** Every record of the wall in words. It never says on which device one hangs, because that is not a fact. */
function RecordKey({ records, title }: { records: readonly TopAlbum[]; title: string }) {
  return (
    <details className="platforms-key">
      <summary>{title}</summary>
      <ol>
        {records.map(record => (
          <li key={`${record.artist}|${record.title}`}><bdi>{record.title}</bdi>, <bdi>{record.artist}</bdi></li>
        ))}
      </ol>
    </details>
  );
}

interface PlatformsNotesProps {
  wall: PlatformsWall | null;
  lead: LeadRecord | null;
  /** Plays of the whole archive, with or without a platform. */
  archivePlays: number;
}

export default function PlatformsNotes({ wall, lead, archivePlays }: PlatformsNotesProps) {
  const { lang } = useApp();
  const words = platformsWords(lang);
  if (!wall) {
    return (
      <>
        <p className="studio-body">{words.dark}</p>
        {lead ? <RecordLine lead={lead} opens={false} /> : null}
      </>
    );
  }

  const covers = wall.records.length > 0;
  const denominator = () => {
    if (wall.counted < archivePlays) return words.countedOf(wall.counted, archivePlays);
    if (wall.counted === archivePlays) return words.countedAll(wall.counted);
    // An older file can count platforms on a wider base than its plays. Then
    // nothing true can be said about the ones without a platform.
    return words.counted(wall.counted);
  };
  return (
    <>
      <p className="studio-body">
        {covers ? `${words.oneCover(wall.playsPerCover, wall.listed)} ${words.notWhich}` : words.oneLight}
      </p>
      {lead ? <RecordLine lead={lead} opens={covers} /> : null}
      <p className="ev-note" data-testid="platforms-denominator">
        {denominator()}
      </p>
      {wall.tooSmall.length ? (
        <div className="ev-note" data-testid="platforms-too-small">
          <p className="m-0">{words.tooSmall(wall.tooSmallBelow, covers)}</p>
          <ul className="platforms-few">
            {wall.tooSmall.map(({ family, plays }) => (
              <li key={family}><bdi>{familyName(family, lang)}</bdi>, {words.plays(formatCount(plays, lang))}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {covers ? <RecordKey records={wall.records} title={words.key(wall.records.length)} /> : null}
    </>
  );
}
