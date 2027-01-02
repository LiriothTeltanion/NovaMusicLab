import { describe, expect, it } from 'vitest';
import {
  GALAXY_LABEL_LIMIT,
  layoutGalaxy,
  readGalaxyArchive,
  rectsOverlap,
  type GalaxyArchive,
  type GalaxyRect,
} from '../../engines/emotionalGalaxy';
import { buildEmotionalMapEngineProfile, EMOTIONAL_MOOD_TAXONOMY } from '../../engines/emotionalEngine';
import compiled from '../../data/music_dna_compiled.json';
import type { Lang } from '../../utils/i18n';
import {
  clampSkyTurn,
  planSkyLabels,
  planSkyline,
  planStageFrame,
  skyCamera,
  WHOLE_SKY,
  type LabelSize,
  type SkyFocus,
  type SkyLabelPlan,
  type StageFrame,
} from './planetariumView';

const LANGS: Lang[] = ['en', 'es', 'he'];
const STAGES = [
  { name: '1440', width: 1216, height: 505, band: 0 },
  { name: '1920', width: 1696, height: 640, band: 0 },
  { name: '1024', width: 944, height: 500, band: 0 },
  { name: '768', width: 688, height: 600, band: 96 },
  { name: '390', width: 390, height: 560, band: 108 },
  { name: '320', width: 320, height: 560, band: 132 },
];

function realArchive(): GalaxyArchive {
  const artists = compiled.top_artists as Parameters<typeof buildEmotionalMapEngineProfile>[0];
  return readGalaxyArchive(
    buildEmotionalMapEngineProfile(artists, 100).artists.map(profile => ({
      name: profile.artist.name,
      plays: profile.artist.plays,
      genre: profile.artist.genre,
      moodKey: profile.moodKey,
      color: EMOTIONAL_MOOD_TAXONOMY[profile.moodKey].color,
      valence: profile.axis.valence / 100,
      energy: profile.axis.energy / 100,
    })),
    compiled.yearly_eras as Parameters<typeof readGalaxyArchive>[1],
  );
}

/** Every family present and every name long: harder than the real archive. */
function hardArchive(count = 100): GalaxyArchive {
  const moods = Object.keys(EMOTIONAL_MOOD_TAXONOMY);
  return readGalaxyArchive(
    Array.from({ length: count }, (_, index) => ({
      name: `The Very Long Artist Name ${index}`,
      plays: 3000 - index * 25,
      genre: 'x',
      moodKey: moods[index % moods.length],
      color: '#fff',
      valence: ((index * 37) % 100) / 100,
      energy: ((index * 53) % 100) / 100,
    })),
    Array.from({ length: 14 }, (_, index) => ({
      year: 2010 + index, plays: 100 + index * 90, top_artist: `The Very Long Artist Name ${index * 7}`, top_track: 't',
    })),
  );
}

function everyPlan(archive: GalaxyArchive, stage: (typeof STAGES)[number], lang: Lang, visit: (plan: SkyLabelPlan, frame: StageFrame, focus: SkyFocus) => void) {
  const frame = planStageFrame({
    ...stage, years: archive.eras.length, families: archive.families.length, rtl: lang === 'he',
  });
  const layout = layoutGalaxy(archive, frame.dome.width, frame.dome.height, { nameHeight: 34 });
  const byId = new Map(archive.stars.map(star => [star.id, star]));
  // Generous widths: real letters measure less than this in every language.
  const text = (value: string, perLetter: number, height: number, extra = 0): LabelSize => ({
    width: Math.min(frame.sky.width - 16, Math.ceil(value.length * perLetter) + extra), height,
  });
  const nameOf = (id: string) => byId.get(id)?.name ?? '';
  const focuses: Array<{ focus: SkyFocus; tagged: string | null; turn: number }> = [
    ...archive.stars.filter((_, index) => index % 4 === 0).map(star => ({
      focus: WHOLE_SKY, tagged: star.id, turn: layout.stars.find(item => item.id === star.id)?.x ?? 0,
    })),
    ...archive.stars.map(star => ({ focus: { kind: 'star' as const, id: star.id }, tagged: null, turn: 0 })),
    ...archive.families.map(family => ({ focus: { kind: 'family' as const, moodKey: family.moodKey }, tagged: null, turn: 0 })),
  ];
  for (const { focus, tagged, turn } of focuses) {
    const plan = planSkyLabels({
      layout,
      frame,
      camera: skyCamera(focus, layout, frame, turn),
      focus,
      tagged,
      familySize: key => text(EMOTIONAL_MOOD_TAXONOMY[key as keyof typeof EMOTIONAL_MOOD_TAXONOMY]?.shortLabel[lang] ?? key, 8.4, 28, 24),
      nameSize: id => text(nameOf(id), 7.8, 22, 4),
      tagSize: id => text(nameOf(id), 9, 44, 24),
      captionSize: text(focus.kind === 'star' ? nameOf(focus.id) : '', frame.wide ? 16 : 13, 74),
      hasPhoto: focus.kind === 'star' && focus.id.endsWith('0'),
    });
    visit(plan, frame, focus);
  }
}

