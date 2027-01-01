/** One thing a shelf can hold. Only `id`, `title`, `artist` and `kind` are required. */
export interface ShelfRecord {
  /** Stable identity inside one shelf. */
  id: string;
  title: string;
  artist: string;
  kind: 'album' | 'track';
  /** A documented release year, or the short date line a room wants beside the artist. */
  when?: string | null;
  /** How many times it was played in the archive on screen. */
  plays?: number | null;
  /** Unit for `plays` when the room counts something narrower, e.g. "times in one day". */
  playsUnit?: string | null;
  /** Skips the bundled artwork maps when the host already has the picture. */
  coverUrl?: string | null;
}

/** Three tones read from a cover: two lamps and the shadow they leave. Always sRGB hex. */
export interface RecordPalette {
  key: string;
  fill: string;
  deep: string;
}
