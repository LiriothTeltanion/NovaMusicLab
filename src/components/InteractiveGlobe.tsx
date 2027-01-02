import React, { useEffect, useRef, useState } from 'react';
import { WORLD_MAP_DATA } from '../data/worldMapData';
import { X } from 'lucide-react';
import FlagArt from './FlagArt';
import ArtistAvatar from './ArtistAvatar';
import { useContinuousMotion } from '../hooks/useContinuousMotion';
import { localizeCountryName } from '../utils/localizedDatasetText';
import { directionFor, localeFor, type Lang } from '../utils/i18n';
import './listener/listener.css';
import './listener/dialRoom.css';

interface CountryConfig {
  name: string;
  lat: number;
  lon: number;
  plays: number;
}

interface InteractiveGlobeProps {
  countries: { country: string; plays: number }[];
  selectedCountry: string | null;
  onSelectCountry: (country: string | null) => void;
  lang: Lang;
  topArtists?: { name: string; plays: number; country: string }[];
  /** Draws lines from here. Only for an archive that documents its own roots. */
  homeCountry?: string;
}

const GLOBE_COPY: Record<Lang, {
  plays: string;
  dragHint: string;
  globeLabel: string;
  closeCountry: string;
  topArtists: string;
  noArtists: string;
}> = {
  es: {
    plays: 'reproducciones',
    dragHint: 'Arrastra en cualquier dirección para girar',
    globeLabel: 'Globo interactivo de países de origen',
    closeCountry: 'Cerrar detalles del país',
    topArtists: 'Artistas principales',
    noArtists: 'Sin artistas catalogados',
  },
  en: {
    plays: 'plays',
    dragHint: 'Drag in any direction to spin',
    globeLabel: 'Interactive globe of artist origin countries',
    closeCountry: 'Close country details',
    topArtists: 'Top artists',
    noArtists: 'No cataloged artists',
  },
  he: {
    plays: 'השמעות',
    dragHint: 'גררו לכל כיוון כדי לסובב',
    globeLabel: 'גלובוס אינטראקטיבי של מדינות מוצא האמנים',
    closeCountry: 'סגירת פרטי המדינה',
    topArtists: 'האמנים המובילים',
    noArtists: 'לא נמצאו אמנים מקוטלגים',
  },
};

const COUNTRY_COORDS: Record<string, { lat: number; lon: number }> = {
  // Original top countries
  'United States': { lat: 37, lon: -95 },
  'United Kingdom': { lat: 55, lon: -3 },
  'Sweden': { lat: 60, lon: 15 },
  'Finland': { lat: 62, lon: 26 },
  'Germany': { lat: 51, lon: 9 },
  'France': { lat: 46, lon: 2 },
  'Israel': { lat: 31, lon: 34 },
  'Norway': { lat: 60, lon: 8 },
  'New Zealand': { lat: -41, lon: 174 },
  'Puerto Rico': { lat: 18, lon: -66 },
  'Venezuela': { lat: 8, lon: -66 },
  'Dominican Republic': { lat: 19, lon: -70 },
  // Expanded universal list
  'Canada': { lat: 56, lon: -106 },
  'Spain': { lat: 40, lon: -3 },
  'Brazil': { lat: -14, lon: -51 },
  'Japan': { lat: 36, lon: 138 },
  'Australia': { lat: -25, lon: 133 },
  'Italy': { lat: 41, lon: 12 },
  'Netherlands': { lat: 52, lon: 5 },
  'Mexico': { lat: 23, lon: -102 },
  'Colombia': { lat: 4, lon: -72 },
  'Argentina': { lat: -38, lon: -63 },
  'Switzerland': { lat: 46, lon: 8 },
  'Russia': { lat: 61, lon: 105 },
  'Denmark': { lat: 56, lon: 9 },
  'Belgium': { lat: 50, lon: 4 },
  'Iceland': { lat: 64, lon: -18 },
  'Ireland': { lat: 53, lon: -8 },
  'Chile': { lat: -35, lon: -71 },
  'Portugal': { lat: 39, lon: -8 },
  'Greece': { lat: 39, lon: 22 },
  'Poland': { lat: 52, lon: 19 },
  'Austria': { lat: 47.5, lon: 14.5 },
  'Egypt': { lat: 26, lon: 30 },
  'Romania': { lat: 46, lon: 25 },
  'South Korea': { lat: 36, lon: 128 },
  'South Africa': { lat: -30, lon: 25 },
  'Barbados': { lat: 13.19, lon: -59.54 },
  'India': { lat: 21, lon: 78 },
  'Tunisia': { lat: 34, lon: 9 },
  'Wales': { lat: 52.3, lon: -3.7 },
};

