import { describe, expect, it } from 'vitest';
import {
  cometPose,
  describeGalaxyPosition,
  flyGalaxyCamera,
  frameGalaxyFamily,
  frameGalaxyStar,
  galaxyFigureSize,
  layoutGalaxy,
  layoutGalaxyLabels,
  nearestGalaxyStars,
  projectGalaxyPoint,
  readGalaxyArchive,
  rectsOverlap,
  sampleGalaxyPath,
  sanitizeGalaxyArtists,
  starAtPoint,
  starInDirection,
  type GalaxyArtistInput,
  type GalaxyEraInput,
  type GalaxyLabelInput,
} from './emotionalGalaxy';

const MOODS = ['futurismo', 'rebeldia', 'calma', 'dopamina', 'romanticismo', 'energia', 'melancolia', 'nostalgia'];

function artist(name: string, plays: number, extra: Partial<GalaxyArtistInput> = {}): GalaxyArtistInput {
  return { name, plays, genre: 'Synthwave', moodKey: 'futurismo', color: '#7209b7', valence: 0.5, energy: 0.5, ...extra };
}

/** A hundred artists spread unevenly over every family, like a real archive. */
function crowd(count = 100): GalaxyArtistInput[] {
  return Array.from({ length: count }, (_, index) => artist(`Artist ${index}`, 2600 - index * 24, {
    moodKey: MOODS[Math.floor(Math.sqrt((index * 29) % 64))],
    valence: ((index * 37) % 100) / 100,
    energy: ((index * 53) % 100) / 100,
  }));
}

const era = (year: number, top_artist: string, plays = 1000): GalaxyEraInput => ({ year, plays, top_artist, top_track: `Track ${year}` });

describe('reading an archive as a sky', () => {
  it('cleans unusable rows and merges repeated names', () => {
    const clean = sanitizeGalaxyArtists([
      artist('Echo', 10), artist(' echo ', 40), artist('', 90), artist('Silent', 0),
      artist('Broken', Number.NaN), artist('Loud', 500, { valence: 4, energy: -2 }),
    ], 10);
    expect(clean.map(item => [item.name, item.plays])).toEqual([['Loud', 500], ['echo', 40]]);
    expect(clean[0]).toMatchObject({ valence: 1, energy: 0 });
  });

  it('ranks stars by plays and groups them by family', () => {
    const archive = readGalaxyArchive([
      artist('A', 100), artist('B', 400, { moodKey: 'calma' }), artist('C', 50), artist('D', 25, { moodKey: 'calma' }),
    ], []);
    expect(archive.stars.map(star => [star.name, star.rank, star.familyRank, star.familyCount])).toEqual([
      ['B', 1, 1, 2], ['A', 2, 1, 2], ['C', 3, 2, 2], ['D', 4, 2, 2],
    ]);
    expect(archive.families.map(family => [family.moodKey, family.plays])).toEqual([['calma', 425], ['futurismo', 150]]);
    expect(archive.stars[0].sizeShare).toBe(1);
    expect(archive.stars[3].sizeShare).toBe(0);
  });

  it('reports a year without a star instead of inventing one', () => {
    const archive = readGalaxyArchive([artist('A', 100)], [era(2021, 'Nobody', 50), era(2020, 'a', 200)]);
    expect(archive.eras.map(stop => [stop.year, stop.starId, stop.playsShare])).toEqual([[2020, 'star-0', 1], [2021, null, 0.25]]);
    expect(archive.placedEras).toBe(1);
  });

  it('describes a position with words that leave room for the middle', () => {
    expect(describeGalaxyPosition(0.3, 0.9)).toEqual({ brightness: 'dark', intensity: 'intense' });
    expect(describeGalaxyPosition(0.5, 0.5)).toEqual({ brightness: 'balanced', intensity: 'moderate' });
    expect(describeGalaxyPosition(0.8, 0.1)).toEqual({ brightness: 'bright', intensity: 'calm' });
    expect(describeGalaxyPosition(Number.NaN, Number.NaN)).toEqual({ brightness: 'balanced', intensity: 'moderate' });
  });
});

