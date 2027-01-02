/**
 * Names of the rooms that open with a long introduction.
 *
 * The shared strings carry only this short reference. The texts live in
 * `deepNarratives.ts`, which loads with the rooms and never with the cover.
 */
export const NARRATIVE_ROOMS = [
  'dashboard',
  'eras',
  'top',
  'personality',
  'emotions',
  'obsessions',
  'cultural',
  'inner',
  'artist',
  'insights',
  'compare',
  'platforms',
  'statsdeep',
  'achievements',
  'timeCapsule',
  'wrapped',
  'pulse',
  'report',
  'upload',
  'dataQuality',
] as const;

export type NarrativeRoom = (typeof NARRATIVE_ROOMS)[number];

export interface NarrativeReference {
  readonly narrative: NarrativeRoom;
}

export const NARRATIVE_REFERENCES = Object.fromEntries(
  NARRATIVE_ROOMS.map(room => [room, { narrative: room }]),
) as Readonly<Record<NarrativeRoom, NarrativeReference>>;
