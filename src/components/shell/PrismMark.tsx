import { useId, type ElementType } from 'react';
import './PrismMark.css';

const marks = {
  home: ['#49edff','#6483ff','M3 13 16 3l13 10M6 12v15h20V12','M10 19v3m4-7v8m4-11v11m4-6v5'],
  pulse: ['#55ffde','#05bffc','M7 5Q-2 16 7 27M25 5q9 11 0 22','M3 16h7l3-7 5 15 3-8h8'],
  atlas: ['#ffdf75','#ff7964','M5 24c1-9 13-11 17-3l3 6H6M8 10a5 5 0 1 0 10 0 5 5 0 1 0-10 0','M23 3v10m-5-5h10M23 20l5-4'],
  stories: ['#d5a7ff','#ff68cc','M2 6q8-2 14 3 6-5 14-3v19q-8-2-14 3-6-5-14-3ZM16 9v19','M7 12l4 1m-4 5 4 1m11-5v6m0-6 4-1m-4 7h-2'],
  lab: ['#6cfff6','#da8aff','M11 3h10m-8 1v8L4 26q0 3 3 3h18q3 0 3-3l-9-14V4','M10 20q4-4 8 0t6 0M13 24h1m6 1h1'],
  guided: ['#feea80','#ff9277','M16 2l3 10 10 4-10 3-3 11-4-11-10-3 10-4Z','M25 3v6m-3-3h6M5 23v5m-2-3h5'],
  explore: ['#62fdeb','#699eff','M16 3a13 13 0 1 0 .1 0M16 1v5m0 20v5','M23 9l-4 10-10 4 4-10ZM13 13l6 6'],
  'deep-dive': ['#e5a1ff','#7b97ff','M7 4h18l5 9-14 16L2 13ZM2 13h28','M10 13l6-9 6 9-6 16Z'],
  archive: ['#81fff7','#2687ff','M5 7Q-1 16 5 24M27 7q6 9 0 17M10 11q-4 5 0 10m12-10q4 5 0 10','M16 12a4 4 0 1 0 .1 0M16 20v9m-4 0h8'],
  search: ['#59edff','#f798ff','M14 3a11 11 0 1 0 .1 0M22 22l7 7','M8 15h3l2-6 3 10 2-5h2'],
} as const;

// Facet silhouettes follow the function of each mark rather than sharing
// one generic badge. Keep the main outline recognizable at 20 CSS pixels.
const facets: Record<keyof typeof marks, string> = {
  home: 'M6 12l10-8 10 8-10-3-10 3ZM7 14v12h4V17z',
  pulse: 'M7 5Q-2 16 7 27l2-6Q2 16 8 9zM25 5q9 11 0 22l-2-6q6-5 1-12z',
  atlas: 'M8 10a5 5 0 0 1 10 0l-3-3-7 3ZM5 24q5-11 16-3l-8-1-8 4z',
  stories: 'M3 7q7-1 13 3v4L3 10ZM17 10q6-4 12-3v3l-12 4z',
  lab: 'M13 6h3v7L8 26H5l8-14ZM22 18l4 8h-8z',
  guided: 'M16 2l3 10-3 4-4-4zM16 16l13 0-10 3-3 11z',
  explore: 'M16 3a13 13 0 0 1 12 8L16 8 5 12A13 13 0 0 1 16 3ZM23 9l-4 10-3-3z',
  'deep-dive': 'M7 4h9l-6 9H2ZM16 4h9l5 9h-8ZM10 13h6v16z',
  archive: 'M16 12a4 4 0 0 1 4 4h-4zM16 20l-2 9h2z',
  search: 'M14 3a11 11 0 0 1 10 6L14 7 5 10a11 11 0 0 1 9-7ZM23 22l6 7-2-5z',
};

/** Tiny material studies: each mark is a different instrument or artifact.
 * Silhouettes are hand drawn for the 20px canvas; the classic prism remains
 * available via data-prism-style="classic" on any ancestor. */
