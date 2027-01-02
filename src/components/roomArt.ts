import type { MuseumVisualId } from './museumVisualIdentity';

/**
 * The opening picture of every room and its small crystal emblem.
 *
 * Pictures live in `public/visuals/rooms` as four files per room:
 * `<id>-1920.avif`, `<id>-960.avif` and the same two in WebP. To switch a room
 * on, copy its files and add the id to ROOMS_WITH_ART in the same commit;
 * `roomArt.test.ts` fails when the list and the folder disagree, so a visitor
 * never requests a picture that is not there.
 */

/** Every room that can open with a picture. The landing page paints its own scene. */
export type RoomArtId = Exclude<MuseumVisualId, 'hero'>;

/** Where the subject sits, in percent of the picture's width and height. */
export interface RoomArtFocus {
  readonly x: number;
  readonly y: number;
}

export interface RoomArt {
  readonly avif: string;
  readonly webp: string;
  /** For a browser that reads neither `srcset` nor `sizes`. */
  readonly src: string;
  readonly sizes: string;
  readonly width: number;
  readonly height: number;
  readonly focus: RoomArtFocus;
}

export const ROOM_ART_WIDTHS = [960, 1920] as const;
export const ROOM_ART_FORMATS = ['avif', 'webp'] as const;

/**
 * A phone shows about two fifths of the width of a 21:9 picture and a desktop
 * band about three quarters of its height. These points decide what survives
 * both crops. The picture is mirrored for Hebrew, and the point with it.
 */
const ROOM_ART_FOCUS: Readonly<Record<RoomArtId, RoomArtFocus>> = {
  dashboard: { x: 68, y: 60 },
  aiassistant: { x: 65, y: 50 },
  eras: { x: 74, y: 45 },
  top: { x: 65, y: 42 },
  timecapsule: { x: 70, y: 50 },
  onthisday: { x: 70, y: 49 },
  personality: { x: 64, y: 50 },
  emotions: { x: 62, y: 55 },
  cultural: { x: 69, y: 50 },
  inner: { x: 68, y: 38 },
  artist: { x: 68, y: 45 },
  obsessions: { x: 69, y: 50 },
  insights: { x: 68, y: 50 },
  achievements: { x: 67, y: 45 },
  wrapped: { x: 68, y: 48 },
  pulse: { x: 69, y: 38 },
  compare: { x: 68, y: 45 },
  museums: { x: 70, y: 50 },
  platforms: { x: 70, y: 50 },
  quality: { x: 67, y: 55 },
  statsdeep: { x: 68, y: 50 },
  report: { x: 66, y: 50 },
  upload: { x: 66, y: 60 },
  share: { x: 68, y: 42 },
  audio: { x: 66, y: 50 },
};

export const ROOM_ART_IDS = Object.freeze(Object.keys(ROOM_ART_FOCUS) as RoomArtId[]);

/** Rooms whose four files are in `public/visuals/rooms`. */
export const ROOMS_WITH_ART: readonly RoomArtId[] = [
  'achievements',
  'aiassistant',
  'artist',
  'audio',
  'compare',
  'cultural',
  'dashboard',
  'emotions',
  'eras',
  'inner',
  'insights',
  'museums',
  'obsessions',
  'onthisday',
  'personality',
  'platforms',
  'pulse',
  'quality',
  'report',
  'share',
  'statsdeep',
  'top',
  'upload',
  'wrapped',
];

/**
 * The picture bleeds from the sidebar to the edge of the window. Phones crop it
 * to its subject, so they are offered the small file unless their screen is
 * dense enough to show the difference.
 */
const ROOM_ART_SIZES = '(max-width: 47.9375rem) 30rem, (max-width: 84.9375rem) calc(100vw - 5rem), calc(100vw - 14rem)';

const publicFile = (path: string) => `${import.meta.env.BASE_URL}visuals/${path}`;

export function isRoomArtId(id: string): id is RoomArtId {
  return Object.hasOwn(ROOM_ART_FOCUS, id);
}

export function roomArtFor(id: string): RoomArt | null {
  if (!isRoomArtId(id) || !ROOMS_WITH_ART.includes(id)) return null;
  const srcSet = (format: (typeof ROOM_ART_FORMATS)[number]) => ROOM_ART_WIDTHS
    .map(width => `${publicFile(`rooms/${id}-${width}.${format}`)} ${width}w`)
    .join(', ');

  return {
    avif: srcSet('avif'),
    webp: srcSet('webp'),
    src: publicFile(`rooms/${id}-1920.webp`),
    sizes: ROOM_ART_SIZES,
    width: 1920,
    height: 823,
    focus: ROOM_ART_FOCUS[id],
  };
}

export function roomArtFocus(id: string): RoomArtFocus {
  return isRoomArtId(id) ? ROOM_ART_FOCUS[id] : ROOM_ART_FOCUS.dashboard;
}

/** Side of the stored emblem files, in pixels: four times the 56 px mark beside a room title. */
export const ROOM_EMBLEM_PIXELS = 224;

export function roomEmblemFor(id: string): { readonly studio: string; readonly avif: string; readonly webp: string } | null {
  if (!isRoomArtId(id)) return null;
  return { studio: publicFile(`studio/${id}.svg`), avif: publicFile(`emblems/${id}.avif`), webp: publicFile(`emblems/${id}.webp`) };
}
