import { useId, type ReactNode } from 'react';
import type { MuseumChapterMotif } from './museumVisualIdentity';
import './ChapterInstruments.css';

// The engraving follows the chapter subject. The moving light travels along
// this same path; nothing here claims to be sampled listening telemetry.
const engravings: Record<MuseumChapterMotif, string> = {
  atlas: 'M36 152Q69 54 166 54T296 152M58 154H274M166 43V168',
  neural: 'M46 118L92 51 166 105 239 51 286 118 236 163 166 105 94 163Z',
  timeline: 'M34 190H298M70 186V194M118 186V194M166 186V194M214 186V194M262 186V194',
  crown: 'M50 68L94 104 128 68 166 100 204 68 238 104 282 68M78 166H254',
  hourglass: 'M83 29H249L166 106 249 180H83L166 106Z',
  calendar: 'M54 68H278V173H54ZM105 48V83M226 48V83M54 100H278',
  orbit: 'M48 106a118 54 0 1 0 236 0a118 54 0 1 0-236 0',
  wave: 'M30 110Q64 42 98 110T166 110T234 110T302 110',
  globe: 'M50 98Q166 31 282 98M50 115Q166 181 282 115M166 20V188',
  prism: 'M30 135L135 110 166 50 233 163H99L135 110 196 108 302 65',
  star: 'M166 18L192 72 255 80 209 122 221 181 166 151 111 181 123 122 77 80 140 72Z',
  spiral: 'M166 105c10-32 48-8 22 18C142 166 94 90 146 57C223 11 278 131 192 170',
  anomaly: 'M26 114H86L108 87 128 136 162 30 185 173 212 99 230 114H306',
  medal: 'M127 25L153 85 110 136 166 181 222 136 179 85 205 25',
  burst: 'M36 140L105 111 86 43 155 78 199 24 208 84 291 94 223 125 237 177',
  signal: 'M44 143Q166-48 288 143M73 156Q166 20 259 156M104 169Q166 91 228 169',
  bridge: 'M30 153Q76 42 166 98Q256 154 302 43M64 123V173M268 86V173',
  constellation: 'M35 68L102 137 142 38 205 128 275 49 296 145 177 162Z',
  devices: 'M51 162H98V48H228V94H278V165H236V126H164V162Z',
  shield: 'M166 21L243 52V99Q243 148 166 190Q89 148 89 99V52Z',
  spectrum: 'M36 114H62V69H90V144H120V45H151V165H183V82H214V138H242V61H274V114H296',
  archive: 'M51 62H281V165H51ZM51 113H281M144 84H188M144 135H188',
};

export function ChapterInstruments({ motif, children }: { motif: MuseumChapterMotif; children: ReactNode }) {
  const id = 'dial-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const metal = 'url(#' + id + '-metal)';
  const enamel = 'url(#' + id + '-enamel)';
  const artist = motif === 'star';
  return <g className="nml-dial">
    <defs>
      <linearGradient id={id + '-metal'}>
        {['#462714','#d58d47','#fff6cc','#bc7640','#6a3622','#ffe1a2','#86502f'].map((c, i) =>
          <stop key={c} offset={i/6} stopColor={c} />)}
      </linearGradient>
      <radialGradient id={id + '-enamel'} cx=".36" cy=".24" r=".77">
        <stop stopColor="#38536a"/><stop offset=".6" stopColor="#0c223a"/><stop offset="1" stopColor="#030918"/>
      </radialGradient>
    </defs>
    <g fill="none" stroke="var(--chapter-secondary)">
      <path d="M21 64V29H63M269 29H311V64M21 147V180H63M269 180H311V147" strokeOpacity=".55"/>
      <path d={engravings[motif]} opacity=".26" strokeWidth="1.5"/>
      <path className="nml-foil" pathLength="100" d={engravings[motif]} strokeDasharray="13 87" strokeLinecap="round" strokeWidth="3"/>
    </g>
    {[[22,29],[310,29],[22,180],[310,180]].map(([x,y])=><g key={x+'-'+y}>
      <circle cx={x} cy={y} r="5" fill={metal}/><path d={`M${x-2} ${y+2}l4-4`} stroke="#302024" strokeWidth="1.6"/>
    </g>)}
    {motif !== 'timeline' && <g>
      <circle cx="166" cy="105" r="94" fill={enamel} fillOpacity=".64" stroke={metal} strokeWidth="2"/>
      <circle cx="166" cy="105" r="88" fill="none" stroke="var(--chapter-primary)" strokeOpacity=".62" strokeWidth="5" strokeDasharray="1 5.91"/>
      <g className="nml-dial-rotor">
        <path d="M91 105a75 75 0 0 1 75-75" stroke="var(--chapter-secondary)" strokeWidth="2" fill="none"/>
        <circle cx="166" cy="30" r="4" fill="#e4ffff"/>
      </g>
    </g>}
    <g className="nml-original">{children}</g>
    {artist && <g>
      <path d={engravings.star} fill={metal} stroke="#ffe8a0" strokeLinejoin="round" strokeWidth="2"/>
      <path d={engravings.star} transform="translate(166 105) scale(.86) translate(-166 -105)" fill={enamel} stroke="#ffce75" strokeWidth="2"/>
      <g transform="rotate(-13 166 107)">
        <path d="M134 95v13a32 32 0 0 0 64 0V95M166 140v18m-18 0h36" fill="none" stroke={metal} strokeWidth="7" strokeLinecap="round"/>
        <rect x="142" y="56" width="48" height="75" rx="22" fill={metal} stroke="#fff5c2" strokeWidth="2"/>
        {Array.from({length:7},(_,i)=><path key={i} d={`M151 ${70+i*8}h30`} stroke="#251c28" strokeWidth="4" strokeLinecap="round"/>)}
        <path d="M166 59v69" stroke="#fce4ab" strokeWidth="5"/>
        <circle cx="166" cy="114" r="4" fill="#5cffff"/>
      </g>
    </g>}
    {[-1,1].map(side=><g key={side} transform={`translate(${166+side*123} 105) scale(${side} 1)`}>
      {[13,32,48,23,37].map((h,i)=><rect className="nml-level" key={h} x={i*5} y={-h/2} width="3" height={h} rx="1.5"
        style={{animationDelay: (-i*.31-h*.05)+'s'}} fill={i===2?'var(--chapter-primary)':'var(--chapter-secondary)'}/>)}
    </g>)}
  </g>;
}