describe('laying the sky out', () => {
  const archive = readGalaxyArchive(crowd(), []);

  it('is deterministic and keeps every artist inside the sky', () => {
    for (const [width, height] of [[848, 359], [1300, 520], [820, 330], [904, 300], [358, 330]]) {
      const layout = layoutGalaxy(archive, width, height);
      expect(layout).toEqual(layoutGalaxy(archive, width, height));
      expect(layout.stars).toHaveLength(100);
      for (const star of layout.stars) {
        expect(star.x).toBeGreaterThanOrEqual(0);
        expect(star.x).toBeLessThanOrEqual(width);
        expect(star.y).toBeGreaterThanOrEqual(0);
        expect(star.y).toBeLessThanOrEqual(height);
      }
    }
  });

  it('never draws one star on top of another', () => {
    const { stars } = layoutGalaxy(archive, 848, 359);
    for (let i = 0; i < stars.length; i += 1) {
      for (let j = i + 1; j < stars.length; j += 1) {
        expect(Math.hypot(stars[i].x - stars[j].x, stars[i].y - stars[j].y)).toBeGreaterThan(stars[i].radius + stars[j].radius);
      }
    }
  });

  it('keeps the drawn figures apart', () => {
    for (const [width, height] of [[848, 359], [1300, 520], [820, 330]]) {
      const { constellations } = layoutGalaxy(archive, width, height);
      expect(constellations).toHaveLength(MOODS.length);
      for (let i = 0; i < constellations.length; i += 1) {
        for (let j = i + 1; j < constellations.length; j += 1) {
          expect(rectsOverlap(constellations[i].figure, constellations[j].figure)).toBe(false);
        }
      }
    }
  });

  it('gives the corners of a figure to the most played artists of the family', () => {
    const { stars } = layoutGalaxy(archive, 1000, 420);
    for (const star of stars) {
      expect(star.onFigure).toBe(star.familyRank <= galaxyFigureSize(star.moodKey));
    }
  });

  it('hangs intense families higher and brighter families further right', () => {
    const pair = readGalaxyArchive([
      artist('Storm', 90, { moodKey: 'rebeldia', energy: 0.95, valence: 0.2 }),
      artist('Blaze', 80, { moodKey: 'energia', energy: 0.9, valence: 0.9 }),
      artist('Lake', 70, { moodKey: 'calma', energy: 0.1, valence: 0.3 }),
      artist('Dawn', 60, { moodKey: 'dopamina', energy: 0.2, valence: 0.8 }),
    ], []);
    const { constellations } = layoutGalaxy(pair, 560, 420);
    const at = (key: string) => constellations.find(item => item.moodKey === key)!.centre;
    expect(at('rebeldia').y).toBeLessThan(at('calma').y);
    expect(at('energia').y).toBeLessThan(at('dopamina').y);
    expect(at('rebeldia').x).toBeLessThan(at('energia').x);
    expect(at('calma').x).toBeLessThan(at('dopamina').x);
  });

  it('looks intentional with one artist and survives an empty archive', () => {
    const single = layoutGalaxy(readGalaxyArchive([artist('Only', 12, { moodKey: 'melancolia' })], []), 800, 360);
    expect(single.stars).toHaveLength(1);
    expect(single.stars[0].onFigure).toBe(true);
    expect(single.constellations[0].lines.length).toBeGreaterThan(5);
    expect(Math.abs(single.constellations[0].centre.x - 400)).toBeLessThan(160);
    expect(layoutGalaxy(readGalaxyArchive([], []), 800, 360)).toMatchObject({ stars: [], constellations: [] });
  });

  it('draws a family it has no figure for', () => {
    const layout = layoutGalaxy(readGalaxyArchive([artist('New', 5, { moodKey: 'desconocida' })], []), 500, 300);
    expect(layout.constellations[0].lines.length).toBeGreaterThan(0);
  });
});

describe('moving between stars', () => {
  const { stars } = layoutGalaxy(readGalaxyArchive(crowd(), []), 900, 380);

  it('goes to a star that really is in that direction', () => {
    for (const star of stars) {
      const right = starInDirection(stars, star.id, 'right');
      const up = starInDirection(stars, star.id, 'up');
      if (right) expect(right.x).toBeGreaterThan(star.x);
      if (up) expect(up.y).toBeLessThan(star.y);
    }
    expect(starInDirection(stars, 'missing', 'left')).toBeNull();
  });

  it('finds the star under a thumb and nothing in the empty sky', () => {
    const target = stars[20];
    expect(starAtPoint(stars, { x: target.x + 2, y: target.y - 2 }, 22)?.id).toBe(target.id);
    expect(starAtPoint(stars, { x: -400, y: -400 }, 22)).toBeNull();
  });
});

