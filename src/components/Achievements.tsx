import { useMemo, useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { MusicDnaData } from '../types';
import SectionNarrative from './SectionNarrative';
import { StudioMeter, StudioPhoto, StudioRoom, StudioSpread } from './studio';
import ArtistFactSheet from './time-memory/ArtistFactSheet';
import AwardDisc from './time-memory/AwardDisc';
import { TIERS, TIER_POINTS, listeningProfile, yearsObserved, type Tier } from './time-memory/achievementRules';
import { buildAchievements, channelText } from './time-memory/achievements';
import { achievementsCopy } from './time-memory/achievementsCopy';
import { artistFacts } from './time-memory/roomFacts';
import './time-memory/achievements.css';

interface AchievementsProps {
  data: MusicDnaData;
}

export default function Achievements({ data }: AchievementsProps) {
  const { lang, t, setActiveTab, setSelectedArtistName, setTopSubTab } = useApp();
  const copy = achievementsCopy(lang);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | Tier>('all');

  const achievements = useMemo(() => buildAchievements(data, lang), [data, lang]);
  const profile = useMemo(() => listeningProfile(data), [data]);
  const shown = TIERS
    .filter(tier => filter === 'all' || filter === tier)
    .flatMap(tier => achievements.filter(achievement => achievement.tier === tier));
  const tiers = TIERS.map(tier => {
    const count = achievements.filter(achievement => achievement.tier === tier).length;
    return { tier, count, points: count * TIER_POINTS[tier] };
  });
  const totalPoints = tiers.reduce((sum, { points }) => sum + points, 0);
  const richest = tiers.reduce((best, tier) => (tier.points > best.points ? tier : best), tiers[0]);

  const leader = data.top_artists[0];
  const facts = leader ? artistFacts(data, leader.name) : null;
  const consistency = profile.find(channel => channel.id === 'consistency');

  const openDossier = (artist: string) => {
    setSelectedArtistName(artist);
    setTopSubTab('artists');
    setActiveTab('top');
  };
  const openAtlas = (artist: string) => {
    setSelectedArtistName(artist);
    setActiveTab('artist');
  };

  return (
    <StudioRoom className="ac">
      <StudioSpread
        mediaFirst
        headline={copy.headline(data.core_metrics.total_plays, facts?.name ?? null)}
        media={facts ? (
          <StudioPhoto key={facts.name} artist={facts.name} ratio="4 / 3" size={1000} priority />
        ) : undefined}
      >
        <p className="studio-body">{copy.wallSummary(achievements.length, yearsObserved(data))}</p>
        {facts ? (
          <>
            <ArtistFactSheet facts={facts} />
            <button type="button" className="tm-action" onClick={() => openAtlas(facts.name)}>
              {copy.openAtlas(facts.name)}
              <ArrowUpRight aria-hidden="true" className="nova-mirror-rtl" />
            </button>
          </>
        ) : null}
      </StudioSpread>

      <div className="ac-room">
        <div className="tm-keys ac-filter" role="group" aria-label={copy.filterAria}>
          {(['all', ...TIERS] as const).map(tier => (
            <button
              key={tier}
              type="button"
              className="tm-key studio-steel tm-focus"
              aria-pressed={filter === tier}
              onClick={() => setFilter(tier)}
            >
              {tier === 'all' ? t.achievements.filterAll : t.achievements.tiers[tier]}
            </button>
          ))}
        </div>

        {shown.length === 0 ? <p className="studio-body" role="status">{copy.emptyTier}</p> : null}
        <div className="ac-wall" key={filter}>
          {shown.map((achievement, index) => {
            const isOpen = openId === achievement.id;
            const detailsId = `achievement-details-${achievement.id}`;
            return (
              <article
                key={achievement.id}
                className="ac-award"
                data-tier={achievement.tier}
                style={{ '--ac-order': index } as CSSProperties}
              >
                <AwardDisc tier={achievement.tier} earner={achievement.earner} size={260} />
                <button
                  type="button"
                  className="ac-award__plaque tm-focus"
                  aria-expanded={isOpen}
                  aria-controls={detailsId}
                  onClick={() => setOpenId(isOpen ? null : achievement.id)}
                >
                  <span className="ac-award__tier">{t.achievements.tiers[achievement.tier]}</span>
                  <span className="ac-award__label">{achievement.label}</span>
                  <span className="ac-award__value"><bdi>{achievement.value}</bdi></span>
                  <span className="ac-award__unit">{achievement.unit}</span>
                  <ChevronDown aria-hidden="true" />
                </button>
                {achievement.reason ? <p className="ac-award__reason">{achievement.reason}</p> : null}
                <div id={detailsId} className="ac-award__details" hidden={!isOpen}>
                  <p>{achievement.description}</p>
                  <p>
                    {achievement.next
                      ? copy.nextTier(t.achievements.tiers[achievement.next.tier], achievement.next.at)
                      : copy.topTier}
                  </p>
                  {achievement.earner ? (
                    <button
                      type="button"
                      className="tm-action"
                      onClick={() => openDossier(achievement.earner?.artist ?? '')}
                    >
                      🔍 {copy.viewDossier}
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {profile.length > 0 ? (
        <StudioSpread
          headline={consistency ? copy.deskHeadline(consistency.value) : copy.deskFallback}
          className="ac-desk"
          panel
        >
          <p className="studio-body">{copy.deskBody}</p>
          <ul className="ac-faders">
            {profile.map((channel, index) => {
              const { value, meaning } = channelText(channel.id, channel.value, channel.max, lang);
              return (
                <li
                  key={channel.id}
                  style={{
                    '--ac-level': Math.min(1, channel.value / channel.max),
                    '--ac-order': index,
                  } as CSSProperties}
                >
                  <span className="ac-faders__track" aria-hidden="true">
                    <span className="ac-faders__travel"><span className="ac-faders__cap studio-steel" /></span>
                  </span>
                  <h3>{t.achievements.radarMetrics[channel.id]}</h3>
                  <p className="ac-faders__value">{value}</p>
                  <p>{meaning}</p>
                </li>
              );
            })}
          </ul>
        </StudioSpread>
      ) : null}

      {totalPoints > 0 ? (
        <StudioSpread
          headline={copy.pointsHeadline(t.achievements.tiers[richest.tier], richest.points, totalPoints)}
        >
          <p className="studio-body">{copy.rules}</p>
          <div className="ac-points">
            {tiers.map(({ tier, count, points }) => (
              <div key={tier} data-tier={tier}>
                <StudioMeter
                  label={`${t.achievements.tiers[tier]}, ${copy.discs(count)}`}
                  value={points}
                  max={richest.points}
                  valueText={copy.points(points)}
                />
              </div>
            ))}
          </div>
        </StudioSpread>
      ) : null}

      <SectionNarrative content={t.deepNarratives.achievements} accent="c2" />
    </StudioRoom>
  );
}
