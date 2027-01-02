/**
 * Six original illustrations for the GitHub README. No remote media, fonts,
 * scripts or listening data. Each still is drawn from the same scene as its
 * animated companion. Run with Node from the project root; --check is read-only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repeat = (n, render) => Array.from({ length: n }, (_, i) => render(i)).join('');
const round = (n) => Math.round(n * 10) / 10;
const paint = (color) => (color.startsWith('#') || color === 'none' ? color : `url(#${color})`);
const g = (content, transform = '', props = '') =>
  `<g${transform ? ` transform="${transform}"` : ''}${props ? ' ' + props : ''}>${content}</g>`;
const move = (x, y, content, extra = '') => g(content, `translate(${x} ${y})${extra}`);
const use = (name, props = '') => `<use href="#${name}" ${props}/>`;
const box = (x, y, w, h, r, color, props = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(color)}" ${props}/>`;
const dot = (x, y, r, color, props = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(color)}" ${props}/>`;
const ring = (r, color, w = 1, extras = '') =>
  dot(0, 0, r, 'none', `stroke="${paint(color)}" stroke-width="${w}" ${extras}`);
const path = (d, fill, props = '') => `<path d="${d}" fill="${paint(fill)}" ${props}/>`;
const line = (d, color, width, props = '') =>
  path(d, 'none', `stroke="${paint(color)}" stroke-width="${width}" ${props}`);
const text = (x, y, value, size, color, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${paint(color)}" ${attrs}>${value}</text>`;
const radial = (id, ...colors) => gradient(id, 'radial', colors);
const linear = (id, angle, ...colors) =>
  gradient(id, 'linear', colors, `gradientTransform="rotate(${angle} .5 .5)"`);
function gradient(id, type, colors, attrs = '') {
  return `<${type}Gradient id="${id}" ${attrs}>${colors
    .map((c, i) => {
      const [color, opacity] = c.split(':');
      return `<stop offset="${round((i * 100) / (colors.length - 1))}%" stop-color="${color}"${opacity ? ` stop-opacity="${opacity}"` : ''}/>`;
    })
    .join('')}</${type}Gradient>`;
}
const metal = linear(
  'metal',
  28,
  '#405b76',
  '#b3d0dd',
  '#ffffff',
  '#7590a0',
  '#304453',
  '#8da0a8',
  '#fff6dd',
  '#916853',
);
const chrome = linear(
  'chrome',
  0,
  '#091a2e',
  '#788f9b',
  '#fffbea',
  '#9ba6b1',
  '#516177',
  '#152335',
  '#987557',
  '#ffe0ae',
  '#3d3a4c',
);
const rim = linear('rim', 90, '#e5faff', '#52687b', '#202b3f', '#101624', '#8a7364');
const panel = linear('panel', 68, '#4b5e71', '#253346', '#151b2c', '#41313a');
const gold = linear('gold', 33, '#643619', '#ffdf97', '#fff5cd', '#cb8151', '#8b4d23');
const dark = '#060c19';
const bolt = `<g id="bolt">${dot(0, 0, 5, dark)}${dot(0, 0, 4, 'metal')}${line('M-2 -2 2 2M-2 2 2 -2', '#1a2635', 1.8)}</g>`;
const screws = (w, h, n = 11) =>
  [
    [n, n],
    [w - n, n],
    [n, h - n],
    [w - n, h - n],
  ]
    .map(([x, y]) => use('bolt', `x="${x}" y="${y}"`))
    .join('');
const deck = (w, h, color = 'panel') =>
  box(-4, 7, w + 8, h, 20, '#020818', 'opacity=".8"') +
  box(0, 0, w, h, 17, color, 'stroke="url(#rim)" stroke-width="3"') +
  box(2, 2, w - 4, h - 4, 15, 'brush') +
  screws(w, h, 15);
const light = (x, y, color) =>
  dot(x, y, 22, 'glow', 'opacity=".45"') +
  dot(x, y, 5, dark) +
  dot(x, y, 3.6, color) +
  dot(x - 1, y - 1, 1, '#fff');
const spindle =
  dot(0, 0, 10, dark) + dot(0, 0, 8, 'metal') + dot(0, 0, 4, 'chrome') + dot(-1, -2, 1.3, '#fff');

function turntable(anim) {
  const vinyl =
    radial('record', '#141836', '#030913', '#151b32', '#090d1a', '#142536', '#070a14') +
    linear('label', 64, '#9efcf9', '#24d8d2', '#437ddc', '#3a3096');
  const disc =
    dot(0, 0, 165, dark) +
    ring(159, 'metal', 6) +
    ring(157, '#f9ffff', 4, 'stroke-dasharray="2 4"') +
    dot(0, 0, 152, 'record') +
    ring(103, '#7e9bb7', 88, 'opacity=".43" stroke-dasharray="0.6 1.2"') +
    path(
      'M-34 -142 Q-3 -152 48 -139L15 -52Q0 -56 -7 -55Z M-30 142 Q13 154 55 135L18 52Q4 57 -6 56Z',
      '#caedff',
      'opacity=".16"',
    ) +
    path('M-9 -147 13 -147 3 -53 -2 -53Z M8 146 25 144 6 50 4 53Z', '#eaffff', 'opacity=".22"') +
    repeat(19, (i) =>
      ring(58 + i * 5, i % 5 === 0 ? '#02050d' : '#94b9d3', i % 5 === 0 ? 2 : 0.8, 'opacity=".30"'),
    ) +
    anim(
      ring(127, '#9adfff', 2, 'stroke-dasharray="61 198 119 421" opacity=".65"') +
        dot(0, 0, 51, 'label') +
        ring(46, '#fff', 1, 'opacity=".6"') +
        text(0, -18, 'NOVA', 16, dark, 'text-anchor="middle" font-weight="900" letter-spacing="2"') +
        text(0, 28, 'A  1', 11, '#f4ffff', 'text-anchor="middle" font-weight="700"') +
        dot(-26, 2, 4, '#f0ffff'),
      'spin',
    ) +
    spindle;
  const arm = anim(
    line('M0 -23V78Q0 88 -8 96L-49 143', dark, 15, 'stroke-linecap="round"') +
      line('M-3 -28V76Q-3 86 -11 93L-52 140', 'metal', 10, 'stroke-linecap="round"') +
      line('M-5 -23V75Q-5 84 -14 93L-53 138', '#ecfcff', 1.7) +
      move(
        -51,
        138,
        box(-12, -9, 24, 37, 4, 'chrome') + box(-8, 18, 16, 11, 2, '#f7aa59') + dot(0, 14, 2, '#fff'),
        ' rotate(42)',
      ) +
      box(-16, -47, 27, 29, 4, 'chrome') +
      dot(-3, 0, 15, 'metal') +
      dot(-3, 0, 9, '#253244'),
    'tone',
  );
  return (
    `<defs>${vinyl}</defs>` +
    move(
      539,
      -29,
      deck(417, 302) +
        move(173, 144, disc) +
        move(361, 77, dot(0, 0, 34, dark) + ring(32, 'metal', 4) + dot(0, 0, 26, 'panel') + arm) +
        box(364, 135, 10, 109, 4, dark) +
        box(357, 202, 24, 18, 2, 'metal') +
        line('M360 211h18', dark, 2) +
        anim(light(348, 241, '#2cf3ec'), 'pulse'),
      ' rotate(-7 210 150)',
    )
  );
}

function cassette(anim) {
  const wheel =
    ring(33, '#6c442d', 15) +
    ring(40, '#090a13', 2) +
    ring(24, 'metal', 5) +
    anim(
      dot(0, 0, 21, '#ebe6d5') +
        dot(0, 0, 16, dark) +
        repeat(6, (i) => g(box(-3, -18, 6, 9, 1, '#f5eddb'), `rotate(${i * 60})`)) +
        dot(0, -19, 2, '#e58142'),
      'spin',
    ) +
    dot(0, 0, 6, '#24334a');
  const film =
    box(0, 0, 379, 223, 15, 'panel', 'stroke="url(#rim)" stroke-width="4"') +
    box(14, 13, 350, 158, 11, '#fff2ce') +
    box(14, 61, 350, 90, 1, '#e96542') +
    box(14, 142, 350, 14, 1, '#14baca') +
    box(20, 20, 34, 34, 5, dark) +
    text(37, 45, 'A', 22, '#fff5d5', 'text-anchor="middle" font-weight="900"') +
    text(72, 44, 'NOVA  /  PUBLIC', 17, '#1a2435', 'letter-spacing="2" font-weight="900"') +
    text(296, 45, 'C90', 20, '#943729', 'font-weight="900"') +
    box(45, 69, 290, 72, 34, '#422533', 'stroke="#fff8da" stroke-width="2"') +
    box(51, 74, 278, 61, 31, dark) +
    box(130, 85, 119, 42, 4, '#2e455c') +
    box(135, 90, 109, 22, 3, '#10182e') +
    repeat(11, (i) => box(141 + i * 9.6, 113, 1.4, i % 5 ? 6 : 10, 0, '#dde3d0')) +
    move(87, 105, wheel) +
    move(293, 105, wheel) +
    path('M57 223 72 178H306L322 223Z', 'panel', 'stroke="#647385" stroke-width="2"') +
    repeat(4, (i) => dot(100 + i * 58, 204, 8, dark) + dot(100 + i * 58, 204, 5, 'chrome')) +
    screws(379, 223, 9);
  const back =
    box(0, 0, 379, 223, 15, '#162835', 'stroke="url(#metal)" stroke-width="4"') +
    box(13, 13, 354, 152, 12, '#65e0e9') +
    text(324, 42, 'B', 24, dark, 'font-weight="900"') +
    text(139, 42, 'PRIVATE', 15, dark, 'font-weight="900" letter-spacing="2"') +
    box(13, 56, 354, 90, 0, '#136bbb') +
    box(19, 126, 346, 12, 0, '#1cc7c4') +
    screws(379, 223);
  return (
    move(605, -7, back, ' rotate(14 190 115)') +
    move(
      520,
      29,
      box(2, 9, 380, 227, 20, '#020614', 'opacity=".8"') +
        film +
        path('M52 13H230L188 61H14V52Z', '#fff', 'opacity=".18"'),
      ' rotate(-10 190 115)',
    )
  );
}

function meters(anim) {
  const window = radial('lamp', '#fff9cf', '#ffd58d', '#da8849', '#865334');
  function vu(side, needle) {
    const scale = repeat(29, (i) =>
      g(
        line(`M0 -139v${i % 4 === 0 ? 17 : 8}`, i > 21 ? '#ab3619' : '#232433', i % 4 === 0 ? 3 : 1.45),
        `rotate(${-39 + i * 2.78})`,
      ),
    );
    return (
      box(0, 0, 215, 162, 10, dark, 'stroke="url(#rim)" stroke-width="4"') +
      box(8, 8, 199, 139, 6, 'lamp') +
      line('M22 69 Q106 2 193 69', '#41332b', 2) +
      line('M154 47Q172 52 193 69', '#ab3414', 5) +
      move(107, 165, scale) +
      text(106, 25, 'VU', 14, '#4f342b', 'text-anchor="middle" font-weight="800"') +
      text(28, 96, '−20', 14, dark) +
      text(126, 69, '0', 13, dark) +
      text(162, 94, '+3', 14, '#a2361a') +
      text(32, 129, side, 16, '#744a2d', 'text-anchor="middle" font-weight="800"') +
      move(107, 156, anim(line('M0 0V-122', '#60281f', 3.2) + line('M1 0V-122', '#ca462b', 1.6), needle)) +
      path('M8 13H185L10 111Z', '#fff', 'opacity=".14"') +
      box(73, 139, 68, 22, 6, 'panel') +
      dot(107, 149, 7, 'metal') +
      line('M104 148 110 150', dark, 2)
    );
  }
  return (
    `<defs>${window}</defs>` +
    move(
      493,
      3,
      deck(478, 228) +
        move(17, 21, vu('L', 'left')) +
        move(246, 21, vu('R', 'right')) +
        text(24, 207, 'STEREO', 12, '#c7e7ee', 'letter-spacing="3"') +
        line('M121 202H356', '#74839a', 2) +
        anim(light(387, 202, '#ffc44e'), 'pulse') +
        anim(light(419, 202, '#56eec2'), 'slow'),
    )
  );
}

function microphone(anim) {
  const lamps = repeat(15, (i) =>
    move(
      510 + i * 34,
      186 - ((i * 37) % 127),
      anim(
        dot(0, 0, 22 + (i % 3) * 4, 'glow') +
          dot(0, 0, 4 + (i % 8), i % 2 ? '#ffbe73' : '#adf8ff', 'opacity=".67"'),
        i % 3 ? 'pulse' : 'slow',
      ),
    ),
  );
  const beam = path('M-30 235 -6 -80 23 -80 126 235Z', 'ray', 'opacity=".64"');
  const grille =
    box(-76, -104, 152, 195, 54, 'chrome', 'stroke="url(#metal)" stroke-width="3"') +
    box(-64, -93, 128, 166, 49, dark) +
    box(-62, -92, 124, 165, 44, 'mesh') +
    repeat(9, (i) =>
      g(
        line(
          `M${-71 + Math.max(0, 3 - i) * 4} ${-70 + i * 16} Q0 ${-64 + i * 16} ${71 - Math.max(0, 3 - i) * 4} ${-70 + i * 16}`,
          'chrome',
          9,
          'stroke-linecap="round"',
        ),
      ),
    ) +
    box(-10, -100, 20, 183, 8, 'metal') +
    box(-4, -91, 8, 138, 4, '#203447') +
    box(-19, -23, 38, 38, 8, 'gold') +
    box(-15, -19, 30, 30, 6, '#0a1b2d') +
    line('M-9 1V-10L0 1L9 -10V1', '#7cfaf4', 3.6, 'stroke-linejoin="round"') +
    repeat(5, (i) => box(-23 + i * 10, 68, 6, 15, 3, '#1b2937'));
  const mount =
    line('M-99 5V86Q-99 127 -52 127H52Q99 127 99 86V5', 'chrome', 17, 'stroke-linecap="round"') +
    line('M-97 2V83Q-97 125 -48 125H49Q97 125 97 85V5', '#faf2e8', 2) +
    repeat(2, (i) => move(i ? 95 : -95, 5, box(-18, -20, 36, 41, 8, 'chrome') + use('bolt'))) +
    box(-16, 121, 32, 95, 7, 'chrome');
  return (
    `<defs>${linear('ray', 90, '#9bffff:.64', '#0084c8:.04')}<pattern id="mesh" width="5" height="5" patternUnits="userSpaceOnUse"><circle r="1.3" cx="2" cy="2" fill="#4e6476"/></pattern></defs>` +
    move(611, 0, anim(beam, 'beam')) +
    move(855, 0, anim(beam, 'tone')) +
    lamps +
    move(738, 97, mount + grille, ' rotate(-13)')
  );
}

function patchbay(anim) {
  const console =
    deck(494, 292) +
    repeat(6, (i) =>
      move(
        44 + 81 * i,
        73,
        ring(31, '#6c92a7', 2, 'stroke-dasharray="2 5"') +
          dot(0, 0, 26, dark) +
          anim(
            dot(0, 0, 22, 'panel') +
              ring(21, 'metal', 2) +
              line('M0 -3V-23', i % 2 ? '#ffd176' : '#80f4fe', 4),
            i % 2 ? 'adjust' : 'right',
          ) +
          repeat(2, (k) =>
            move(
              0,
              58 + k * 55,
              dot(0, 0, 18, dark) + dot(0, 0, 15, 'metal') + dot(0, 0, 11, '#172235') + dot(0, 0, 8, dark),
            ),
          ) +
          text(0, 226, 'CH 0' + (i + 1), 11, '#b2d4e8', 'text-anchor="middle"') +
          anim(light(0, -45, i % 2 ? '#ffd27a' : '#5dfdd0'), i % 3 ? 'pulse' : 'slow'),
      ),
    );
  function cord(x1, y1, x2, y2, bend, color) {
    const route = `M${x1} ${y1} C${x1 + 20} ${bend} ${x2 - 20} ${bend} ${x2} ${y2}`;
    const end = (x, y) =>
      move(
        x,
        y,
        dot(0, 0, 15, dark) +
          dot(0, 0, 13, 'metal') +
          dot(0, 0, 10, color) +
          dot(-3, -3, 3, '#fff', 'opacity=".6"') +
          box(-7, 4, 14, 21, 4, color) +
          repeat(3, (i) => line(`M-6 ${7 + 5 * i}h12`, dark, 1.5, 'opacity=".53"')),
      );
    return (
      line(route, dark, 19, 'opacity=".74" transform="translate(2 4)"') +
      line(route, color, 14) +
      line(route, '#fff', 2.4, 'opacity=".54" transform="translate(0 -3)"') +
      anim(line(route, '#f0ffff', 3, 'stroke-linecap="round" stroke-dasharray="32 500"'), 'signal') +
      end(x1, y1) +
      end(x2, y2)
    );
  }
  return move(
    493,
    -19,
    console +
      cord(44, 131, 287, 186, 288, '#1ddbd8') +
      cord(206, 131, 449, 131, 256, '#fb995a') +
      cord(125, 186, 368, 186, 330, '#a080ff'),
    ' rotate(-6 240 146)',
  );
}

function tape(anim) {
  const reel =
    dot(0, 0, 119, dark) +
    ring(113, 'metal', 7) +
    dot(0, 0, 103, '#211826') +
    ring(88, '#573e39', 20, 'stroke-dasharray="1 2"') +
    anim(
      ring(101, 'metal', 15) +
        dot(0, 0, 44, 'metal') +
        repeat(3, (i) =>
          g(
            path('M-16 -34Q-38 -85 -57 -89L54 -91Q26 -76 19 -31Z', 'metal') +
              dot(0, -74, 8, '#171728') +
              dot(0, -74, 4, 'gold'),
            `rotate(${i * 120})`,
          ),
        ) +
        ring(37, '#4d566c', 2) +
        ring(32, '#e6f5ff', 1) +
        dot(0, -102, 5, '#ff9264'),
      'reel',
    ) +
    dot(0, 0, 25, 'chrome') +
    spindle;
  return move(
    479,
    -46,
    deck(509, 331) +
      line('M22 130Q14 248 184 271H320Q480 249 489 130', '#9b6040', 6) +
      move(133, 130, reel) +
      move(374, 130, reel) +
      repeat(2, (i) => move(i ? 411 : 91, 248, dot(0, 0, 21, dark) + ring(17, 'metal', 6) + spindle)) +
      box(156, 239, 196, 58, 9, dark, 'stroke="url(#metal)" stroke-width="3"') +
      text(175, 266, 'PLAY', 15, '#c0fbee', 'letter-spacing="4" font-weight="900"') +
      anim(light(247, 260, '#54ffca'), 'pulse') +
      repeat(8, (i) => box(268 + 9 * i, 253, 6, 13, 1, i >= 6 ? '#ff825b' : '#efc177')),
    ' rotate(4 250 147)',
  );
}

// All animation is native CSS inside the SVG; no filters, external styles,
// remote fonts, or browser scripts. Pause at the illustrated pose for reduced motion.
const animations = {
  spin: ['3.2s linear', 'to{transform:rotate(360deg)}'],
  reel: ['4.8s linear', 'to{transform:rotate(360deg)}'],
  left: [
    '2.8s ease-in-out',
    '0%,100%{transform:rotate(-27deg)}19%,53%{transform:rotate(9deg)}36%{transform:rotate(-11deg)}65%{transform:rotate(-21deg)}79%{transform:rotate(14deg)}',
  ],
  right: [
    '3.1s ease-in-out',
    '0%,100%{transform:rotate(-21deg)}18%{transform:rotate(-5deg)}31%,72%{transform:rotate(18deg)}48%{transform:rotate(-12deg)}84%{transform:rotate(3deg)}',
  ],
  tone: ['9s ease-in-out', '50%{transform:rotate(6deg)}'],
  beam: ['7s ease-in-out', '0%,100%{transform:rotate(-18deg)}50%{transform:rotate(14deg)}'],
  adjust: ['7s ease-in-out', '0%,100%{transform:rotate(-65deg)}35%,50%{transform:rotate(32deg)}'],
  pulse: ['2.7s ease-in-out', '50%{opacity:.38}'],
  slow: ['4.6s ease-in-out', '50%{opacity:.24}'],
  signal: ['3.4s linear', 'to{stroke-dashoffset:-532}'],
  mark: ['6s ease-in-out', '0%,100%{stroke-dashoffset:125}50%{stroke-dashoffset:-425}'],
};
const chapters = [
  [
    'A1',
    'first-spin',
    'First spin',
    'Enter the museum',
    'A stylus follows a spinning vinyl record.',
    turntable,
    '#44eadc',
    '#3759af',
  ],
  [
    'A2',
    'two-sides',
    'Side A / Side B',
    'Public exhibit, private archive',
    'Two cassettes separate the public exhibit from a private archive.',
    cassette,
    '#ffba82',
    '#da6847',
  ],
  [
    'A3',
    'signal-check',
    'Signal check',
    'Trace a claim to its source',
    'Two amber level meters respond to different signals.',
    meters,
    '#fdd585',
    '#ae6344',
  ],
  [
    'B1',
    'on-stage',
    'On stage',
    'Meet the artists',
    'Stage lights cross behind a chrome microphone.',
    microphone,
    '#71dafa',
    '#176f93',
  ],
  [
    'B2',
    'signal-path',
    'Signal path',
    'From raw files to rooms',
    'Three patch cables carry signals between studio modules.',
    patchbay,
    '#a4f7d6',
    '#395fa3',
  ],
  [
    'B3',
    'rewind',
    'Rewind',
    'Lessons from the build',
    'A reel-to-reel tape machine plays the last chapter.',
    tape,
    '#ffc499',
    '#9a586e',
  ],
];
export const studioNames = chapters.map((chapter) => chapter[1]);

function banner([side, , title, note, alt, draw, ink, ambient], live) {
  const used = new Set();
  const anim = (shape, key) => {
    used.add(key);
    return live ? g(shape, '', `class="${key}"`) : shape;
  };
  const scene = draw(anim);
  const flourish = 'M44 191H90L98 183L104 205L115 167L123 199L135 179L145 195L153 191H414';
  const accent =
    line(flourish, ink, 2.6, 'opacity=".37"') +
    anim(line(flourish, ink, 3, 'stroke-dasharray="100 1000" stroke-linecap="round"'), 'mark');
  const style = live
    ? `<style>
${[...used].map((key) => `.${key}{animation:${key} ${animations[key][0]} infinite}@keyframes ${key}{${animations[key][1]}}`).join('\n')}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="236" viewBox="0 0 1000 236" role="img" aria-labelledby="title description">
<title id="title">Nova Music Lab · ${title}</title><desc id="description">${note}. ${alt}</desc>
${style}
<defs>
<clipPath id="frame"><rect width="1000" height="236" rx="24"/></clipPath>
${linear('sky', 8, '#081d30', '#0b223d', '#141b33', ambient)}
${radial('glow', ink + ':.9', ink + ':.17', ink + ':0')}
${linear('shade', 0, '#06172c:.2', '#05152b:0', '#000b19:.10')}
${metal}${chrome}${rim}${panel}${gold}${bolt}
<pattern id="brush" width="3" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h3" stroke="#fff" opacity=".12"/></pattern>
</defs>
<g clip-path="url(#frame)" font-family="Segoe UI,Arial,sans-serif">
${box(0, 0, 1000, 236, 0, 'sky')}
${dot(733, 99, 340, 'glow', 'opacity=".65"')}
${line('M0 209Q390 245 528 13T1020 112M50 247Q381 287 541 32T1014 205', ink, 1.7, 'opacity=".16"')}
${scene}
${box(0, 0, 1000, 236, 0, 'shade')}
${box(44, 32, 49, 28, 7, ink)}${text(69, 52, side, 18, dark, 'text-anchor="middle" font-weight="900"')}
${text(109, 53, 'NOVA MUSIC LAB', 19, ink, 'font-weight="700" letter-spacing="4"')}
${text(41, 123, title, 56, '#fff9ed', 'font-weight="800" letter-spacing="-1.8"')}
${text(44, 160, note, 24, '#cde4f1', 'font-weight="500"')}
${accent}
${box(1, 1, 998, 234, 23, 'none', `stroke="${ink}" stroke-width="2" opacity=".46"`)}
</g></svg>
`;
}

export function studioArt() {
  return chapters.flatMap((chapter) =>
    [true, false].map((live) => ({
      name: chapter[1] + (live ? '.svg' : '-still.svg'),
      image: banner(chapter, live),
    })),
  );
}

if (import.meta.url.startsWith('file:') && process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = fileURLToPath(new URL('../assets/readme/studio/', import.meta.url));
  const check = process.argv.includes('--check');
  if (!check) mkdirSync(folder, { recursive: true });
  for (const { name, image } of studioArt()) {
    if (check) {
      if (readFileSync(folder + name, 'utf8').replaceAll('\r\n', '\n') !== image)
        throw Error('Outdated artwork: ' + name);
    } else writeFileSync(folder + name, image, 'utf8');
  }
  console.log(check ? 'Studio chapters match.' : 'Six studio chapters and their stills rendered.');
}