describe('labels', () => {
  const bounds = { left: 0, top: 0, width: 400, height: 220 };
  const label = (id: string, x: number, y: number, extra: Partial<GalaxyLabelInput> = {}): GalaxyLabelInput =>
    ({ id, x, y, reachX: 5, reachY: 5, width: 90, height: 20, ...extra });

  it('never overlaps two labels, a reserved box or a foreign star', () => {
    const labels = Array.from({ length: 30 }, (_, index) => label(`l${index}`, 20 + (index * 61) % 360, 14 + (index * 37) % 190));
    const circles = labels.slice(0, 12).map(item => ({ id: item.id, x: item.x, y: item.y, radius: 3 }));
    const reserved = [{ left: 150, top: 80, width: 110, height: 60 }];
    const boxes = layoutGalaxyLabels(labels, bounds, circles, { reserved });
    expect(boxes.length).toBeGreaterThan(6);
    for (const box of boxes) {
      for (const circle of circles.filter(item => item.id !== box.id)) {
        const nearX = Math.min(Math.max(circle.x, box.left), box.left + box.width);
        const nearY = Math.min(Math.max(circle.y, box.top), box.top + box.height);
        expect(Math.hypot(circle.x - nearX, circle.y - nearY)).toBeGreaterThanOrEqual(circle.radius);
      }
    }
    boxes.forEach((box, index) => {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.left + box.width).toBeLessThanOrEqual(bounds.width);
      expect(box.top + box.height).toBeLessThanOrEqual(bounds.height);
      expect(rectsOverlap(box, reserved[0])).toBe(false);
      for (const other of boxes.slice(index + 1)) expect(rectsOverlap(box, other)).toBe(false);
    });
  });

  it('places a forced label before the others', () => {
    const boxes = layoutGalaxyLabels([label('a', 100, 100), label('b', 102, 100, { forced: true })], bounds);
    expect(boxes[0]).toMatchObject({ id: 'b', side: 'end' });
  });

  it('never names more than it was asked to', () => {
    const many = Array.from({ length: 20 }, (_, index) => label(`l${index}`, 30 + index * 18, 40 + (index % 5) * 34, { width: 20 }));
    expect(layoutGalaxyLabels(many, bounds, [], { limit: 9 })).toHaveLength(9);
  });

  it('moves a forced label further out before giving up', () => {
    const wall = { left: 190, top: 60, width: 120, height: 84 };
    const [box] = layoutGalaxyLabels([label('a', 200, 100, { forced: true })], bounds, [], { reserved: [wall] });
    expect(box.id).toBe('a');
    expect(rectsOverlap(box, wall)).toBe(false);
  });

  it('respects the sides it is given and leaves out what does not fit', () => {
    expect(layoutGalaxyLabels([label('a', 200, 100, { sides: ['below'] })], bounds)[0]).toMatchObject({ side: 'below', top: 110 });
    expect(layoutGalaxyLabels([label('a', 200, 215, { sides: ['below'] })], bounds)).toEqual([]);
  });
});