function MaterialMark({ name, uid, a, b }: { name: keyof typeof marks; uid: string; a: string; b: string }) {
  const metal = `url(#${uid}-metal)`;
  const glass = `url(#${uid}-glass)`;
  const dark = `url(#${uid}-dark)`;
  const lens = `url(#${uid}-lens)`;
  const grain = `url(#${uid}-grain)`;
  const screw = (x: number, y: number) => <circle cx={x} cy={y} r=".8" fill="#c5e6e8" stroke="#294653" strokeWidth=".5"/>;
  const geometry = () => {
    switch(name) {
      case 'home': return <>
        <path d="M3 12l13-9 13 9v14l-13 4-13-4z" fill={metal} stroke="#142738" strokeWidth=".8"/>
        <path d="M3 12l13 5 13-5v3l-13 6-13-6z" fill="#223b54"/>
        <path d="M5 15h10v12L5 24zM17 15l10-3v12l-10 3z" fill={dark} stroke="#7495a5" strokeWidth=".6"/>
        <path d="M5 12l11-8 11 8-11 4z" fill={glass} stroke="#e1f7ff" strokeWidth=".6"/>
        {[0,1,2].map(i=><path key={i} d={`M${7+i*2.5} ${22-i*.4}v-${4+i}`} stroke={a} strokeWidth="1.3"/>)}
        <circle cx="22" cy="19" r="3.5" fill={metal}/><circle cx="22" cy="19" r="2.3" fill={lens}/>
      </>;
      case 'pulse': return <>
        <rect x="2" y="5" width="28" height="23" rx="5" fill={metal} stroke="#173242" strokeWidth=".7"/>
        <rect x="4" y="7" width="24" height="17" rx="2.5" fill={dark} stroke="#c4ebf4" strokeWidth=".6"/>
        <path d="M6 12h20M6 18h20M12 8v15M20 8v15" stroke="#437e85" strokeWidth=".5" opacity=".6"/>
        <path d="M5 16h6l2-6 4 12 3-7h7" stroke="#09191d" strokeWidth="3"/>
        <path d="M5 16h6l2-6 4 12 3-7h7" stroke={a} strokeWidth="1.6"/>
        {screw(6,26)}{screw(26,26)}<path d="M13 26h6" stroke="#071826" strokeWidth="1"/>
      </>;
      case 'atlas': return <>
        <path d="M16 3c6.5 0 11 5 11 11 0 7-11 15-11 15S5 21 5 14C5 8 9.5 3 16 3z" fill={metal} stroke="#182e42"/>
        <path d="M16 4c6 1 8 4 8 9 0 5-8 12-8 12S8 18 8 13c0-5 3-8 8-9z" fill={glass} stroke={a} strokeWidth=".8"/>
        <circle cx="16" cy="12" r="4" fill={metal}/><path d="M10 20q6-8 12 0" fill={metal}/>
        <path d="M10 6l6-2m8 6l-2-4" stroke="#fff" opacity=".85" strokeWidth=".8"/>
      </>;
      case 'stories': return <>
        <path d="M2 6l12 2 2 2 2-2 12-2v21l-11 2-3 2-3-2-11-2z" fill={metal} stroke="#263746" strokeWidth=".8"/>
        <path d="M3 5l10 2 3 3 3-3 10-2v19l-10 2-3 2-3-2-10-2z" fill="#eef4ec" stroke="#bbafc4" strokeWidth=".9"/>
        <path d="M16 10v18" stroke="#6e7687" strokeWidth="1.3"/>
        {[11,15,19].map(y=><path key={y} d={`M6 ${y}l6 2M20 ${y+2}l6-2`} stroke="#74758a" strokeWidth="1"/>)}
        <path d="M22 7v10l2-2 2 1V6z" fill={b} stroke="#9c466f" strokeWidth=".5"/>
      </>;
      case 'lab': return <>
        <path d="M10 3h12v4h-2v6l9 13q1 3-3 4H6q-4-1-3-4l9-13V7h-2z" fill={glass} stroke="#b8ecf4" strokeWidth="1.2"/>
        <path d="M6 24l4-6q5-3 8 0t5 0l4 7q1 3-2 3H7q-2-1-1-4z" fill={b} fillOpacity=".82"/>
        <path d="M11 3h10v4H11z" fill={metal}/>
        <path d="M13 8v6l-7 11" fill="none" stroke="#eafbff" strokeWidth="1.6"/>
        <circle cx="13" cy="22" r="1.2" fill={a}/><circle cx="19" cy="16" r="1" fill="#d8fffa"/><circle cx="20" cy="25" r="1.6" fill={a}/>
      </>;
      case 'guided': return <>
        <circle cx="16" cy="16" r="13.5" fill={metal} stroke="#253441" strokeWidth=".8"/>
        <circle cx="16" cy="16" r="11" fill={dark}/>
        <path d="M16 5l3.2 8 8 3-8 3-3.2 8-3.2-8-8-3 8-3z" fill={glass} stroke={a} strokeWidth=".8"/>
        <path d="M16 5v11l-3.2-3zM16 16l11.2 0-8 3zM16 16v11l-3.2-8z" fill="#f6ffff" opacity=".58"/>
        <circle cx="16" cy="16" r="2.1" fill="#fff4c0"/>
      </>;
      case 'explore': return <>
        <circle cx="16" cy="16" r="14" fill={metal} stroke="#162a38" strokeWidth="1"/>
        <circle cx="16" cy="16" r="11.5" fill="#112a40" stroke="#d3e6e8" strokeWidth=".55"/>
        {[0,1,2,3,4,5,6,7].map(i=><path key={i} d="M16 5v2" stroke="#a3c8c9" strokeWidth="1" transform={`rotate(${i*45} 16 16)`}/>)}
        <path d="M23 8l-4 12-10 4 4-12z" fill={metal} stroke="#071825" strokeWidth=".7"/>
        <path d="M23 8l-7 8-3-4z" fill="#f5ffff"/><path d="M9 24l7-8 3 4z" fill={b}/>
        <circle cx="16" cy="16" r="1.6" fill="#d7e6e6"/>
      </>;
      case 'deep-dive': return <>
        <path d="M7 4h18l6 10-15 17L1 14z" fill="#26314e" stroke="#0b1629" strokeWidth=".8"/>
        <path d="M7 3h18l5 10H2z" fill={metal}/><path d="M2 13h28L16 29z" fill={glass}/>
        <path d="M7 3l3 10 6-10 6 10 3-10M2 13h28M10 13l6 16 6-16" stroke="#dcecfc" strokeWidth=".7"/>
        <path d="M10 13l6-10 6 10-6 16z" fill="#c9a7ff" fillOpacity=".45"/><path d="M7 3h9l-6 10z" fill="#efffff" opacity=".85"/>
      </>;
      case 'archive': return <>
        <rect x="3" y="3" width="26" height="25" rx="5" fill={metal} stroke="#1b3440" strokeWidth=".9"/>
        <rect x="5" y="5" width="22" height="19" rx="4" fill={dark} stroke="#c4e5e7" strokeWidth=".7"/>
        {[8,6,4].map(r=><path key={r} d={`M${16-r} 8q-${r*.6} 7 0 14M${16+r} 8q${r*.6} 7 0 14`} stroke={a} strokeWidth="1" opacity=".73"/>)}
        <circle cx="16" cy="14" r="3" fill={metal}/><circle cx="16" cy="14" r="1.8" fill={lens}/>
        <path d="M16 17v7m-4 2h8" stroke="#c2e6e7" strokeWidth="1.3"/>
        {screw(7,26)}{screw(25,26)}
      </>;
      case 'search': return <>
        <path d="M21 21l8 8" stroke="#10202f" strokeWidth="7"/>
        <path d="M21 21l8 8" stroke={metal} strokeWidth="5"/>
        <path d="M23 22l6 6" stroke="#e9faff" strokeWidth="1"/>
        <circle cx="13.5" cy="13.5" r="11.8" fill={metal} stroke="#183343" strokeWidth=".65"/>
        <circle cx="13.5" cy="13.5" r="9.3" fill={lens} stroke="#e5ffff" strokeWidth=".7"/>
        <path d="M7 14h3l2-5 3 9 2-4h3" stroke={a} strokeWidth="1.3"/>
        <path d="M6 11q2-5 7-5" stroke="white" strokeOpacity=".9" strokeWidth="1.7"/>
      </>;
    }
  };
  return <svg className="nova-prism__material" viewBox="0 0 32 32" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={uid+'-metal'} x1="0" y1="0" x2=".84" y2="1">
        <stop stopColor="#f3feff"/><stop offset=".12" stopColor="#8ea9b7"/><stop offset=".34" stopColor="#d4edf1"/>
        <stop offset=".51" stopColor="#536d82"/><stop offset=".69" stopColor="#b6cbd4"/><stop offset="1" stopColor="#344e5f"/>
      </linearGradient>
      <linearGradient id={uid+'-glass'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#edffff"/><stop offset=".17" stopColor={a}/><stop offset=".48" stopColor={b}/><stop offset="1" stopColor="#18394f"/>
      </linearGradient>
      <radialGradient id={uid+'-lens'} cx=".32" cy=".28" r=".85">
        <stop stopColor="#d7ffff" stopOpacity=".76"/><stop offset=".28" stopColor={b} stopOpacity=".56"/><stop offset=".63" stopColor="#153c55"/><stop offset="1" stopColor="#091b2b"/>
      </radialGradient>
      <linearGradient id={uid+'-dark'} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#08101b"/><stop offset="1" stopColor="#224358"/>
      </linearGradient>
      <pattern id={uid+'-grain'} width="2" height="1.6" patternUnits="userSpaceOnUse">
        <path d="M0 .8h2" stroke="#e0f8fa" strokeOpacity=".10" strokeWidth=".3"/>
      </pattern>
    </defs>
    <ellipse cx="16" cy="30" rx="12" ry="1.4" fill="#02111e" opacity=".55"/>
    {geometry()}
    <rect x="4" y="4" width="24" height="23" rx="4" fill={grain} opacity=".35" pointerEvents="none"/>
  </svg>;
}

export function PrismMark({ name, fallback: Original }: { name: keyof typeof marks; fallback: ElementType }) {
  const uid = 'gem-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [a,b,outline,detail] = marks[name];
  return <span className="nova-prism" aria-hidden="true">
    <MaterialMark name={name} uid={uid} a={a} b={b} />
    <svg className="nova-prism__classic" viewBox="0 0 32 32" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2=".84" y2="1">
          <stop stopColor="#f4feff"/>
          <stop offset=".23" stopColor={a}/>
          <stop offset=".51" stopColor={b}/>
          <stop offset=".76" stopColor={a}/>
          <stop offset="1" stopColor={b}/>
        </linearGradient>
        <linearGradient id={uid + '-body'} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={a} stopOpacity=".40"/>
          <stop offset=".35" stopColor="#0b2441" stopOpacity=".24"/>
          <stop offset=".68" stopColor={b} stopOpacity=".18"/>
          <stop offset="1" stopColor={b} stopOpacity=".62"/>
        </linearGradient>
        <linearGradient id={uid + '-facet'} x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#f7ffff" stopOpacity=".88"/>
          <stop offset=".4" stopColor={a} stopOpacity=".58"/>
          <stop offset="1" stopColor={b} stopOpacity=".14"/>
        </linearGradient>
      </defs>
      <path d={outline} stroke="#061021" strokeWidth="3.8" opacity=".86" transform="translate(0 .7)"/>
      <path d={outline} stroke={b} strokeWidth="2.8" fill={`url(#${uid}-body)`}/>
      <path d={facets[name]} fill={`url(#${uid}-facet)`} stroke="none"/>
      <path d={outline} stroke={`url(#${uid})`} strokeWidth="1.8"/>
      <path d={detail} stroke="#06172d" strokeWidth="3.4" strokeOpacity=".72" transform="translate(0 .45)"/>
      <path d={detail} stroke={a} strokeWidth="2.15"/>
      <path d={detail} stroke="#f1ffff" strokeWidth=".65" strokeOpacity=".53"/>
    </svg>
    <Original className="nova-prism__mono" />
  </span>;
}
