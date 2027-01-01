import type { ReactNode } from 'react';
import type { Lang } from '../../utils/i18n';
import { localizeCountryName, localizeGenreName } from '../../utils/localizedDatasetText';
import type { ArtistStory } from './artistStory';
import { factLabels, formatList, formatShare, playsOf, songsCount, stuckDayText } from './listenerCopy';

export type FactKey = 'plays' | 'sound' | 'from' | 'since' | 'members' | 'record' | 'song' | 'led' | 'ranking' | 'stuck';

const ALL_FACTS: readonly FactKey[] = ['plays', 'sound', 'from', 'since', 'record', 'song', 'led', 'ranking', 'members', 'stuck'];
const isKnown = (value: string) => Boolean(value) && !/^(unknown|unclassified)$/i.test(value);

interface ArtistFactSheetProps {
  story: ArtistStory;
  lang: Lang;
  show?: readonly FactKey[];
  className?: string;
}

/** What the archive and the reviewed notes know. An unknown fact is left out. */
export default function ArtistFactSheet({ story, lang, show = ALL_FACTS, className = '' }: ArtistFactSheetProps) {
  const labels = factLabels(lang);
  const country = isKnown(story.country) ? localizeCountryName(story.country, lang) : '';
  const values: Record<FactKey, ReactNode> = {
    plays: <>{playsOf(story.plays, lang)} <small>{formatShare(story.archiveShare, lang, 1)}</small></>,
    sound: isKnown(story.genre) && <bdi dir="auto">{localizeGenreName(story.genre, lang)}</bdi>,
    from: country && (story.facts.city
      ? <><bdi dir="auto">{story.facts.city}</bdi>, {country}</>
      : country),
    since: story.facts.since,
    members: story.facts.members && formatList(story.facts.members, lang),
    record: story.record && (
      <><bdi dir="auto">{story.record.title}</bdi><small>{playsOf(story.record.plays, lang)}</small></>
    ),
    song: story.song && (
      <><bdi dir="auto">{story.song.title}</bdi><small>{playsOf(story.song.plays, lang)}</small></>
    ),
    led: story.yearsLed.length > 0 && formatList(story.yearsLed, lang),
    ranking: story.songsInRanking > 1 && songsCount(story.songsInRanking, lang),
    stuck: story.stuckDay && (
      <><bdi dir="auto">{story.stuckDay.track}</bdi><small>{stuckDayText(story.stuckDay, lang)}</small></>
    ),
  };

  return (
    <dl className={`lst-facts ${className}`}>
      {show.filter(key => Boolean(values[key])).map(key => (
        <div key={key}>
          <dt>{labels[key]}</dt>
          <dd>{values[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