describe('the camera', () => {
  const layout = layoutGalaxy(readGalaxyArchive(crowd(), []), 900, 320);
  const centre = { x: 500, y: 160 };
  const overview = { x: 450, y: 160, zoom: 1, part: 0 };

  it('shows the sky as it was laid out when nothing is selected', () => {
    expect(projectGalaxyPoint({ x: 450, y: 160 }, overview, centre)).toEqual(centre);
    expect(projectGalaxyPoint({ x: 430, y: 200 }, overview, centre)).toEqual({ x: 480, y: 200 });
  });

  it('keeps the chosen star in the middle and moves the others aside', () => {
    const camera = { x: 300, y: 100, zoom: 2, part: 90 };
    expect(projectGalaxyPoint({ x: 300, y: 100 }, camera, centre)).toEqual(centre);
    const right = projectGalaxyPoint({ x: 301, y: 120 }, camera, centre);
    const left = projectGalaxyPoint({ x: 290, y: 120 }, camera, centre);
    expect(right.x).toBeGreaterThanOrEqual(centre.x + 90);
    expect(left.x).toBeLessThanOrEqual(centre.x - 90);
    expect(right.y).toBe(200);
  });

  it('flies from one place to another without ever leaving the two ends open', () => {
    const to = { x: 120, y: 60, zoom: 2.6, part: 80 };
    expect(flyGalaxyCamera(overview, to, 0)).toEqual(overview);
    expect(flyGalaxyCamera(overview, to, 1)).toEqual(to);
    expect(flyGalaxyCamera(overview, to, Number.NaN)).toEqual(to);
    let previous = overview.x;
    for (let t = 0.05; t < 1; t += 0.05) {
      const camera = flyGalaxyCamera(overview, to, t);
      expect(camera.x).toBeLessThanOrEqual(previous);
      expect(camera.zoom).toBeGreaterThan(0.7);
      previous = camera.x;
    }
  });

  it('finds the nearest stars in order', () => {
    const near = nearestGalaxyStars(layout.stars, 'star-0', 6);
    const origin = layout.stars[0];
    const away = near.map(star => Math.hypot(star.x - origin.x, star.y - origin.y));
    expect(near).toHaveLength(6);
    expect(near.map(star => star.id)).not.toContain('star-0');
    expect([...away].sort((a, b) => a - b)).toEqual(away);
    expect(nearestGalaxyStars(layout.stars, 'missing', 6)).toEqual([]);
  });

  it('comes as close as it can while the six neighbours stay in view', () => {
    const view = { width: 880, height: 310 };
    for (const star of layout.stars) {
      const camera = frameGalaxyStar(layout.stars, star.id, view, 90)!;
      expect(camera.zoom).toBeGreaterThan(1);
      for (const other of nearestGalaxyStars(layout.stars, star.id, 6)) {
        const point = projectGalaxyPoint(other, camera, { x: 0, y: 0 });
        expect(Math.abs(point.x)).toBeLessThan(view.width / 2);
        expect(Math.abs(point.y)).toBeLessThan(view.height / 2);
      }
    }
    expect(frameGalaxyStar(layout.stars, 'missing', view, 90)).toBeNull();
  });

  it('fills the view with one constellation', () => {
    for (const constellation of layout.constellations) {
      const camera = frameGalaxyFamily(constellation, { width: 880, height: 310 });
      expect(constellation.figure.width * camera.zoom).toBeLessThan(880);
      expect(constellation.figure.height * camera.zoom).toBeLessThan(310);
      expect(camera.zoom).toBeGreaterThan(1);
    }
  });
});

describe('the comet', () => {
  const archive = readGalaxyArchive(crowd(), [
    era(2019, 'Artist 3'), era(2020, 'Nobody here'), era(2021, 'Artist 40'), era(2022, 'Artist 40'), era(2023, 'Artist 9'),
  ]);
  const { stars } = layoutGalaxy(archive, 900, 380);
  const starOf = (index: number) => stars.find(star => star.id === archive.eras[index].starId)!;

  it('stands on the star that led each year', () => {
    for (const index of [0, 2, 3, 4]) {
      const pose = cometPose(archive.eras, stars, index)!;
      expect(pose.x).toBeCloseTo(starOf(index).x, 5);
      expect(pose.y).toBeCloseTo(starOf(index).y, 5);
      expect(pose.presence).toBe(1);
    }
  });

  it('fades while it passes a year without a star', () => {
    const passing = cometPose(archive.eras, stars, 1)!;
    expect(passing.presence).toBeLessThan(0.5);
  });

  it('enters from outside its first star and ends on the last one', () => {
    const before = cometPose(archive.eras, stars, -1)!;
    expect(Math.hypot(before.x - starOf(0).x, before.y - starOf(0).y)).toBeGreaterThan(150);
    const after = cometPose(archive.eras, stars, 99)!;
    expect(after.x).toBeCloseTo(starOf(4).x, 5);
  });

  it('does not exist when no year has a star', () => {
    expect(cometPose([{ year: 2020, plays: 1, topArtist: 'x', topTrack: '', playsShare: 1, starId: null }], stars, 0)).toBeNull();
    expect(cometPose([], stars, 0)).toBeNull();
  });

  it('samples a path through its points', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 20, y: 0 }];
    const path = sampleGalaxyPath(points, 2);
    expect(path[0]).toEqual({ x: 0, y: 0 });
    expect(path[path.length - 1].x).toBeCloseTo(20, 6);
    const half = sampleGalaxyPath(points, 0.5);
    expect(half[half.length - 1].x).toBeGreaterThan(2);
    expect(half[half.length - 1].x).toBeLessThan(8);
    expect(sampleGalaxyPath([], 1)).toEqual([]);
    expect(sampleGalaxyPath([{ x: 1, y: 2 }], 5)).toEqual([{ x: 1, y: 2 }]);
  });
});
