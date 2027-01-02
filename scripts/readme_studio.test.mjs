import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { studioArt, studioNames } from './generate_readme_studio.mjs';

const readme = readFileSync('README.md', 'utf8').replaceAll('\r\n', '\n');
const files = new Map(studioArt().map(({ name, image }) => [name, image]));
const src = './assets/readme/studio/';

describe('README studio chapters', () => {
  it.each(studioNames)('%s pairs one moving illustration with one static twin', (name) => {
    const still = name + '-still.svg';
    const live = name + '.svg';
    expect(readme.split(src + live)).toHaveLength(2);
    expect(readme).toContain(
      [
        '<picture>',
        '  <source media="(prefers-reduced-motion: reduce)" srcset="' + src + still + '">',
        '  <img src="' + src + live + '" width="100%" alt="',
      ].join('\n'),
    );
    for (const file of [live, still]) {
      const svg = readFileSync(src + file, 'utf8').replaceAll('\r\n', '\n');
      expect(svg).toBe(files.get(file));
      expect(svg.length).toBeLessThan(20_000);
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(doc.querySelector('parsererror,script,foreignObject,image')).toBeNull();
      expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 1000 236');
      expect(doc.querySelector('title').textContent).toContain('Nova Music Lab');
      for (const use of doc.querySelectorAll('use')) {
        const id = use.getAttribute('href');
        expect(id.startsWith('#')).toBe(true);
        expect(doc.getElementById(id.slice(1))).not.toBeNull();
      }
      for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) {
        expect(doc.getElementById(match[1])).not.toBeNull();
      }
    }
    expect(files.get(live)).toContain('prefers-reduced-motion:reduce');
    expect(files.get(live)).toContain('@keyframes');
    expect(files.get(still)).not.toMatch(/<style|animation:|<animate/);
  });
});