// Dimensions & constants
const size = 300;
const center = size / 2;
const R = 115; // Globe radius
// Starts over the Atlantic, with America and Europe both in view.
const DEFAULT_ROTATION = 0.65;
const DEFAULT_TILT = -0.5;

// Precomputed unit-sphere basis per vertex: a = cosφ·sinθ, b = cosφ·cosθ, c = sinφ.
// sin(θ+rot)/cos(θ+rot) expand into multiply-adds of these, so re-projecting the
// whole world map every animation frame costs zero trig per vertex - the raw
// per-vertex Math.sin/Math.cos version measurably janked lower-end devices,
// since WORLD_MAP_DATA carries thousands of border points.
interface UnitVec { a: number; b: number; c: number }

function toUnitVec(lat: number, lon: number): UnitVec {
  const phi = (lat * Math.PI) / 180;
  const theta = (lon * Math.PI) / 180;
  return {
    a: Math.cos(phi) * Math.sin(theta),
    b: Math.cos(phi) * Math.cos(theta),
    c: Math.sin(phi),
  };
}

const WORLD_MAP_UNIT = WORLD_MAP_DATA.map(country => ({
  id: country.id,
  center: toUnitVec(country.center.lat, country.center.lon),
  polygons: country.polygons.map(poly => poly.map(pt => toUnitVec(pt.lat, pt.lon))),
}));

