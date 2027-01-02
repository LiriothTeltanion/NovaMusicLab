import { mediaImage } from '../mediaPolicy';
/*
 * ArtistRecord: a slowly turning record with the artist's photo in its centre.
 *
 *   <ArtistRecord name="Deafheaven" size={96} />
 *
 * - There is always a face. The photo given by the host is tried first, then
 *   every bundled one. If none loads, the record keeps its coloured label with
 *   the full name on it: never initials, never an empty circle.
 * - It turns on its own and rests when it leaves the screen, when the tab is
 *   hidden, in Calm and Static modes and with reduced motion. At rest the photo
 *   stands upright.
 * - `size` is the widest it gets; it picks the file to load. The record itself
 *   fills its box, so a host may resize it from its own stylesheet.
 * - Above 160 px only Wikimedia Commons photos are picked from the bundle,
 *   because those have an author and a licence to show. `onPhoto` tells the
 *   host which photo is on screen, so the credit can follow it.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { useContinuousMotion } from '../../hooks/useContinuousMotion';
import { useImageLoadTimeout } from '../../hooks/useImageLoadTimeout';
import { optimizeRemoteImageUrl } from '../../utils/remoteImage';
import { getArtistPrimaryImageCandidate } from '../ArtistAvatar';
import { useArtistPhotoMap } from '../artistPhotoMap';
import { fitName, labelColours } from './recordLabel';
import './artistRecord.css';
import { localPortraitFor } from '../localPortraits';

export interface ArtistRecordPhoto {
  url: string;
  /** Provider as the bundle names it, or `host` for a photo passed in `photoUrl`. */
  source: string;
}

export interface ArtistRecordProps {
  /** Artist as the archive spells it. */
  name: string;
  /** Widest side in CSS pixels. Default 96. */
  size?: number;
  /** A photo the host has already chosen. */
  photoUrl?: string | null;
  /** `false` keeps the record still everywhere. */
  turning?: boolean;
  /** Turns in Calm mode too. Reduced motion and Static always win. */
  turnsInCalm?: boolean;
  /** Keeps the photo upright and turns only the record around it. */
  uprightPhoto?: boolean;
  /** Seconds for one turn. Default 18. */
  secondsPerTurn?: number;
  /** Loads the photo at once. For the first screen of a page. */
  priority?: boolean;
  /** The text beside it already names the artist. */
  decorative?: boolean;
  /** Receives the photo on screen, or `null` while the label with the name is shown. */
  onPhoto?: (photo: ArtistRecordPhoto | null) => void;
  className?: string;
}

/** Larger than this, a photo needs an author, a licence and a source. */
const LARGE = 160;
/** Share of the record that the coloured label takes, and the smallest text worth printing. */
const LABEL_SHARE = 0.74;
const SMALLEST_TEXT = 10;

const isOpenPhoto = (source: string) => source === 'host' || source === 'wikimedia' || source === 'wikipedia';

/** True while the nearest motion scope is in Calm mode. */
function useCalmScope(target: RefObject<Element | null>): boolean {
  const [calm, setCalm] = useState(false);
  useLayoutEffect(() => {
    const scope = target.current?.closest<HTMLElement>('[data-motion]');
    if (!scope) return undefined;
    const read = () => setCalm(scope.dataset.motion === 'calm');
    const observer = new MutationObserver(read);
    observer.observe(scope, { attributes: true, attributeFilter: ['data-motion'] });
    read();
    return () => observer.disconnect();
  }, [target]);
  return calm;
}

