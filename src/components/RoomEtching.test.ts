import { describe,it,expect } from 'vitest';
import { etchings } from './RoomEtching';
import { CURRENT_MUSEUM_ROOM_IDS } from './shell/museumNavigation';
describe('Chapter etchings', () => {
  it('uses a distinct engraving for every navigable room', () => {
    expect(Object.keys(etchings).sort()).toEqual([...CURRENT_MUSEUM_ROOM_IDS].sort());
    expect(new Set(Object.values(etchings)).size).toBe(CURRENT_MUSEUM_ROOM_IDS.length);
  });
});
