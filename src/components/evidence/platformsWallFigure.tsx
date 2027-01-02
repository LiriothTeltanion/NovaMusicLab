import React from 'react';
import { useApp } from '../../context/AppContext';
import { CoverTile } from './kit';
import { familyName, platformsWords } from './platformsCopy';
import type { LeadRecord } from './platformsNotes';
import { PlatformDrawing, PlatformsPaint } from './platformsObjects';
import { takesWholeLine, type ShelfStyle } from './platformsShelf';
import { darkShelf, namesDevice, short, type PlatformsWall, type ShelfDevice } from './platformsWall';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './platforms.css';

const share = (part: number, whole: number) => `${short((part / whole) * 100)}%`;

/** The object and its glass, with whatever shows on the screen as children. */
function Device({ device, children }: { device: ShelfDevice; children?: React.ReactNode }) {
  const { screen, box } = device;
  return (
    <div className="platforms-device__stand" aria-hidden="true">
      <div
        className="platforms-device__body"
        style={{ '--platforms-width': short(box.width), '--platforms-height': short(box.height) } as ShelfStyle}
      >
        <PlatformDrawing object={device.object} screen={screen} box={box} />
        <div
          className="platforms-screen"
          style={{
            left: share(box.left, box.width),
            top: share(box.top, box.height),
            width: share(screen.width, box.width),
            height: share(screen.height, box.height),
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Covers of one device, in the order of the wall. */
function Covers({ device, wall }: { device: ShelfDevice; wall: PlatformsWall }) {
  const records = wall.records.slice(device.firstCover, device.firstCover + device.covers);
  return (
    <div className="platforms-covers" style={{ '--platforms-across': device.screen.columns } as ShelfStyle}>
      {Array.from({ length: device.covers }, (_, index) => {
        const record = records[index];
        const turn = { '--platforms-turn': device.firstCover + index } as ShelfStyle;
        return record ? (
          <span
            key={`${record.artist}|${record.title}`}
            className="platforms-cover"
            style={turn}
            title={`${record.title}, ${record.artist}`}
          >
            <CoverTile artist={record.artist} title={record.title} size={88} decorative />
          </span>
        ) : (
          <span key={index} className="platforms-cover platforms-cover--light" style={turn} />
        );
      })}
    </div>
  );
}

/** "58 covers" with the figure set apart, in the languages that write it as one. */
function Count({ text }: { text: string }) {
  const [, figure, unit] = /^(\d\S*)\s(.+)$/.exec(text) ?? [];
  return figure ? <><span className="platforms-device__figure">{figure}</span> {unit}</> : <>{text}</>;
}

interface PlatformsWallFigureProps {
  /** Null when no play of the archive carries a platform. */
  wall: PlatformsWall | null;
  /** Family the headline speaks of. Its screen gets the one light of the spread. */
  lit?: string;
  /** The record on the dark shelf when there is no wall. */
  lead: LeadRecord | null;
  /** Notes under the shelf. */
  caption: React.ReactNode;
}

/**
 * A shelf with every device that played this music. Its screens hold one cover
 * for every hundredth part of the plays, so the picture can be counted.
 */
export default function PlatformsWallFigure({ wall, lit, lead, caption }: PlatformsWallFigureProps) {
  const { lang } = useApp();
  const words = platformsWords(lang);
  // The largest device is what has to be in view. The whole shelf can be taller
  // than a small screen, and would then never count as seen.
  const [ref, arrived] = useArrival<HTMLLIElement & HTMLDivElement>(0.3);

  if (!wall) {
    return (
      <figure data-arrived={arrived} className="platforms-wall">
        <PlatformsPaint />
        <div
          ref={ref}
          className="platforms-shelf"
          role="img"
          aria-label={words.darkShelf(lead !== null)}
        >
          {lead ? (
            <div className="platforms-device">
              <div className="platforms-device__stand" aria-hidden="true">
                <span className="platforms-sleeve">
                  <CoverTile kind={lead.kind} artist={lead.artist} title={lead.title} size={240} decorative />
                </span>
              </div>
            </div>
          ) : null}
          {darkShelf().map(device => (
            <div key={device.object} className="platforms-device">
              <Device device={device} />
            </div>
          ))}
        </div>
        <figcaption className="platforms-caption">{caption}</figcaption>
      </figure>
    );
  }

  const covers = wall.records.length > 0;
  const unit = covers ? words.covers : words.lights;
  return (
    <figure data-arrived={arrived} className="platforms-wall">
      <PlatformsPaint />
      <ol className="platforms-shelf" aria-label={words.shelf(covers, wall.size)}>
        {wall.devices.map((device, index) => (
          <li
            key={device.family}
            ref={index === 0 ? ref : undefined}
            className="platforms-device"
            data-lead={index === 0}
            data-lit={device.family === lit}
            data-wide={takesWholeLine(device)}
            style={{ '--platforms-slot': index + 1 } as ShelfStyle}
          >
            <Device device={device}>
              <Covers device={device} wall={wall} />
            </Device>
            <div className="platforms-device__label">
              <p className="platforms-device__name">
                <bdi>{familyName(device.family, lang)}</bdi>
              </p>
              <p className="platforms-device__covers"><Count text={unit(device.covers)} /></p>
              <p className="platforms-device__plays">{words.plays(formatCount(device.plays, lang))}</p>
              {namesDevice(device.family) ? null : <p className="platforms-device__plays">{words.namesNoDevice}</p>}
            </div>
          </li>
        ))}
      </ol>
      <figcaption className="platforms-caption">{caption}</figcaption>
    </figure>
  );
}