/** Walks through the photos of one artist until one of them really loads. */
function useArtistPhoto(name: string, size: number, photoUrl: string | null | undefined) {
  // The long tail of portraits arrives apart from the room; look again then.
  useArtistPhotoMap();
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const [gallery, setGallery] = useState<readonly ArtistRecordPhoto[] | null>(null);

  const primary = getArtistPrimaryImageCandidate(name);
  const photos: ArtistRecordPhoto[] = [
    ...(photoUrl ? [{ url: photoUrl, source: 'host' }] : []),
    ...(primary ? [primary] : []),
    ...(gallery ?? []),
  ].filter(photo => size <= LARGE || isOpenPhoto(photo.source));
  const current = photos
    .flatMap(photo => {
      const optimized = optimizeRemoteImageUrl(photo.url, size);
      const small = optimizeRemoteImageUrl(photo.url, 96);
      return [
        { src: localPortraitFor(optimized) ?? localPortraitFor(small), photo },
        { src: mediaImage(optimized, size), photo },
        { src: mediaImage(photo.url, size), photo },
      ];
    })
    .find(candidate => candidate.src && !failed.has(candidate.src)) ?? null;

  const needsGallery = !current && gallery === null;
  useEffect(() => {
    if (!needsGallery) return undefined;
    let wanted = true;
    void import('../../utils/artistGallery')
      .then(module => { if (wanted) setGallery(module.getArtistGallery(name)); })
      .catch(() => { if (wanted) setGallery([]); });
    return () => { wanted = false; };
  }, [name, needsGallery]);

  const src = current?.src ?? null;
  const skip = useCallback(() => {
    if (src) setFailed(previous => new Set(previous).add(src));
  }, [src]);

  return { src, photo: current?.photo ?? null, skip };
}

function TurningRecord({
  name,
  size = 96,
  photoUrl,
  turning = true,
  turnsInCalm = false,
  uprightPhoto = false,
  secondsPerTurn = 18,
  priority = false,
  decorative = false,
  onPhoto,
  className = '',
}: ArtistRecordProps) {
  const root = useRef<HTMLSpanElement>(null);
  const onScreen = useContinuousMotion(root);
  const calm = useCalmScope(root);
  const { src, photo, skip } = useArtistPhoto(name, size, photoUrl);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loaded = Boolean(src) && loadedSrc === src;
  useImageLoadTimeout(Boolean(src) && !loaded, src ?? '', skip);

  const shownUrl = loaded && photo ? photo.url : null;
  const shownSource = loaded && photo ? photo.source : null;
  const report = useRef(onPhoto);
  useEffect(() => { report.current = onPhoto; }, [onPhoto]);
  useEffect(() => {
    report.current?.(shownUrl && shownSource ? { url: shownUrl, source: shownSource } : null);
  }, [shownSource, shownUrl]);

  const label = labelColours(name);
  const fitted = fitName(name);
  const printed = fitted.size * LABEL_SHARE * size >= SMALLEST_TEXT;
  const turn = !turning || (calm && !turnsInCalm) ? undefined : onScreen ? 'turning' : 'paused';

  const picture = src ? (
    <span className="artist-record__photo">
      <img
        key={src}
        src={src}
        alt={decorative || !loaded ? '' : name}
        width={size}
        height={size}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoadedSrc(src)}
        onError={skip}
      />
    </span>
  ) : null;

  return (
    <span
      ref={root}
      className={`artist-record ${className}`.trim()}
      data-face={loaded ? 'photo' : 'label'}
      data-turn={turn}
      title={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      style={{
        '--artist-record-size': `${size}px`,
        '--artist-record-turn': `${secondsPerTurn}s`,
        '--artist-record-paper': label.paper,
        '--artist-record-ink': label.ink,
        '--artist-record-text': `${(fitted.size * LABEL_SHARE * 100).toFixed(2)}cqi`,
      } as CSSProperties}
    >
      <span className="artist-record__turn">
        <span className="artist-record__label" />
        {uprightPhoto ? null : picture}
      </span>
      {/* The name is there to be read, so it stays upright while the record turns under it. */}
      <span
        className="artist-record__name"
        role={decorative || loaded ? undefined : 'img'}
        aria-label={decorative || loaded ? undefined : name}
      >
        {printed ? fitted.lines.map((line, index) => (
          <span key={`${index}-${line}`} dir="auto" aria-hidden="true">{line}</span>
        )) : null}
      </span>
      {uprightPhoto ? picture : null}
      <span className="artist-record__light" />
    </span>
  );
}

export default function ArtistRecord(props: ArtistRecordProps) {
  // Another artist or another chosen photo is another record: start its search afresh.
  return <TurningRecord key={`${props.name}\u001f${props.photoUrl ?? ''}`} {...props} />;
}
