import React from 'react';
import { existsSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ROOM_ART_IDS, ROOMS_WITH_ART, roomArtFor, roomEmblemFor } from './roomArt';
import { RoomCrystal, RoomPanorama } from './RoomDecor';

afterEach(cleanup);

it.each(ROOM_ART_IDS)('has both emblem codecs and only advertises complete scene sets: %s', room => {
  const icon = roomEmblemFor(room);
  for (const ext of ['avif', 'webp'] as const) {
    expect(icon?.[ext]).toContain('/visuals/emblems/' + room + '.' + ext);
    expect(existsSync('public/visuals/emblems/' + room + '.' + ext)).toBe(true);
    for (const width of [960, 1920]) {
      const file = 'visuals/rooms/' + room + '-' + width + '.' + ext;
      const present = existsSync('public/' + file);
      expect(present).toBe(ROOMS_WITH_ART.includes(room));
      if (present) expect(roomArtFor(room)?.[ext]).toContain(file + ' ' + width + 'w');
      else expect(roomArtFor(room)).toBeNull();
    }
  }
});

it('retains the original mark on image failure and drops only the decorative background', () => {
  const { container } = render(<><RoomCrystal room="dashboard" fallback="D" /><RoomPanorama room="dashboard" /></>);
  expect(container.querySelectorAll('picture')).toHaveLength(2);
  for (const img of container.querySelectorAll('img')) {
    Object.defineProperty(img, 'currentSrc', { value: 'https://example.invalid/sample.avif' });
    fireEvent.error(img);
  }
  expect(container.querySelectorAll('source')).toHaveLength(0);
  expect(container.querySelectorAll('img')).toHaveLength(2);
  for (const img of container.querySelectorAll('img')) fireEvent.error(img);
  expect(container.querySelectorAll('picture')).toHaveLength(0);
  expect(container.textContent).toBe('D');
});

it.each(['hero', 'constructor', '__proto__', '../bad'])('does not request unknown art: %s', room => {
  const { container } = render(<><RoomCrystal room={room} fallback="D" /><RoomPanorama room={room} /></>);
  expect(container.querySelector('img')).toBeNull();
  expect(container.textContent).toBe('D');
});
