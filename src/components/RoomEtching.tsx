import type { MuseumRoomId } from './shell/museumNavigation';

// Decorative signatures, never measurements of listening activity.
export const etchings = {
  dashboard: 'M1 9h5V5H1zM9 9h5V2H9zM17 9h5V4h-5z',
  share: 'M4 6l14-4M4 6l14 4M2 6h2M18 2h2M18 10h2',
  pulse: 'M0 6h6l3-5 4 10 3-5h8',
  obsessions: 'M1 6C4-7 19 19 23 6S5 19 1 6Z',
  achievements: 'M1 2l4 5 7-6 7 6 4-5-2 8H3Z',
  wrapped: 'M0 9Q6-6 12 6T24 3M1 11Q6-3 12 9T23 6',
  top: 'M1 10V5h7V1h8v6h7v3',
  artist: 'M2 10Q6 2 10 10M4 3a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 6h8m-4-4v8',
  cultural: 'M1 9h22M4 7V4M9 7V4M15 7V4M20 7V4M2 3l10-2 10 2',
  eras: 'M0 6h24M3 3v6M9 1v10M15 4v4M21 2v8',
  timecapsule: 'M5 1h14L6 11h12L5 1M10 3h4',
  onthisday: 'M3 3h18v7H3zM7 1v4M17 1v4M10 7h4',
  personality: 'M1 8Q2 1 12 1t11 7M4 10Q6 4 12 4t8 6M8 10q4-6 8 0',
  emotions: 'M1 6h5l3 3 4-8 4 10 2-5h4',
  inner: 'M1 10h22L12 1Z M7 10l5-5 5 5',
  insights: 'M1 6Q12-4 23 6 12 16 1 6ZM9 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  report: 'M1 2h22M1 6h17M1 10h10',
  aiassistant: 'M2 7h4l2-4 3 8 3-6h3M20 1v6m-3-3h6',
  compare: 'M0 3h16l-2-2M24 9H8l2 2',
  museums: 'M1 10V3h5v7zM9 10V1h6v9zM18 10V4h5v6z',
  platforms: 'M1 1h13v8H1zM6 11h3M18 3h5v8h-5z',
  quality: 'M2 5l5 5 8-9M13 7l3 3 7-7',
  statsdeep: 'M1 10V6m4 4V2m4 8V5m4 5V1m4 9V7m4 3V3',
  upload: 'M1 7v4h22V7M12 8V1L7 5m5-4 5 4',
  audio: 'M1 5v2m4-4v6m4-8v10m4-7v4m4-6v8m4-6v4',
} satisfies Record<MuseumRoomId, string>;

export function RoomEtching({ room }: { room: MuseumRoomId }) {
  return <svg className="nova-etch" aria-hidden="true" viewBox="0 0 88 12" width="88" height="12" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d={etchings[room]} strokeWidth="1.35" />
    <path d="M29 6H77M81 6h3" opacity=".48" />
  </svg>;
}