export default function InteractiveGlobe({
  countries,
  selectedCountry,
  onSelectCountry,
  lang,
  topArtists = [],
  homeCountry,
}: InteractiveGlobeProps) {
  const copy = GLOBE_COPY[lang];
  const locale = localeFor(lang);
  const containerRef = useRef<HTMLDivElement>(null);
  const continuousMotion = useContinuousMotion(containerRef);
  
  // Rotation axes: Y (rotation/yaw) and X (tilt/pitch)
  const [rotation, setRotation] = useState(DEFAULT_ROTATION);
  // A negative tilt looks at the northern half, where most of the lights are.
  const [tilt, setTilt] = useState(DEFAULT_TILT);
  const [isDragging, setIsDragging] = useState(false);
  const [isCentering, setIsCentering] = useState(false);

  const targetRotationRef = useRef(0);
  const targetTiltRef = useRef(DEFAULT_TILT);
  const dragStartX = useRef(0);
  const dragStartY = useRef(0);
  const [hoveredCountry, setHoveredCountry] = useState<CountryConfig | null>(null);

  // Map country play counts to coordinates config
  const mappedCountries: CountryConfig[] = React.useMemo(() => {
    return countries
      .map(c => {
        const coords = COUNTRY_COORDS[c.country];
        if (!coords) return null;
        return {
          name: c.country,
          lat: coords.lat,
          lon: coords.lon,
          plays: c.plays,
        };
      })
      .filter(Boolean) as CountryConfig[];
  }, [countries]);

  // Project spherical lat/lon coordinates to 3D Cartesian coordinates
  const projectPoint = React.useCallback((lat: number, lon: number, radius: number) => {
    const phi = (lat * Math.PI) / 180;
    const theta = (lon * Math.PI) / 180;
    
    // Rotate around Y-axis (Yaw / Longitude)
    const x1 = radius * Math.cos(phi) * Math.sin(theta + rotation);
    const y1 = -radius * Math.sin(phi);
    const z1 = radius * Math.cos(phi) * Math.cos(theta + rotation);
    
    // Rotate around X-axis (Pitch / Latitude tilt)
    const x = x1;
    const y = y1 * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z = y1 * Math.sin(tilt) + z1 * Math.cos(tilt);
    
    return { x, y, z };
  }, [rotation, tilt]);

  // Update target centering angles when selectedCountry changes
  useEffect(() => {
    if (!selectedCountry) {
      setIsCentering(false);
      return;
    }
    const coords = COUNTRY_COORDS[selectedCountry];
    if (coords) {
      // Convert target lat/lon to target angles to bring it to the center front (0, 0, R)
      targetRotationRef.current = -(coords.lon * Math.PI) / 180;
      targetTiltRef.current = -(coords.lat * Math.PI) / 180;
      if (continuousMotion) {
        setIsCentering(true);
      } else {
        // Reduced-motion visitors still get the selected country centered,
        // but without a continuous interpolation loop.
        setRotation(targetRotationRef.current);
        setTilt(targetTiltRef.current);
        setIsCentering(false);
      }
    }
  }, [continuousMotion, selectedCountry]);

  // Latest angles readable from inside the animation loop without listing the
  // state values as effect deps - otherwise the effect tears down and restarts
  // its requestAnimationFrame chain on every single frame.
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  const tiltRef = useRef(tilt);
  tiltRef.current = tilt;

  // Frame tick animation loop
  useEffect(() => {
    if (!continuousMotion || isDragging) return;
    // At rest the globe only turns by itself in the expressive motion mode, and
    // never away from a country someone has just chosen.
    const turnsAtRest = !selectedCountry
      && Boolean(containerRef.current?.parentElement?.closest('[data-motion="expressive"]'));
    if (!isCentering && !turnsAtRest) return;
    let animId: number | null = null;
    let lastFrame = 0;
    const frameInterval = 1000 / 30;

    const tick = (timestamp: number) => {
      const elapsed = lastFrame ? timestamp - lastFrame : frameInterval;
      if (elapsed >= frameInterval) {
        const frameScale = Math.min(elapsed / (1000 / 60), 2);
        const centeringWeight = 1 - Math.pow(1 - 0.075, frameScale);
        lastFrame = timestamp - (elapsed % frameInterval);

        if (isCentering) {
          // Smoothly interpolate (LERP) angles to focus selected country.
          setRotation(r => {
            let diff = targetRotationRef.current - r;
            // Normalize diff to [-PI, PI] for shortest rotation path.
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            if (Math.abs(diff) < 0.005) {
              return targetRotationRef.current;
            }
            return r + diff * centeringWeight;
          });

          setTilt(t => {
            const diff = targetTiltRef.current - t;
            if (Math.abs(diff) < 0.005) {
              return targetTiltRef.current;
            }
            return t + diff * centeringWeight;
          });

          // Release lock if aligned.
          const rotDiff = Math.abs(targetRotationRef.current - rotationRef.current);
          const tiltDiff = Math.abs(targetTiltRef.current - tiltRef.current);
          if (rotDiff < 0.01 && tiltDiff < 0.01) {
            setIsCentering(false);
          }
        } else {
          // Slow idle turn, time-normalized at the 30fps paint cap.
          setRotation(r => r + 0.0028 * frameScale);
        }
      }
      animId = requestAnimationFrame(tick);
    };
    animId = requestAnimationFrame(tick);
    return () => {
      if (animId !== null) cancelAnimationFrame(animId);
    };
  }, [continuousMotion, isDragging, isCentering, selectedCountry]);

  // Drag handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setIsDragging(true);
    setIsCentering(false); // Instantly release auto-centering lock
    dragStartX.current = e.clientX;
    dragStartY.current = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const deltaX = e.clientX - dragStartX.current;
    const deltaY = e.clientY - dragStartY.current;

    setRotation(r => r + deltaX * 0.006);
    // Constrain tilt to prevent flipping over poles.
    setTilt(t => Math.max(-Math.PI / 3, Math.min(Math.PI / 3, t - deltaY * 0.006)));
    dragStartX.current = e.clientX;
    dragStartY.current = e.clientY;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    setIsDragging(false);
  };

  // Latitude grid lines
  const latitudeRings = [];
  for (let lat = -60; lat <= 60; lat += 20) {
    const phi = (lat * Math.PI) / 180;
    const r = R * Math.cos(phi);
    const y = -R * Math.sin(phi);
    latitudeRings.push({ r, y });
  }

  // Longitude grid lines (rotated meridians)
  const longitudeAngles = [0, 30, 60, 90, 120, 150];
  const renderedMeridians = longitudeAngles.map(deg => {
    const angle = (deg * Math.PI) / 180 + rotation;
    const rx = R * Math.sin(angle);
    return { rx, visible: Math.abs(rx) > 1 };
  });

  // Project detailed country borders dynamically. Runs every frame while the
  // globe spins, so it works exclusively on the precomputed WORLD_MAP_UNIT
  // vectors - multiply-adds only, no per-vertex trig (see toUnitVec above).
  const renderedBorders = React.useMemo(() => {
    const sinR = Math.sin(rotation);
    const cosR = Math.cos(rotation);
    const sinT = Math.sin(tilt);
    const cosT = Math.cos(tilt);
    const project = (v: UnitVec) => {
      const x = R * (v.a * cosR + v.b * sinR);
      const z1 = R * (v.b * cosR - v.a * sinR);
      const y1 = -R * v.c;
      return { x, y: y1 * cosT - z1 * sinT, z: y1 * sinT + z1 * cosT };
    };

    const paths: { d: string; isFront: boolean; countryId: string }[] = [];

    WORLD_MAP_UNIT.forEach(country => {
      const centerPt = project(country.center);

      // Skip drawing borders if they are far behind the sphere (back face occlusion)
      if (centerPt.z < -40) return;
      const isFront = centerPt.z >= -10;

      country.polygons.forEach(poly => {
        let pathStr = '';
        let hasVisiblePoints = false;

        for (let i = 0; i < poly.length; i++) {
          const pt = project(poly[i]);
          if (pt.z >= -10) hasVisiblePoints = true;

          if (i === 0) {
            pathStr += `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
          } else {
            pathStr += ` L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
          }
        }

        if (hasVisiblePoints && pathStr) {
          pathStr += ' Z';
          paths.push({
            d: pathStr,
            isFront,
            countryId: country.id,
          });
        }
      });
    });

    return paths;
  }, [rotation, tilt]);

  // Project country dots
  const projectedPoints = React.useMemo(() => {
    return mappedCountries.map(c => {
      const pt = projectPoint(c.lat, c.lon, R);
      return {
        config: c,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        visible: pt.z >= -10,
      };
    }).sort((a, b) => a.z - b.z);
  }, [mappedCountries, projectPoint]);

  // Arcs from the home country to every country on the visible side.
  const dataArcs = React.useMemo(() => {
    const home = homeCountry ? COUNTRY_COORDS[homeCountry] : undefined;
    if (!home) return [];
    const from = projectPoint(home.lat, home.lon, R);
    if (from.z < 0) return [];
    return projectedPoints
      .filter(({ config, z }) => z >= 0 && config.name !== homeCountry)
      .map(({ config, x, y }) => {
        // The midpoint is lifted a quarter above the surface.
        const mid = projectPoint((home.lat + config.lat) / 2, (home.lon + config.lon) / 2, R * 1.25);
        return { countryName: config.name, path: `M ${from.x} ${from.y} Q ${mid.x} ${mid.y} ${x} ${y}` };
      });
  }, [homeCountry, projectPoint, projectedPoints]);

  // Area, not radius, follows the plays; the smallest light stays visible.
  const maxPlays = Math.max(1, ...mappedCountries.map(country => country.plays));
  const lightRadius = (plays: number) => Math.max(2.2, 9 * Math.sqrt(plays / maxPlays));

  // Selected country details
  const countryStats = selectedCountry ? countries.find(c => c.country === selectedCountry) : null;
  const countryTopArtists = React.useMemo(() => {
    if (!selectedCountry) return [];
    return topArtists
      .filter(a => a.country === selectedCountry)
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 3);
  }, [selectedCountry, topArtists]);

  return (
    <div
      data-testid="interactive-globe"
      data-motion={continuousMotion ? 'running' : 'paused'}
      className="flex w-full min-w-0 select-none flex-col items-center"
      ref={containerRef}
      dir={directionFor(lang)}
    >
      <div
        data-testid="interactive-globe-canvas"
        data-dragging={isDragging ? 'true' : 'false'}
        className={`relative aspect-square w-full max-w-[300px] touch-none cursor-grab ${isDragging ? 'cursor-grabbing' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <svg
          data-testid="interactive-globe-svg"
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full overflow-hidden"
          style={{ direction: 'ltr' }}
          role="group"
          aria-label={copy.globeLabel}
        >
          <defs>
            <radialGradient id="globeGlass" cx="36%" cy="30%" r="75%">
              <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--bg) 52%, #3f86d8)' }} />
              <stop offset="55%" style={{ stopColor: 'color-mix(in srgb, var(--bg) 74%, #123f7a)' }} />
              <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--bg) 90%, #000)' }} />
            </radialGradient>
            <linearGradient id="globeSteel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e3ebf5" />
              <stop offset="34%" stopColor="#7d8fa7" />
              <stop offset="58%" stopColor="#36455a" />
              <stop offset="100%" stopColor="#b6c3d4" />
            </linearGradient>
            <radialGradient id="globeShine" cx="32%" cy="22%" r="46%">
              <stop offset="0%" stopColor="#fff" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#fff" stopOpacity={0} />
            </radialGradient>
          </defs>

          <g transform={`translate(${center}, ${center})`}>
            <circle r={R + 14} fill="none" stroke="url(#globeSteel)" strokeWidth={9} />
            <circle r={R + 8.5} fill="none" stroke="#0a0e17" strokeOpacity={0.6} strokeWidth={2} />
            <circle r={R} fill="url(#globeGlass)" />

            {latitudeRings.map(ring => (
              <line key={`lat-${ring.y}`} className="dial-globe__grid" x1={-ring.r} y1={ring.y} x2={ring.r} y2={ring.y} />
            ))}
            {renderedMeridians.map((meridian, idx) => meridian.visible && (
              <ellipse key={`lon-${longitudeAngles[idx]}`} className="dial-globe__grid" rx={Math.abs(meridian.rx)} ry={R} />
            ))}

            {renderedBorders.map((border, idx) => (
              <path key={`border-${idx}`} d={border.d} className="dial-globe__land pointer-events-none" data-front={border.isFront} />
            ))}
            {dataArcs.map(arc => <path key={`arc-${arc.countryName}`} d={arc.path} className="dial-globe__arc pointer-events-none" />)}
            <circle r={R} fill="url(#globeShine)" pointerEvents="none" />

            {projectedPoints.map(({ config, x, y, z }) => {
              const isSelected = selectedCountry === config.name;
              const isFront = z >= 0;
              const radius = lightRadius(config.plays);
              return (
                <g
                  key={config.name}
                  className="dial-globe__spot"
                  transform={`translate(${x}, ${y})`}
                  style={{ opacity: isFront ? 1 : 0, pointerEvents: isFront ? 'auto' : 'none' }}
                  role="button"
                  tabIndex={isFront ? 0 : -1}
                  aria-label={`${localizeCountryName(config.name, lang)}: ${config.plays.toLocaleString(locale)} ${copy.plays}`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => isFront && setHoveredCountry(config)}
                  onMouseLeave={() => setHoveredCountry(null)}
                  onFocus={() => isFront && setHoveredCountry(config)}
                  onBlur={() => setHoveredCountry(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isFront) return;
                    onSelectCountry(isSelected ? null : config.name);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    if (!isFront) return;
                    onSelectCountry(isSelected ? null : config.name);
                  }}
                >
                  {/* The light stays precise while this clear halo provides a
                      44 px pointer target on the 300 px design grid. */}
                  <circle data-hit-target="true" r={22} fill="transparent" />
                  {isFront && (isSelected || hoveredCountry?.name === config.name) && (
                    <circle className="dial-globe__ring" r={radius + 4} />
                  )}
                  <circle className="dial-globe__light" data-selected={isSelected} r={radius} />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Hover Tooltip */}
        {hoveredCountry && (
          <div
            className="dial-globe__tip"
            style={{
              // Percent positioning follows the responsive SVG instead of its 300 px design grid.
              left: `clamp(4.5rem, ${((center + projectPoint(hoveredCountry.lat, hoveredCountry.lon, R).x) / size) * 100}%, calc(100% - 4.5rem))`,
              top: `clamp(4rem, ${((center + projectPoint(hoveredCountry.lat, hoveredCountry.lon, R).y) / size) * 100}%, calc(100% - 1rem))`,
              transform: 'translate(-50%, calc(-100% - 0.75rem))',
            }}
          >
            <p className="font-bold">{localizeCountryName(hoveredCountry.name, lang)}</p>
            <p>
              {hoveredCountry.plays.toLocaleString(locale)} {copy.plays}
            </p>
          </div>
        )}
      </div>

      <p className="lst-small mt-3 text-center">
        {copy.dragHint}
      </p>

      {selectedCountry && countryStats && (
        <div
          data-testid="country-dossier"
          className="pointer-events-auto relative mt-5 w-full max-w-[360px] min-w-0"
        >
          <button
            type="button"
            onClick={() => onSelectCountry(null)}
            aria-label={copy.closeCountry}
            className="absolute top-0 flex h-11 w-11 items-center justify-center rounded-full"
            style={{ insetInlineEnd: 0 }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-h-11 items-center gap-3" style={{ paddingInlineEnd: '3rem' }}>
            <FlagArt country={selectedCountry} size={28} title={localizeCountryName(selectedCountry, lang)} />
            <div className="min-w-0">
              <h4 className="lst-name">{localizeCountryName(selectedCountry, lang)}</h4>
              <p className="lst-small">{countryStats.plays.toLocaleString(locale)} {copy.plays}</p>
            </div>
          </div>

          <p className="lst-name mt-4 text-sm">{copy.topArtists}</p>
          {countryTopArtists.length > 0 ? (
            <ol className="mt-2 grid gap-2">
              {countryTopArtists.map((artist, idx) => (
                <li key={artist.name} className="flex items-center gap-3">
                  <ArtistAvatar name={artist.name} size={36} tooltip={false} />
                  <span dir="auto" className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {idx + 1}. {artist.name}
                  </span>
                  <span className="lst-small shrink-0">{artist.plays.toLocaleString(locale)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="lst-small mt-2">{copy.noArtists}</p>
          )}
        </div>
      )}
    </div>
  );
}