const boxesOf = (plan: SkyLabelPlan): GalaxyRect[] =>
  [...plan.families, ...plan.names, plan.tag, plan.portrait, plan.caption].filter((box): box is GalaxyRect => Boolean(box));

describe('names over the sky', () => {
  for (const [kind, archive] of [['the public archive', realArchive()], ['a harder archive', hardArchive()], ['three artists', hardArchive(3)]] as const) {
    for (const stage of STAGES) {
      it(`never overlap in ${kind} at ${stage.name} px, in any language`, () => {
        for (const lang of LANGS) {
          everyPlan(archive, stage, lang, (plan, frame) => {
            const boxes = boxesOf(plan);
            boxes.forEach((box, index) => {
              for (const other of boxes.slice(index + 1)) expect(rectsOverlap(box, other)).toBe(false);
              expect(rectsOverlap(box, frame.keys)).toBe(false);
              if (stage.band > 0 || frame.wide) expect(rectsOverlap(box, frame.text)).toBe(false);
            });
            const named = plan.families.length + plan.names.length + (plan.tag ? 1 : 0) + (plan.portrait ? 1 : 0);
            expect(named).toBeLessThanOrEqual(GALAXY_LABEL_LIMIT);
          });
        }
      });
    }
  }

  it('names every constellation and the chosen star on a desktop', () => {
    const archive = realArchive();
    for (const lang of LANGS) {
      everyPlan(archive, STAGES[0], lang, (plan, _frame, focus) => {
        if (focus.kind !== 'sky') return;
        expect(plan.families).toHaveLength(archive.families.length);
        expect(plan.tag).not.toBeNull();
      });
    }
  });

  it('names neighbours around a chosen star on every screen', () => {
    const archive = realArchive();
    for (const stage of STAGES) {
      const counts: number[] = [];
      everyPlan(archive, stage, 'en', (plan, _frame, focus) => {
        if (focus.kind === 'star') counts.push(plan.names.length);
      });
      const average = counts.reduce((sum, count) => sum + count, 0) / counts.length;
      expect(average).toBeGreaterThan(stage.width >= 880 ? 5 : 2);
    }
  });
});

describe('the stage', () => {
  it('puts the text beside the sky on wide screens and on the other side in Hebrew', () => {
    const english = planStageFrame({ width: 1216, height: 505, band: 0, years: 12, families: 7, rtl: false });
    const hebrew = planStageFrame({ width: 1216, height: 505, band: 0, years: 12, families: 7, rtl: true });
    expect(english.text.left).toBeLessThan(english.sky.left);
    expect(hebrew.text.left).toBeGreaterThan(hebrew.sky.left + hebrew.sky.width - 1);
    expect(hebrew.sky.left + hebrew.sky.width).toBeLessThanOrEqual(hebrew.text.left);
  });

  it('gives a phone a sky wider than its screen that stops at both ends', () => {
    const phone = planStageFrame({ width: 390, height: 560, band: 100, years: 12, families: 7, rtl: false });
    expect(phone.dome.width).toBeGreaterThan(phone.sky.width * 1.8);
    expect(clampSkyTurn(-500, phone)).toBe(195);
    expect(clampSkyTurn(5000, phone)).toBe(phone.dome.width - 195);
    expect(phone.keyWidth).toBeGreaterThan(24);
  });
});

describe('the horizon', () => {
  const archive = realArchive();
  const frame = planStageFrame({ width: 1216, height: 505, band: 0, years: archive.eras.length, families: 7, rtl: false });
  const city = planSkyline(archive.eras, frame);

  it('stands one district over each year key', () => {
    expect(city.map(district => district.year)).toEqual(archive.eras.map(era => era.year));
    city.forEach((district, index) => {
      expect(district.left).toBeCloseTo(frame.keys.left + index * frame.keyWidth, 6);
      for (const tower of district.towers) {
        expect(tower.left).toBeGreaterThanOrEqual(district.left - 0.01);
        expect(tower.left + tower.width).toBeLessThanOrEqual(district.left + district.width + 0.01);
      }
    });
  });

  it('makes the tallest tower follow the plays of the year', () => {
    const byPlays = [...archive.eras.keys()].sort((a, b) => archive.eras[a].plays - archive.eras[b].plays);
    const byHeight = [...archive.eras.keys()].sort((a, b) => city[b].peak.y - city[a].peak.y);
    expect(byHeight).toEqual(byPlays);
    for (const district of city) {
      const tallest = Math.max(...district.towers.map(tower => tower.height));
      expect(frame.horizon - district.peak.y).toBeCloseTo(tallest, 6);
      expect(tallest).toBeLessThanOrEqual(frame.skyline + 0.01);
    }
  });
});
