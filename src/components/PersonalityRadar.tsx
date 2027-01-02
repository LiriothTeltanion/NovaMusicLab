import { useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import type { MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import { buildArchetypes, buildPersonalityMatrix } from '../utils/identityEngine';
import { directionFor } from '../utils/i18n';
import { useChartAnimation } from './chartKit';
import InterpretiveBoundaryNotice from './InterpretiveBoundaryNotice';
import ArtistFactSheet from './listener/ArtistFactSheet';
import ArtistPicture from './listener/ArtistPicture';
import ArtistRecord from './listener/ArtistRecord';
import { buildArtistStory, type ArtistStory } from './listener/artistStory';
import { formatList, playsOf } from './listener/listenerCopy';
import { mixerCopy } from './listener/mixerCopy';
import MixerDesk from './listener/MixerDesk';
import {
  artistsOfArchetype, proveSignal, SIGNAL_KEYS, strongestSignal, VARIETY, type SignalKey,
} from './listener/mixerEvidence';
import { useSeenOnce } from './listener/useSeenOnce';
import SectionNarrative from './SectionNarrative';
import { StudioRoom } from './studio';
import './listener/mixerRoom.css';

interface PersonalityRadarProps {
  data: MusicDnaData;
}

const PROOF_SIZE = 5;
const WALL_SIZE = 24;

export default function PersonalityRadar({ data }: PersonalityRadarProps) {
  const { t, lang } = useApp();
  const words = t.personalityRadar;
  const copy = mixerCopy(lang);
  const chartAnimation = useChartAnimation();
  const openingRef = useRef<HTMLElement>(null);
  const openingSeen = useSeenOnce(openingRef);

  // Derived live from the real top_artists, per current language - never
  // pre-baked, so the desk always matches the archive actually on screen.
  const matrix = useMemo(() => buildPersonalityMatrix(data.top_artists, lang), [data.top_artists, lang]);
  const archetypes = useMemo(() => buildArchetypes(data.top_artists, lang), [data.top_artists, lang]);
  // Archetypes come back in the same order in every language, so the English
  // names are the stable keys to look their artists up by.
  const archetypeArtists = useMemo(
    () => buildArchetypes(data.top_artists, 'en').map(arch => artistsOfArchetype(data.top_artists, arch.name)
      .map(artist => buildArtistStory(data, artist.name))
      .filter((story): story is ArtistStory => story !== null)),
    [data],
  );

  const leadKey = strongestSignal(matrix);
  const [chosenKey, setChosenKey] = useState<SignalKey | null>(null);
  // The opening already tells the strongest signal, so the desk starts on its
  // first channel instead of repeating it.
  const selectedKey = chosenKey ?? SIGNAL_KEYS[0];
  const trait = matrix[selectedKey];
  const leadStory = useMemo(
    () => (leadKey ? buildArtistStory(data, matrix[leadKey].artists[0] ?? '') : null),
    [data, leadKey, matrix],
  );
  const proof = useMemo(
    () => proveSignal(data.top_artists, selectedKey).slice(0, PROOF_SIZE).map(row => ({
      ...row,
      story: buildArtistStory(data, row.artist.name),
    })),
    [data, selectedKey],
  );

  const chartData = SIGNAL_KEYS.map(key => ({ subject: words.axisLabels[key], value: matrix[key].score, key }));
  const scores = Object.fromEntries(SIGNAL_KEYS.map(key => [key, matrix[key].score])) as Record<SignalKey, number>;
  const [first, second] = [...chartData].sort((a, b) => b.value - a.value);
  const rankingPlays = data.top_artists.reduce((sum, artist) => sum + artist.plays, 0);

  return (
    <StudioRoom className="lst min-w-0 overflow-x-clip" dir={directionFor(lang)}>
      <section ref={openingRef} data-seen={openingSeen} className="lst-front" aria-labelledby="mixer-opening">
        <div className="lst-front__copy">
          <h2 id="mixer-opening" className="studio-headline lst-headline lst-headline--lead">
            {leadKey && leadStory ? copy.opening(words.traitLabels[leadKey], leadStory.name) : copy.openingEmpty}
          </h2>
        </div>
        <div className="lst-front__facts">
          {leadStory
            ? <ArtistFactSheet story={leadStory} lang={lang} show={['plays', 'sound', 'from', 'since', 'record', 'song', 'members', 'led']} />
            : <p className="studio-body">{copy.emptyNote}</p>}
        </div>
        {leadStory && <ArtistPicture story={leadStory} lang={lang} priority className="lst-front__picture" />}
      </section>

      <SectionNarrative content={t.deepNarratives.personality} accent="c1" />

      <section className="lst-spread" aria-labelledby="mixer-desk-heading">
        <div className="lst-span-12 lst-spread__head">
          <h2 id="mixer-desk-heading" className="studio-headline lst-headline">{copy.desk}</h2>
          <p className="studio-body">{copy.deskNote}</p>
        </div>
        <div className="lst-span-12">
          <MixerDesk
            label={copy.desk}
            names={words.axisLabels}
            scores={scores}
            selected={selectedKey}
            onSelect={setChosenKey}
          />
        </div>

        <div className="lst-span-5 grid content-start gap-5" aria-live="polite">
          <h3 className="studio-name">{words.traitLabels[selectedKey]}</h3>
          <p className="lst-number">{trait.score}<span className="lst-small ms-2 tracking-normal">/100</span></p>
          <p className="studio-body"><strong className="lst-runin">{words.evidenceLabel}</strong> {trait.evidence}</p>
        </div>
        <div className="lst-span-7 min-w-0">
          {selectedKey === VARIETY ? (
            <>
              <p className="studio-body">{copy.variety(data.top_artists.length, rankingPlays)}</p>
              <div className="mixer-wall mt-6" aria-hidden="true">
                {data.top_artists.slice(0, WALL_SIZE).map(artist => {
                  const story = buildArtistStory(data, artist.name);
                  return story && <ArtistRecord key={artist.name} story={story} pixels={120} />;
                })}
              </div>
            </>
          ) : proof.length > 0 && (
            <>
              <ol className="mixer-proof" aria-label={copy.proof(words.traitLabels[selectedKey])}>
                {proof.map(({ artist, share, story }) => (
                  <li key={artist.name}>
                    {story && <ArtistRecord story={story} pixels={280} />}
                    <span className="min-w-0">
                      <bdi dir="auto" className="lst-name mixer-proof__name block">{artist.name}</bdi>
                      <span className="lst-small block">{playsOf(artist.plays, lang)}</span>
                      <span className="lst-small block">{copy.share(share)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="lst-small mt-5">{copy.proofNote}</p>
            </>
          )}
        </div>
        <div className="lst-span-12 mixer-notes">
          <div>
            <p className="lst-name">{words.strengthLabel}</p>
            <p className="studio-body">{trait.positive}</p>
          </div>
          <div>
            <p className="lst-name">{words.challengeLabel}</p>
            <p className="studio-body">{trait.shadow}</p>
          </div>
          <div>
            <p className="lst-name">{words.tipLabel}</p>
            <p className="studio-body">{trait.tip}</p>
          </div>
        </div>
      </section>

      <section className="lst-spread" aria-labelledby="mixer-map-heading">
        <div className="lst-span-7 h-80 min-w-0 sm:h-[26rem]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart accessibilityLayer data={chartData} outerRadius="76%">
              <PolarGrid stroke="var(--lst-line)" />
              <PolarAngleAxis dataKey="subject" stroke="var(--type-ink-muted)" fontSize={13} />
              <Radar
                {...chartAnimation}
                name={words.yourProfileLabel}
                dataKey="value"
                stroke="var(--lst-lead)"
                strokeWidth={2}
                fill="var(--lst-lead)"
                fillOpacity={0.18}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="lst-span-5 lst-spread__head content-center">
          <p className="studio-headline lst-headline">
            {first.value > 0 && second.value > 0 ? copy.map(first.subject, second.subject) : copy.mapFlat}
          </p>
          <h2 id="mixer-map-heading" className="lst-name text-xl">{words.radarTitle}</h2>
          <p className="studio-body">{words.scaleNote}</p>
        </div>
      </section>

      {archetypes.length > 0 && (
        <section className="grid gap-14" aria-labelledby="mixer-archetypes-heading">
          <h2 id="mixer-archetypes-heading" className="studio-headline lst-headline">{words.archetypesTitle}</h2>
          {archetypes.map((arch, index) => {
            const stories = archetypeArtists[index] ?? [];
            return (
              <article key={arch.name} className="lst-spread items-center">
                <div className={`lst-span-5 mixer-trio ${index % 2 ? 'mixer-trio--flip lg:order-last' : ''}`} aria-hidden="true">
                  {stories.map(story => <ArtistRecord key={story.name} story={story} pixels={300} />)}
                </div>
                <div className="lst-span-7 min-w-0">
                  <h3 className="studio-name"><bdi dir="auto">{arch.name}</bdi></h3>
                  <p className="studio-body mt-2">
                    {arch.desc}. {stories.length > 0 && copy.archetype(formatList(stories.map(story => story.name), lang))}
                  </p>
                  <dl className="lst-facts mt-5">
                    {[
                      [words.aestheticLabel, arch.aesthetic],
                      [words.strengthColonLabel, arch.strength],
                      [words.challengeColonLabel, arch.wound],
                    ].map(([label, value]) => (
                      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                    ))}
                  </dl>
                  <p className="mixer-advice">{arch.advice}</p>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <InterpretiveBoundaryNotice lang={lang} />
    </StudioRoom>
  );
}
