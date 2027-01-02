import { useId, type ReactNode } from 'react';
import './StudioRelicsA.css';

const ANGLES = Array.from({ length: 48 }, (_, i) => i * 7.5);
const DOTS = Array.from({ length: 12 }, (_, i) => i);
const SUPPORTED = new Set(['atlas','neural','timeline','crown','hourglass','calendar','orbit','wave','globe','prism','star']);

/** Physical studio miniatures: original vector drawings, no external artwork,
 * NO data or artist inference. Their reflections move, not the user's facts. */
export default function StudioRelicsA({ motif }: { motif: string }) {
  const id = 'relic-a-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const paint = (name: string) => 'url(#' + id + '-' + name + ')';
  if (!SUPPORTED.has(motif)) return null;
  const steel = paint('steel');
  const brass = paint('brass');
  const dark = paint('dark');
  const glass = paint('glass');
  const ruby = paint('ruby');
  const cyan = paint('cyan');
  const gold = paint('gold');
  const shadow = paint('shadow');
  const screw = (x:number, y:number, r=3.5) => <g key={x+'-'+y}><circle cx={x} cy={y} r={r+1} fill="#020713" stroke="#050711" strokeWidth=".8"/><circle cx={x} cy={y} r={r} fill={steel} stroke="#ebeddb" strokeWidth=".45"/><path d={'M'+(x-r*.55)+' '+(y+r*.55)+'l'+(r*1.1)+' '+(-r*1.1)} stroke="#18222e" strokeWidth="1.15" strokeLinecap="round"/></g>;
  const gem = (x:number,y:number,w:number,h:number,fill:string=cyan) => <g key={x+'-'+y} transform={'translate('+x+' '+y+')'}>
    <path d={'M0 '+(-h/2)+'L'+(w/2)+' 0 0 '+(h/2)+' '+(-w/2)+' 0Z'} fill={brass} stroke="#fff0bb" strokeWidth=".6"/>
    <path d={'M0 '+(-h*.39)+'L'+(w*.37)+' 0 0 '+(h*.39)+' '+(-w*.37)+' 0Z'} fill={fill} stroke="#ebf8ff" strokeOpacity=".7" strokeWidth=".45"/>
    <path d={'M0 '+(-h*.39)+'L'+(-w*.37)+' 0 0 1Z'} fill="#fff" opacity=".35"/>
    <path d={'M0 1L'+(w*.37)+' 0 0 '+(h*.39)+'Z'} fill="#051428" opacity=".5"/>
    <path className="relic-gem" d={'M'+(-w*.12)+' '+(-h*.2)+'L0 '+(-h*.39)+' '+(w*.13)+' '+(-h*.21)} fill="none" stroke="#fffce7" strokeWidth="1.1" strokeLinecap="round"/>
  </g>;
  const plinth = (x=82,y=181,w=168) => <g>
    <ellipse cx={x+w/2} cy={y+7} rx={w*.54} ry="8" fill="#02050c" opacity=".66"/>
    <path d={'M'+x+' '+y+'l12-6h'+(w-24)+'l12 6v9H'+x+'Z'} fill={dark} stroke="#172639" strokeWidth=".8"/>
    <path d={'M'+x+' '+y+'l12-6h'+(w-24)+'l12 6Z'} fill={steel} stroke="#7a8492" strokeWidth=".65"/>
    <path d={'M'+(x+3)+' '+(y+3)+'H'+(x+w-3)} stroke={brass} strokeWidth="2"/>
    <rect x={x+w/2-27} y={y+3} width="54" height="6.5" rx="2" fill="#07111e" stroke="#43576c" strokeWidth=".6"/>
    <path d={'M'+(x+w/2-19)+' '+(y+6.25)+'h38'} stroke="#d6c5a0" strokeDasharray="2 2" opacity=".8"/>
  </g>;
  let art: ReactNode = null;
  switch (motif) {
    case 'atlas':
      art = <>
        <ellipse cx="166" cy="181" rx="83" ry="10" fill="#020912" opacity=".7"/>
        <path d="M145 40v-14a11 11 0 0 1 22 0v11h-6V26a5 5 0 0 0-10 0v14" fill={brass} stroke="#f0c88b" strokeWidth="1.5"/>
        <circle cx="166" cy="104" r="76" fill="#222d3c" stroke="#040811" strokeWidth="8" transform="translate(5 8)"/>
        <circle cx="166" cy="100" r="76" fill={brass} stroke="#2c1a1d" strokeWidth="2.5"/>
        <circle cx="166" cy="100" r="69" fill={steel} stroke="#fff6cd" strokeWidth="1.1"/>
        <circle cx="166" cy="100" r="65" fill={dark} stroke="#a2b4b7" strokeWidth="1.6"/>
        <circle cx="166" cy="100" r="58" fill="#0d2739" stroke="#90c6cf" strokeWidth="1" strokeOpacity=".6"/>
        {ANGLES.map((a,i)=><path key={a} d={'M166 '+(i%6===0?39:i%2===0?43:46)+'V51'} transform={'rotate('+a+' 166 100)'} stroke={i%6===0?'#fff4c8':'#8bbaa9'} strokeWidth={i%6===0?1.8:.8}/>)}
        <g stroke="#608692" strokeWidth=".7" fill="none"><circle cx="166" cy="100" r="34"/><circle cx="166" cy="100" r="19"/><path d="M166 49V151M115 100H217M130 64l72 72M130 136l72-72" strokeDasharray="1 3"/></g>
        <g fontSize="8.3" fontWeight="700" fill="#f1dfb1" textAnchor="middle"><text x="166" y="60">N</text><text x="207" y="103">E</text><text x="166" y="145">S</text><text x="125" y="103">W</text></g>
        <g className="relic-needle">
          <path d="M166 50l9 50-9 47-9-47Z" fill={steel} stroke="#05111d" strokeWidth="1.7"/>
          <path d="M166 50l9 50-9 4-9-4Z" fill={ruby} stroke="#ffd7bd" strokeWidth=".6"/>
          <path d="M166 50v50l-9 0Z" fill="#fbd9b2" opacity=".6"/>
          <path d="M166 147l-9-47 9 4Z" fill={cyan}/>
        </g>
        <circle cx="166" cy="100" r="6" fill={brass} stroke="#ffe5ae"/><circle cx="165" cy="98.6" r="2.1" fill="#fff5d2"/>
        <path d="M116 85A52 52 0 0 1 182 48Q153 77 116 85" fill={glass} opacity=".48"/>
        <path d="M105 117a64 64 0 0 0 74 45" fill="none" stroke="#fff4cf" strokeOpacity=".32" strokeWidth="1.6"/>
        <path d="M240 69l10-6 4 8-10 6M239 133l9 6-4 8-10-6" fill={steel} stroke="#1f1f22" strokeWidth="1"/>
        <path d="M93 100h-13v-10h13" fill={brass} stroke="#574331" strokeWidth="1.2"/>
      </>; break;
    case 'neural':
      art = <>
        <ellipse cx="166" cy="183" rx="104" ry="10" fill="#010713" opacity=".8"/>
        <rect x="64" y="37" width="205" height="143" rx="14" fill="#050a14" stroke="#121e2a" strokeWidth="6" transform="translate(3 4)"/>
        <rect x="64" y="34" width="205" height="143" rx="14" fill={steel} stroke="#a4bac7" strokeWidth="1.5"/>
        <rect x="71" y="41" width="191" height="129" rx="10" fill={dark} stroke="#212e3d" strokeWidth="2"/>
        <rect x="115" y="52" width="102" height="104" rx="9" fill="#061a2a" stroke="#5a7f91" strokeWidth="1.2"/>
        <rect x="122" y="59" width="88" height="90" rx="5" fill="#0a1525" stroke="#72b1bd" strokeWidth=".8"/>
        {[[77,49],[255,49],[77,161],[255,161]].map(([x,y])=>screw(x,y))}
        {['M90 72C127 72 100 93 166 103S225 62 243 72','M90 101C126 101 122 130 166 103S222 101 243 101','M90 130C125 130 116 66 166 103S216 148 243 130','M112 61Q145 156 216 61','M112 149Q165 30 216 149'].map((d,i)=><g key={d}>
          <path d={d} fill="none" stroke="#030913" strokeWidth="9" strokeLinecap="round"/>
          <path d={d} fill="none" stroke={i%2===0?brass:steel} strokeWidth="5.2" strokeLinecap="round"/>
          <path d={d} fill="none" stroke={i%2===0?'#fae1a0':'#d8feff'} strokeWidth=".9" opacity=".76"/>
          <path className="relic-wire" d={d} fill="none" stroke={i%2===0?'#ffe675':'#68fbff'} strokeWidth="2" strokeDasharray="3 13" strokeDashoffset={i*7} strokeLinecap="round"/>
        </g>)}
        {[72,101,130].flatMap(y=>[90,243].map(x=><g key={x+'-'+y}><circle cx={x} cy={y} r="10" fill={brass} stroke="#14191b" strokeWidth="1.8"/><circle cx={x} cy={y} r="6.5" fill="#182e42" stroke="#c6c4b5" strokeWidth="1"/><circle cx={x} cy={y} r="3.5" fill="#020814"/><path d={'M'+(x-6)+' '+(y-3)+'q2-4 5-4'} stroke="#fff6bd" fill="none" opacity=".75"/></g>))}
        <circle cx="166" cy="103" r="26" fill={steel} stroke="#142234" strokeWidth="1.7"/>
        <circle cx="166" cy="103" r="21" fill="#06131f" stroke="#64d1e2" strokeWidth="1"/>
        <circle cx="166" cy="103" r="16" fill={cyan} stroke="#cfeddf" strokeWidth=".9"/>
        {[-1,1].map(side=><path key={side} d={'M166 91Q'+(166+side*15)+' 90 '+(166+side*11)+' 103Q'+(166+side*12)+' 116 166 114'} stroke="#e1f7f7" fill="none" strokeWidth="1.4"/>)}
        <path d="M166 89v29m-8-23 4 8-4 8m16-16-4 8 4 8" stroke="#092b3c" opacity=".7" fill="none" strokeWidth="1.2"/>
        {DOTS.map((i)=><rect key={i} x={130+i*6.5} y="162" width="4.3" height="3.4" rx="1.1" fill={i%3===0?'#ffd37f':'#4bd9da'} opacity={i%3===0?.9:.52} className={i%3===0?'relic-diode':undefined}/>)}
      </>; break;
    case 'timeline':
      // The existing turntable is the hero. These edge ornaments never cross
      // its platter: tiny recorded-time ticks and independent side lamps.
      art = <>
        {[-1,1].map(side=><g key={side} transform={'translate('+(166+side*137)+' 107) scale('+side+' 1)'}>
          <rect x="-10" y="-45" width="20" height="90" rx="5" fill={dark} stroke={brass} strokeWidth="1.4"/>
          <rect x="-6.5" y="-39" width="13" height="78" rx="3" fill="#040b16" stroke="#627988" strokeWidth=".6"/>
          {Array.from({length:9},(_,i)=><rect key={i} className="relic-diode" x="-3.8" y={-35+i*8} width="7.6" height="4.5" rx="1" fill={i===0?'#f2b366':i%3===0?'#65d6e6':'#154e69'} style={{animationDelay:i*-.15+'s'}}/>)}
          {screw(0,-47,2.5)}{screw(0,47,2.5)}
        </g>)}
        <path d="M48 195H284" stroke="#080d16" strokeWidth="5.5" strokeLinecap="round"/>
        <path d="M48 193H284" stroke={brass} strokeWidth="1.3" strokeLinecap="round"/>
        {Array.from({length:13},(_,i)=><path key={i} d={'M'+(49+i*19.5)+' 194v'+(i%3===0?8:4)} stroke={i%3===0?'#f1d6a8':'#788f96'} strokeWidth={i%3===0?1.5:.8}/>)}
        <g transform="translate(283 187)"><circle r="8.5" fill={dark} stroke={brass} strokeWidth="1.2"/><path d="M0-4V0l3 2" fill="none" stroke="#e8faff" strokeWidth="1.3" strokeLinecap="round"/></g>
      </>; break;
    case 'crown':
      art = <>
        {plinth(67,176,198)}
        <ellipse cx="166" cy="166" rx="82" ry="15" fill="#20101e" stroke={brass} strokeWidth="3"/>
        <path d="M89 149Q80 118 70 69l34 27 25-50 38 39 38-39 25 50 34-27q-10 48-19 80Z" fill="#322325" stroke="#150d1c" strokeWidth="8" transform="translate(0 -3)"/>
        <path d="M88 146L71 67l44 38 14-54 37 39 37-39 14 54 44-38-17 79Z" fill={brass} stroke="#f0d3a3" strokeWidth="1.3" strokeLinejoin="round"/>
        <path d="M96 137 82 88l36 30 12-48 36 35 36-35 12 48 36-30-14 49Z" fill="#40162b" stroke="#8b563f" strokeWidth="1.7" strokeLinejoin="round"/>
        <path d="M98 137 85 92l28 23 17-40 36 34 36-34 17 40 28-23-13 45Z" fill={dark} stroke="#ca9467" strokeWidth=".8"/>
        <path d="M104 119Q166 135 228 119v20q-63 15-124 0" fill="#4e1530" stroke="#99505c" strokeWidth="1"/>
        <path d="M87 140C121 155 211 155 245 140v13c-32 16-125 16-158 0Z" fill={brass} stroke="#eccf92" strokeWidth="1.4"/>
        <path d="M83 152Q166 177 249 152v14Q166 190 83 166Z" fill={brass} stroke="#ffe8a8" strokeWidth="1.05"/>
        <path d="M89 158Q166 181 243 158" fill="none" stroke="#332026" strokeWidth="4"/>
        <path d="M89 157Q166 180 243 157" fill="none" stroke="#fff1c6" strokeWidth="1.4"/>
        {[91,113,140,166,192,219,241].map((x,i)=><g key={x}><circle cx={x} cy={165+Math.sin(i/6*Math.PI)*7} r="3.4" fill={i%2?ruby:cyan} stroke="#eec196" strokeWidth=".8"/></g>)}
        {gem(166,116,30,44,cyan)}{gem(129,94,14,22,ruby)}{gem(203,94,14,22,ruby)}{gem(106,124,12,18)}{gem(226,124,12,18)}
        {[71,129,166,203,261].map((x,i)=><g key={x}><circle cx={x} cy={[67,51,83,51,67][i]} r={i===2?10:7} fill={gold} stroke="#fff2c2" strokeWidth="1.1"/><circle cx={x-2} cy={[65,49,80,49,65][i]} r="2" fill="#fff9da"/></g>)}
        <path className="relic-gem" d="M166 20v16m-8-8h16M56 81v12m-6-6h12M275 81v12m-6-6h12" stroke="#ffedb5" strokeWidth="1.7" strokeLinecap="round"/>
      </>; break;
    case 'hourglass':
      art = <>
        {plinth(88,179,156)}
        <ellipse cx="166" cy="167" rx="65" ry="8" fill="#020915" opacity=".8"/>
        <path d="M106 39h120v14H106Z" fill={brass} stroke="#d4ba87" strokeWidth="1.1"/>
        <ellipse cx="166" cy="39" rx="66" ry="11" fill={brass} stroke="#fff1c6" strokeWidth="1.3"/>
        <ellipse cx="166" cy="39" rx="49" ry="7" fill={dark} stroke="#f9dc9c" strokeWidth="1.7"/>
        {[110,218].map(x=><g key={x}><path d={'M'+x+' 51v110'} stroke="#3e221e" strokeWidth="9" strokeLinecap="round"/><path d={'M'+x+' 51v110'} stroke={brass} strokeWidth="6" strokeLinecap="round"/><path d={'M'+(x-1.5)+' 60v94'} stroke="#fbdf9a" strokeWidth=".8" strokeOpacity=".8"/><ellipse cx={x} cy="60" rx="6.2" ry="3.5" fill={steel}/><ellipse cx={x} cy="158" rx="6.2" ry="3.5" fill={steel}/></g>)}
        <path d="M130 52H202C209 77 184 92 172 103q-5 4 0 10c21 21 29 33 30 48H130c1-16 10-27 30-48q5-6 0-10c-14-12-37-25-30-51Z" fill={glass} stroke="#45849d" strokeWidth="3" opacity=".92"/>
        <path d="M135 59h62q3 28-29 49q-32-21-33-49Z" fill="none" stroke="#d4fafb" strokeWidth="1.15" strokeOpacity=".68"/>
        <path d="M130 161h72q-2-22-30-48" fill="none" stroke="#d4fafb" strokeWidth=".9" strokeOpacity=".78"/>
        <path d="M138 76q27 8 57-1-8 16-27 31-23-11-30-30Z" fill={gold} stroke="#f6d89a" strokeWidth=".55"/>
        <path d="M137 159q15-4 29-22 17 18 31 22Z" fill={gold} stroke="#ffedb1" strokeWidth=".55"/>
        <g className="relic-sand" fill="#ffe5a0"><circle cx="167" cy="110" r="1.2"/><circle cx="165" cy="119" r=".8"/></g>
        <g className="relic-sand-b" fill="#d38a43"><circle cx="168.1" cy="111" r=".9"/><circle cx="166.5" cy="119" r=".65"/></g>
        <path d="M136 60q-4 16 3 28m-3 54q-5 10-3 14" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" fill="none" opacity=".66"/>
        <path d="M195 58q4 4 1 15m-1 70 3 11" stroke="#d5ffff" strokeWidth="1.1" fill="none" opacity=".65"/>
        <ellipse cx="166" cy="163" rx="62" ry="9.4" fill={brass} stroke="#ffe0a1" strokeWidth="1.2"/>
        <path d="M104 163v8q62 16 124 0v-8" fill={brass} stroke="#5a3a2d" strokeWidth="1"/>
        <path d="M110 168q56 11 112 0" stroke="#ffde9b" strokeWidth="1.1" fill="none"/>
      </>; break;
    case 'calendar':
      art = <>
        {plinth(72,179,188)}
        <path d="M88 65l22-16h128l17 119H77Z" fill={dark} stroke="#2e3947" strokeWidth="2"/>
        <path d="M80 67h172v105H80Z" fill={steel} stroke="#e7ccb4" strokeWidth="1.4"/>
        <path d="M89 71h154v98H89Z" fill="#b2a68f" stroke="#341d23" strokeWidth="1.2"/>
        <path d="M91 67h150v99H91Z" fill="#e7dcc0" stroke="#7a7467" strokeWidth=".7"/>
        {[0,1,2,3].map(i=><path key={i} d={'M93 '+(166-i*1.5)+'h147'} stroke={i%2?'#8d856f':'#f6eccf'} strokeWidth=".7"/>)}
        <rect x="91" y="67" width="150" height="29" fill={dark}/>
        <path d="M91 91H241" stroke={brass} strokeWidth="3"/>
        {[109,132,155,178,201,224].map(x=><g key={x}><circle cx={x} cy="70" r="5.5" fill="#33262a"/><path d={'M'+x+' 71c-11-10-8-29 0-29s11 19 0 29'} fill="none" stroke="#090c14" strokeWidth="7"/><path d={'M'+x+' 71c-11-10-8-29 0-29s11 19 0 29'} fill="none" stroke={brass} strokeWidth="4.3"/><path d={'M'+(x-3)+' 47q-3 4-2 12'} stroke="#fff2c4" strokeWidth="1.4" fill="none"/></g>)}
        <g className="relic-calendar-leaf"><rect x="101" y="100" width="130" height="60" rx="2" fill="#f4ead2" stroke="#aea38b" strokeWidth=".5"/>
          <g fill="#303a48" fontFamily="monospace" fontSize="6.9" fontWeight="600" textAnchor="middle">
            {Array.from({length:7},(_,i)=><text key={i} x={110+i*18.6} y="110">{['M','T','W','T','F','S','S'][i]}</text>)}
            {Array.from({length:21},(_,i)=><g key={i}><text x={110+i%7*18.6} y={124+Math.floor(i/7)*14}>{i+1}</text>{i===10&&<rect x={101+i%7*18.6} y={114+Math.floor(i/7)*14} width="17" height="13" rx="3" fill="none" stroke="#a63b45" strokeWidth="1.35"/>}</g>)}
          </g>
        </g>
        <path d="M220 166l11-10h10Z" fill="#b7a98f" stroke="#968574" strokeWidth=".6"/>
        {screw(84,170,2.7)}{screw(248,170,2.7)}
        <path className="relic-gem" d="M95 97h140" stroke="#fff5da" opacity=".7"/>
      </>; break;
    case 'orbit':
      art = <>
        {plinth(80,180,172)}
        <path d="M154 174l3-28h18l3 28Z" fill={steel} stroke="#7f827f" strokeWidth="1.4"/>
        <ellipse cx="166" cy="174" rx="39" ry="8" fill={brass} stroke="#cfad75" strokeWidth="1"/>
        <path d="M158 172Q224 173 248 109Q274 27 196 20" fill="none" stroke="#120c16" strokeWidth="10"/>
        <path d="M158 172Q224 173 248 109Q274 27 196 20" fill="none" stroke={brass} strokeWidth="6.8"/>
        <path d="M169 170Q232 158 248 106Q264 46 220 30" fill="none" stroke="#ffe7a6" strokeWidth="1.2" opacity=".7"/>
        <ellipse cx="166" cy="99" rx="78" ry="76" fill="none" stroke="#241927" strokeWidth="8" transform="rotate(-29 166 99)"/>
        <ellipse cx="166" cy="99" rx="78" ry="76" fill="none" stroke={brass} strokeWidth="5.4" transform="rotate(-29 166 99)"/>
        <ellipse cx="166" cy="99" rx="69" ry="42" fill="none" stroke={steel} strokeWidth="5.4" transform="rotate(-29 166 99)"/>
        <ellipse cx="166" cy="99" rx="69" ry="42" fill="none" stroke="#d5eaff" strokeWidth=".9" transform="rotate(-29 166 99)" strokeDasharray="2.5 5"/>
        <ellipse cx="166" cy="99" rx="70" ry="33" fill="none" stroke={brass} strokeWidth="4.2" transform="rotate(34 166 99)"/>
        <ellipse cx="166" cy="99" rx="70" ry="33" fill="none" stroke="#dfd8b3" strokeWidth=".8" transform="rotate(34 166 99)" strokeDasharray="3 6"/>
        <path d="M109 37L222 164" stroke={steel} strokeWidth="3.5" strokeLinecap="round"/>
        <circle cx="166" cy="101" r="24" fill="#2b1f17" stroke="#7a462c" strokeWidth="1.7"/>
        <circle cx="165" cy="99" r="21" fill={gold} stroke="#ffeab1" strokeWidth="1.3"/>
        <path d="M149 92Q154 82 164 81" stroke="#fff4cb" strokeWidth="3.2" fill="none" strokeLinecap="round"/>
        <g className="relic-orbit">
          <path d="M166 100L218 100" stroke="#88764f" strokeDasharray="2 2" strokeWidth=".8"/>
          <circle cx="218" cy="100" r="9.5" fill={cyan} stroke="#a6e3d9" strokeWidth="1.2"/>
          <path d="M211 97q1-4 6-5" fill="none" stroke="#e2ffff" strokeWidth="1.2"/>
          <circle cx="119" cy="115" r="5.3" fill={ruby} stroke="#f7ad9a" strokeWidth=".8"/>
        </g>
        {[30,60,120,150].map(a=><path key={a} d="M166 22v6" transform={'rotate('+a+' 166 99)'} stroke="#fff1c5" strokeWidth="1.2"/>)}
        {screw(196,20,3.7)}{screw(158,171,3.7)}
      </>; break;
    case 'wave':
      art = <>
        {plinth(67,177,198)}
        <path d="M63 44l12-12h197l9 12v127H63Z" fill={dark} stroke="#808c91" strokeWidth="1.5" transform="translate(2 5)"/>
        <path d="M54 43h222v126H54Z" fill={steel} stroke="#d2d8da" strokeWidth="1.4"/>
        <rect x="61" y="50" width="208" height="112" rx="7" fill={dark} stroke="#2a3d4a" strokeWidth="1.8"/>
        <rect x="69" y="58" width="145" height="94" rx="8" fill="#030c15" stroke="#819da8" strokeWidth="2.2"/>
        <rect x="74" y="63" width="135" height="84" rx="5" fill="#08323b" stroke="#1c6572" strokeWidth="1.5"/>
        <rect x="76" y="65" width="131" height="80" rx="4" fill={paint('grid')} opacity=".95"/>
        <path d="M79 105h124M141 67v76" stroke="#649caa" opacity=".3" strokeWidth=".8" strokeDasharray="2 3"/>
        <path d="M79 105q7 0 11-19t11 19 11 15 11-15 11-31 11 31 11 24 11-24 11-12 11 12 11 0" stroke="#44f0db" strokeWidth="5.2" strokeOpacity=".18" fill="none"/>
        <path d="M79 105q7 0 11-19t11 19 11 15 11-15 11-31 11 31 11 24 11-24 11-12 11 12 11 0" stroke="#7bfff0" strokeWidth="1.65" fill="none" strokeLinecap="round"/>
        <path className="relic-trace" d="M79 105q7 0 11-19t11 19 11 15 11-15 11-31 11 31 11 24 11-24 11-12 11 12 11 0" stroke="#e8fffc" strokeWidth="2.2" strokeDasharray="4 28" fill="none" strokeLinecap="round"/>
        <path d="M78 70h116" stroke="#b9fffa" strokeOpacity=".26" strokeWidth="2" strokeLinecap="round"/>
        {[74,105,136].map((y,i)=><g key={y}><circle cx="239" cy={y} r="13" fill="#020711" stroke="#617082" strokeWidth="1.4"/><circle cx="239" cy={y} r="10.4" fill={steel} stroke="#b3bfbc" strokeWidth=".8"/><circle cx="239" cy={y} r="7.4" fill={dark} stroke="#25364a" strokeWidth=".6"/><path d={'M239 '+(y-6)+'v4'} stroke={i===1?'#65e9ec':'#fff1c5'} strokeWidth="1.7" strokeLinecap="round" transform={'rotate('+(-42+i*55)+' 239 '+y+')'}/></g>)}
        {[[61,50],[269,50],[61,162],[269,162]].map(([x,y])=>screw(x,y,2.8))}
        <path d="M220 155h38" stroke="#507182" strokeWidth="2" strokeDasharray="1.5 2"/>
        <circle cx="223" cy="57" r="2.4" fill="#76f4d0" className="relic-diode"/>
      </>; break;
    case 'globe':
      art = <>
        {plinth(91,179,150)}
        <path d="M153 173l6-20h14l6 20" fill={steel} stroke="#78685b" strokeWidth="1.4"/>
        <ellipse cx="166" cy="172" rx="38" ry="8" fill={brass} stroke="#e5cc91" strokeWidth="1.25"/>
        <path d="M132 23Q204 2 242 68Q269 137 196 170Q178 178 165 177" fill="none" stroke="#231622" strokeWidth="10.5" strokeLinecap="round"/>
        <path d="M132 23Q204 2 242 68Q269 137 196 170Q178 178 165 177" fill="none" stroke={brass} strokeWidth="7.3" strokeLinecap="round"/>
        <path d="M137 24q61-16 100 47t-45 93" fill="none" stroke="#ffe3a6" strokeWidth="1.05" strokeDasharray="10 2 1 2"/>
        <circle cx="166" cy="94" r="66" fill="#06111e" stroke="#526f83" strokeWidth="2.5" transform="translate(-1 4)"/>
        <circle cx="166" cy="94" r="65.2" fill={paint('ocean')} stroke="#9dd9e5" strokeWidth="1.35"/>
        <g clipPath={paint('globeClip')}>
          <g className="relic-globe">
            <g fill="#89ad9d" stroke="#d8d5ad" strokeWidth=".7" strokeLinejoin="round">
              <path d="M115 56l-9-8 14-13 25-4 13 9 11 15-6 10-16 2-6 10-14-2-6 12-11-10-4-10Z"/>
              <path d="M137 91l10-9 14 9 8 17-9 15-2 13-13 17-6-13 2-15-7-17Z"/>
              <path d="M183 51l12-14 16 4 8-7 18 12 9 17-10 14-15 2-9-14-13 3-4-9-10 4-9 6-4-11Z"/>
              <path d="M179 75l17-7 13 16-2 15-12 25-12-6-7-21-8-12Z"/>
              <path d="M211 121l16-6 10 11-5 13-17 3-10-11Z"/><path d="M156 31l12-6 12 7-7 14-12 2Z"/>
            </g>
            <g fill="none" stroke="#caecdb" strokeWidth=".65" strokeOpacity=".54">
              {[-40,-20,0,20,40].map(y=><ellipse key={y} cx="166" cy={94+y} rx={Math.sqrt(65*65-y*y)} ry={Math.max(3,(65-Math.abs(y))*.19)}/>)}
              {[14,32,49].map(w=><ellipse key={w} cx="166" cy="94" rx={w} ry="65"/>)}
              <path d="M166 29V159"/>
            </g>
          </g>
          <circle cx="166" cy="94" r="66" fill={paint('sphereShadow')}/>
          <path d="M106 77Q121 27 171 31Q126 39 106 77Z" fill="white" opacity=".16"/>
        </g>
        <path d="M143 26 129 15M192 165l12 10" stroke={steel} strokeWidth="7" strokeLinecap="round"/>
        <circle cx="130" cy="15" r="5.6" fill={brass} stroke="#ffefb0" strokeWidth="1.1"/>
        {screw(197,166,3.6)}
      </>; break;
    case 'prism':
      art = <>
        {plinth(66,177,201)}
        <path d="M99 160H230l-12 11H91Z" fill={steel} stroke="#9ab2c0" strokeWidth="1"/>
        <path d="M96 170h123v5H96Z" fill="#071521"/>
        <path d="M37 109h57" stroke={brass} strokeWidth="17" strokeLinecap="round"/>
        <path d="M38 106h57" stroke="#fff1c5" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M91 99l9 3v14l-9 3Z" fill={dark} stroke={steel} strokeWidth="2"/>
        <path d="M99 109h48" stroke="#b6faff" strokeWidth="13" strokeOpacity=".16" strokeLinecap="round"/>
        <path d="M99 109h48" stroke="#e3ffff" strokeWidth="2.5"/>
        <path d="M166 42L218 155H113Z" fill="#0f4358" stroke="#164558" strokeWidth="4" transform="translate(8 5)"/>
        <path d="M166 42L218 155 225 160 174 47Z" fill={glass} stroke="#84cbd6" strokeWidth="1.2"/>
        <path d="M113 155h105l7 5H120Z" fill="#41819d" fillOpacity=".85" stroke="#b5e1e6" strokeWidth="1.3"/>
        <path d="M166 42L218 155H113Z" fill={glass} stroke="#b8f1fa" strokeWidth="2.2" strokeLinejoin="round"/>
        <path d="M166 47L122 150h89Z" fill="none" stroke="#8aeafe" strokeWidth=".75" opacity=".6"/>
        <path d="M166 47 143 105 184 56" fill="#e3fcff" fillOpacity=".24"/>
        <path d="M145 109l43-10" stroke="#e0ffff" strokeWidth="2" strokeLinecap="round"/>
        {['#ff6f62','#ffb85f','#ffe580','#89ffb8','#6dd9ff','#ae91ff','#e99aff'].map((c,i)=><g key={c}><path d={'M187 100L294 '+(76+i*10)} stroke={c} strokeWidth="7" opacity=".11"/><path d={'M187 100L294 '+(76+i*10)} stroke={c} strokeWidth="1.8" strokeLinecap="round"/><path className="relic-trace" d={'M187 100L294 '+(76+i*10)} stroke="#fff" opacity=".38" strokeWidth=".8" strokeDasharray="4 28" strokeDashoffset={i*4}/></g>)}
        <path d="M140 91l21-43M119 146h18" stroke="#f4ffff" strokeWidth="2" strokeLinecap="round" opacity=".7"/>
        {screw(106,168,3)}{screw(225,168,3)}
      </>; break;
    case 'star':
      // Leave the accepted gold microphone and medallion intact. Side badges
      // evoke the artist's nameplate glints without covering the microphone.
      art = <>
        {[-1,1].map(side=><g key={side} transform={'translate('+(166+side*117)+' 106) scale('+side+' 1)'}>
          <path d="M-17 -24l18-10 18 10v48L1 34l-18-10Z" fill={dark} stroke={brass} strokeWidth="1.1"/>
          <path d="M-12-19l13-8 13 8v38L1 27l-13-8Z" fill={steel} stroke="#d9d4b8" strokeWidth=".75"/>
          <path d="M0-16l4 12 12 1-10 7 4 12L0 9l-10 7 4-12-10-7 12-1Z" fill={brass} stroke="#fff5c5" strokeWidth=".6"/>
          {gem(0,0,10,13,cyan)}
          <path className="relic-gem" d="M-8-21l4-2M8 21l-3 2" stroke="#fff1b7" strokeWidth="1.35" strokeLinecap="round"/>
        </g>)}
        <path d="M42 163l19 7m210 0 19-7M43 45l14-5m218 0 14 5" stroke={brass} strokeWidth="1.7" fill="none"/>
        {[[48,151],[284,151],[48,61],[284,61]].map(([x,y])=><g key={x+'-'+y} className="relic-gem" transform={'translate('+x+' '+y+')'} fill="#ffedb0"><path d="M0-10L2-2 10 0 2 2 0 10-2 2-10 0-2-2Z"/><circle r="2.5" fill="#fffce5"/></g>)}
      </>; break;
  }
  return <g className="nml-relic-a" aria-hidden="true">
    <defs>
      <linearGradient id={id+'-steel'} x1="0" y1="0" x2="1" y2=".78" gradientUnits="objectBoundingBox">
        {['#182332','#69808e','#d5e3e6','#f4f2db','#526777','#aeb7bb','#293a4c'].map((c,i)=><stop key={i} offset={i/6} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'-brass'} x1="0" y1=".1" x2="1" y2=".85">
        {['#472618','#ba7e48','#f6ddae','#98613c','#39232a','#ffe5a2','#64422c'].map((c,i)=><stop key={i} offset={i/6} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'-dark'} x1=".1" y1="0" x2=".8" y2="1"><stop stopColor="#2b4355"/><stop offset=".42" stopColor="#122236"/><stop offset="1" stopColor="#030a15"/></linearGradient>
      <linearGradient id={id+'-glass'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e5fbff" stopOpacity=".86"/><stop offset=".15" stopColor="#83c4d9" stopOpacity=".38"/><stop offset=".43" stopColor="#214b67" stopOpacity=".14"/><stop offset=".73" stopColor="#98e6ef" stopOpacity=".48"/><stop offset="1" stopColor="#1f4867" stopOpacity=".68"/></linearGradient>
      <radialGradient id={id+'-cyan'} cx=".32" cy=".22" r=".86"><stop stopColor="#d9fff5"/><stop offset=".26" stopColor="#5bd8da"/><stop offset=".65" stopColor="#2179a1"/><stop offset="1" stopColor="#10233f"/></radialGradient>
      <radialGradient id={id+'-ruby'} cx=".3" cy=".2" r=".9"><stop stopColor="#ffd8c2"/><stop offset=".25" stopColor="#e16e70"/><stop offset=".65" stopColor="#8b284f"/><stop offset="1" stopColor="#3b112d"/></radialGradient>
      <radialGradient id={id+'-gold'} cx=".32" cy=".22" r=".87"><stop stopColor="#fff2bd"/><stop offset=".34" stopColor="#f1b967"/><stop offset=".76" stopColor="#bd763e"/><stop offset="1" stopColor="#704027"/></radialGradient>
      <radialGradient id={id+'-ocean'} cx=".3" cy=".22" r=".85"><stop stopColor="#64bbc8"/><stop offset=".45" stopColor="#245e83"/><stop offset="1" stopColor="#0a1d3b"/></radialGradient>
      <radialGradient id={id+'-sphereShadow'} cx=".25" cy=".17" r=".98"><stop offset=".43" stopColor="#fff" stopOpacity="0"/><stop offset=".67" stopColor="#101a2d" stopOpacity=".18"/><stop offset="1" stopColor="#02030f" stopOpacity=".91"/></radialGradient>
      <radialGradient id={id+'-shadow'}><stop stopColor="#010815" stopOpacity=".76"/><stop offset="1" stopColor="#01030b" stopOpacity="0"/></radialGradient>
      <pattern id={id+'-grid'} width="13" height="13" patternUnits="userSpaceOnUse"><rect width="13" height="13" fill="#082934"/><path d="M0 0H13V13" fill="none" stroke="#a9e7d7" strokeWidth=".6" strokeOpacity=".22"/><path d="M0 6.5h13M6.5 0v13" fill="none" stroke="#a6dcd3" strokeWidth=".35" strokeOpacity=".12"/></pattern>
      <clipPath id={id+'-globeClip'}><circle cx="166" cy="94" r="64.5"/></clipPath>
    </defs>
    {motif !== 'star' && motif !== 'timeline' && <ellipse cx="166" cy="184" rx="109" ry="18" fill={shadow}/>}
    {art}
  </g>;
}
