import {
  addLight,
  bloom,
  calmFloor,
  clamp,
  field,
  glow,
  grain,
  layerOf,
  lerp,
  makeRamp,
  mist,
  mixHex,
  person,
  place,
  printInks,
  reflect,
  rgba,
  rgbOf,
  rim,
  shade,
  sky,
  smooth,
  stars,
  sweep,
  TAU,
  tint,
  trace,
  traceCurve,
  vignette,
  wash,
  type Point,
  type Stage,
} from './toolkit';

/** A dish that listens, seen slightly from below. `turn` is where it points. */
function dish(
  s: Stage,
  centre: Point,
  size: number,
  turn: number,
  ground: number,
  inks: { shell: string; bowl: string; lit: string; edge: string },
): void {
  const { g, c } = s;
  const axis: Point = [Math.cos(turn), Math.sin(turn)];
  const across: Point = [-axis[1], axis[0]];
  const flat = 0.46;
  const at = (a: number, b: number): Point => [
    centre[0] + across[0] * a * size + axis[0] * b * size,
    centre[1] + across[1] * a * size + axis[1] * b * size,
  ];
  const hub = at(0.02, -0.5);
  const legs: Point[] = [[-0.5, 0], [0.5, 0], [-0.2, 0], [0.24, 0]];
  const yoke: Point = [hub[0] + size * 0.05, hub[1] + size * 0.3];

  const body = layerOf(s, d => {
    d.strokeStyle = inks.shell;
    d.fillStyle = inks.shell;
    d.lineJoin = 'round';
    // Alidade: two triangular frames with their braces.
    d.lineWidth = size * 0.032;
    const feet = legs.map(([dx]) => [yoke[0] + dx * size, ground] as Point);
    for (const foot of feet) {
      d.beginPath();
      d.moveTo(...yoke);
      d.lineTo(...foot);
      d.stroke();
    }
    d.lineWidth = size * 0.014;
    for (let step = 1; step <= 5; step += 1) {
      const t = step / 6;
      const row = feet.map(foot => [lerp(yoke[0], foot[0], t), lerp(yoke[1], foot[1], t)] as Point);
      const next = feet.map(foot => [lerp(yoke[0], foot[0], t + 1 / 6), lerp(yoke[1], foot[1], t + 1 / 6)] as Point);
      d.beginPath();
      d.moveTo(...row[0]);
      d.lineTo(...row[1]);
      d.moveTo(...row[0]);
      d.lineTo(...next[3]);
      d.moveTo(...row[1]);
      d.lineTo(...next[2]);
      d.stroke();
    }
    d.fillRect(yoke[0] - size * 0.6, ground - size * 0.045, size * 1.2, size * 0.06);
    d.fillRect(yoke[0] - size * 0.72, ground - size * 0.13, size * 0.24, size * 0.14);
    trace(d, [at(-0.16, -0.36), at(0.16, -0.36), [yoke[0] + size * 0.1, yoke[1] + size * 0.05], [yoke[0] - size * 0.12, yoke[1] + size * 0.02]]);
    d.fill();
    // Back of the bowl.
    d.beginPath();
    d.moveTo(...at(-1, 0));
    d.bezierCurveTo(...at(-0.86, -0.3), ...at(-0.36, -0.52), ...at(0, -0.52));
    d.bezierCurveTo(...at(0.36, -0.52), ...at(0.86, -0.3), ...at(1, 0));
    d.closePath();
    d.fill();
  });
  wash(body, s, centre[1] - size, ground, [[0, inks.shell], [0.7, mixHex(inks.shell, inks.edge, 0.12)], [1, mixHex(inks.shell, '#000000', 0.3)]]);
  place(s, body);
  // Ribs of the back.
  g.save();
  g.strokeStyle = rgba(inks.edge, 0.34);
  g.lineWidth = Math.max(0.6, size * 0.005);
  for (let index = -6; index <= 6; index += 1) {
    const t = index / 7;
    g.beginPath();
    g.moveTo(...at(t, 0));
    g.quadraticCurveTo(...at(t * 0.78, -0.42), ...at(t * 0.12, -0.52));
    g.stroke();
  }
  g.restore();
  rim(s, body, [0.95, 0.18], Math.max(1.4, size * 0.018), inks.edge, 0.9);

  // Inside of the bowl.
  g.save();
  g.translate(...centre);
  g.rotate(Math.atan2(across[1], across[0]));
  g.beginPath();
  g.ellipse(0, 0, size, size * flat, 0, 0, TAU);
  const shine = g.createRadialGradient(-size * 0.34, -size * 0.08, size * 0.05, 0, 0, size);
  shine.addColorStop(0, inks.lit);
  shine.addColorStop(0.42, mixHex(inks.lit, inks.bowl, 0.62));
  shine.addColorStop(1, inks.bowl);
  g.fillStyle = shine;
  g.fill();
  g.clip();
  g.strokeStyle = rgba(c.deep, 0.5);
  g.lineWidth = Math.max(0.5, size * 0.006);
  for (const ring of [0.24, 0.46, 0.66, 0.84]) {
    g.beginPath();
    g.ellipse(0, size * flat * 0.06 * (1 - ring), size * ring, size * flat * ring, 0, 0, TAU);
    g.stroke();
  }
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * TAU;
    g.beginPath();
    g.moveTo(0, size * flat * 0.06);
    g.lineTo(Math.cos(angle) * size, Math.sin(angle) * size * flat);
    g.stroke();
  }
  g.restore();
  g.save();
  g.translate(...centre);
  g.rotate(Math.atan2(across[1], across[0]));
  g.strokeStyle = inks.edge;
  g.lineWidth = Math.max(1.2, size * 0.014);
  g.beginPath();
  g.ellipse(0, 0, size, size * flat, 0, 0, TAU);
  g.stroke();
  g.restore();

  // Feed on its struts.
  const focus = at(0, 0.92);
  g.strokeStyle = mixHex(inks.shell, inks.edge, 0.3);
  g.lineWidth = Math.max(1, size * 0.011);
  for (const [a, b] of [[-0.72, 0], [0.72, 0], [-0.1, -0.36], [0.16, 0.3]] as const) {
    const foot: Point = [
      centre[0] + across[0] * a * size + axis[0] * b * size * flat,
      centre[1] + across[1] * a * size + axis[1] * b * size * flat,
    ];
    g.beginPath();
    g.moveTo(...foot);
    g.lineTo(...focus);
    g.stroke();
  }
  g.fillStyle = inks.shell;
  g.beginPath();
  g.arc(focus[0], focus[1], size * 0.056, 0, TAU);
  g.fill();
  glow(g, focus[0], focus[1], size * 0.34, c.accent, 0.95);
  glow(g, focus[0], focus[1], size * 0.09, '#ffffff', 1);
}

/** A radio telescope in the desert, pointed at the sky. */
export async function telescope(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hz = 988;
  await sky(s, {
    horizon: hz,
    stops: [
      [0, mixHex(c.deep, '#000000', 0.3)], [0.36, c.deep], [0.62, c.dark], [0.82, c.mid],
      [0.95, mixHex(c.mid, c.hot, 0.72)], [1, mixHex(c.hot, c.light, 0.4)],
    ],
    light: [690, hz + 30],
    spread: [560, 190],
    weather: 0.1,
    reach: 0.3,
  });
  // The river of stars crosses the sheet behind the dish.
  const [dust, core] = [rgbOf(mixHex(c.mid, c.light, 0.5)), rgbOf(c.light)];
  await field(s, { detail: 360, box: [0, 0, W, 900], blend: 'screen' }, (x, y, out) => {
    const along = (x * 0.62 + y * 0.78 - 560) / 240;
    const bend = s.n.fbm(x / 420 + 2, y / 420, 3) * 0.7;
    const band = Math.exp(-((along + bend) ** 2));
    const cloud = s.n.fbm(x / 130 + 7, y / 130, 5);
    const lane = smooth(-0.1, 0.34, s.n.fbm(x / 190 + 31, y / 120 + 5, 5));
    const fade = 1 - smooth(520, 880, y);
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    addLight(out, dust, band * (0.3 + cloud * 0.6) * fade * (1 - lane * 0.6));
    addLight(out, core, Math.exp(-(((along + bend) / 0.34) ** 2)) * clamp(0.16 + cloud * 0.5) * fade * (1 - lane * 0.75));
  });
  stars(s, 760, 880, c.light, 0.95);
  glow(g, 700, hz + 20, 620, c.hot, 0.62, { sy: 0.34 });

  const dunes = async (
    base: number, tall: number, scale: number, seed: number, ink: string, edge: string, width: number,
  ) => {
    const line: Point[] = [];
    for (let x = -20; x <= W + 20; x += 5) {
      line.push([x, base - tall * (s.n.fbm(x / scale + seed, seed, 3) + 0.42) - Math.abs(s.n.noise(x / (scale * 0.7) + seed * 3, 4)) * tall * 0.4]);
    }
    const shape = layerOf(s, d => {
      d.fillStyle = ink;
      trace(d, [[-20, 1520], ...line, [W + 20, 1520]]);
      d.fill();
    });
    wash(shape, s, base - tall, base + 260, [[0, ink], [1, mixHex(ink, '#000000', 0.55)]]);
    place(s, shape);
    rim(s, shape, [0.62, -0.78], width, edge, 0.85);
  };
  await dunes(hz + 2, 54, 330, 5.2, mixHex(c.dark, c.mid, 0.45), mixHex(c.hot, c.light, 0.3), 2.4);
  const turn = -2.13;
  const far = { shell: mixHex(c.deep, c.dark, 0.8), bowl: mixHex(c.dark, c.mid, 0.5), lit: mixHex(c.mid, c.light, 0.4), edge: mixHex(c.hot, c.light, 0.25) };
  dish(s, [136, 884], 58, turn, hz - 6, far);
  dish(s, [884, 900], 42, turn, hz - 8, far);
  dish(s, [516, 560], 322, turn, hz + 22, {
    shell: mixHex(c.deep, '#000000', 0.15),
    bowl: mixHex(c.dark, c.deep, 0.3),
    lit: mixHex(c.light, c.mid, 0.28),
    edge: mixHex(c.hot, c.light, 0.35),
  });
  await dunes(hz + 74, 62, 420, 9.7, mixHex(c.deep, c.dark, 0.35), c.hot, 3);
  person(g, 246, hz + 48, 62, mixHex(c.deep, '#000000', 0.5));
  glow(g, 258, hz + 20, 74, c.light, 0.8);
  await dunes(hz + 190, 70, 520, 14.1, mixHex(c.deep, '#000000', 0.25), mixHex(c.hot, c.dark, 0.5), 2.4);

  calmFloor(s, 1030, 0.86);
  bloom(s, 0.34, 22);
  vignette(s, 0.5, 520, 620);
  await printInks(s, 0.22);
  grain(s, 0.42);
}

/** A theatre with the house lights down. The twelve footlights are the months. */
export async function theatre(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const left = 148;
  const right = W - left;
  const springY = 452;
  const crown = 226;
  const stageY = 992;
  const arch = (grow = 0): Point[] => {
    const points: Point[] = [[left - grow, stageY + 30], [left - grow, springY]];
    for (let step = 0; step <= 40; step += 1) {
      const angle = Math.PI + (step / 40) * Math.PI;
      points.push([500 + Math.cos(angle) * (500 - left + grow), springY + Math.sin(angle) * (springY - crown + grow)]);
    }
    points.push([right + grow, springY], [right + grow, stageY + 30]);
    return points;
  };

  // The house: plaster, boxes and their small lamps.
  const plaster = makeRamp([[0, mixHex(c.deep, '#000000', 0.45)], [0.5, c.deep], [0.84, c.dark], [1, mixHex(c.dark, c.mid, 0.6)]]);
  await field(s, { detail: 300 }, (x, y, out) => {
    const distance = Math.hypot((x - 500) / 470, (y - 560) / 560);
    const relief = Math.abs(Math.sin(x / 21)) ** 8 * 0.06 + Math.abs(Math.sin(y / 58)) ** 14 * 0.08;
    shade(out, plaster, 0.95 - distance * 0.55 + s.n.fbm(x / 90, y / 90, 4) * 0.12 + relief);
  });

  // Inside the frame: darkness, one beam and its dust.
  g.save();
  trace(g, arch());
  g.clip();
  g.fillStyle = mixHex(c.deep, '#000000', 0.55);
  g.fillRect(0, 0, W, 1100);
  const beam = rgbOf(mixHex(c.light, c.hot, 0.18));
  await field(s, { detail: 340, box: [left, crown, right - left, stageY - crown], blend: 'screen' }, (x, y, out) => {
    const t = (y - 120) / (stageY - 120);
    const half = 14 + t * 188;
    const inside = Math.exp(-(((x - 500) / half) ** 4));
    const dustiness = 0.72 + s.n.fbm(x / 66 + 3, y / 110, 4) * 0.7;
    const amount = inside * (0.62 - t * 0.3) * dustiness;
    out[0] = beam[0] * amount;
    out[1] = beam[1] * amount;
    out[2] = beam[2] * amount;
  });
  glow(g, 500, stageY - 34, 300, c.light, 0.95, { sy: 0.2 });
  glow(g, 500, stageY - 60, 420, c.hot, 0.5, { sy: 0.5 });

  // Velvet: folds that gather where the cord holds them.
  const velvet = makeRamp([
    [0, mixHex(c.deep, '#000000', 0.3)], [0.34, c.dark], [0.68, c.mid], [0.9, mixHex(c.mid, c.hot, 0.6)], [1, mixHex(c.hot, c.light, 0.3)],
  ]);
  const cord = 742;
  const reach = (y: number) => {
    if (y < cord) {
      const t = clamp((y - crown) / (cord - crown));
      return lerp(352, 128, 1 - (1 - t) ** 2.1);
    }
    return 128 + 34 * smooth(cord, cord + 150, y);
  };
  await field(s, { detail: 560, box: [left, crown - 10, right - left, stageY - crown + 20] }, (x, y, out) => {
    const fromEdge = x < 500 ? x - left : right - x;
    const width = reach(y);
    if (fromEdge > width) { out[3] = 0; return; }
    const q = fromEdge / width;
    const pull = Math.exp(-(((y - cord) / 54) ** 2));
    const fold = Math.sin(q * 30 + Math.sin(y / 190 + q * 3) * (1 - pull) * 1.3 + s.n.noise(q * 5, y / 330) * 1.8);
    const light = 0.3 + fold * 0.24 + q ** 2.4 * 0.46 - pull * 0.16 + (1 - clamp((y - crown) / 900)) * 0.04;
    shade(out, velvet, light);
    out[3] = 255 * (1 - smooth(0.985, 1, q));
  });
  for (const side of [-1, 1]) {
    const edge = side < 0 ? left + 2 : right - 2;
    for (const [drop, wide, ink] of [[0, 9, mixHex(c.hot, c.dark, 0.25)], [-3, 3, c.light]] as const) {
      g.strokeStyle = ink;
      g.lineWidth = wide;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(edge, cord - 34 + drop);
      g.quadraticCurveTo(edge - side * 62, cord + 34 + drop, edge - side * 128, cord - 4 + drop);
      g.stroke();
    }
  }
  // Valance over the opening.
  for (let index = 0; index < 7; index += 1) {
    const x = left + ((index + 0.5) / 7) * (right - left);
    const wide = (right - left) / 7;
    const y = springY + Math.sin(Math.PI + ((index + 0.5) / 7) * Math.PI) * (springY - crown) - 16;
    const swag = g.createLinearGradient(x, y, x, y + 120);
    swag.addColorStop(0, mixHex(c.dark, '#000000', 0.35));
    swag.addColorStop(0.72, mixHex(c.mid, c.dark, 0.3));
    swag.addColorStop(1, mixHex(c.hot, c.mid, 0.35));
    g.fillStyle = swag;
    g.beginPath();
    g.moveTo(x - wide * 0.56, y - 60);
    g.quadraticCurveTo(x, y + 205, x + wide * 0.56, y - 60);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Boards of the stage, and the microphone nobody has taken yet.
  const boards = makeRamp([[0, mixHex(c.light, c.hot, 0.45)], [0.3, c.mid], [0.7, c.dark], [1, mixHex(c.deep, '#000000', 0.3)]]);
  await field(s, { detail: 420, box: [0, stageY - 4, W, 92] }, (x, y, out) => {
    const d = (y - stageY + 4) / 92;
    const plank = Math.abs((((x - 500) / (1 + d * 0.5) / 31) % 1 + 1) % 1 - 0.5);
    shade(out, boards, 0.24 + d * 0.5 + Math.abs(x - 500) / 1100 + smooth(0.45, 0.5, plank) * 0.3 + s.n.noise(x / 120, y / 4) * 0.05);
  });
  const mic = layerOf(s, d => {
    d.strokeStyle = mixHex(c.deep, '#000000', 0.5);
    d.fillStyle = d.strokeStyle;
    d.lineWidth = 5;
    d.beginPath();
    d.moveTo(500, stageY + 4);
    d.lineTo(500, 726);
    d.stroke();
    d.beginPath();
    d.ellipse(500, stageY + 5, 40, 8, 0, 0, TAU);
    d.fill();
    d.beginPath();
    d.roundRect(481, 660, 38, 72, 19);
    d.fill();
  });
  place(s, mic);
  rim(s, mic, [-0.5, -0.85], 3, c.light, 1);
  rim(s, mic, [0.8, -0.3], 1.8, c.hot, 0.8);
  g.strokeStyle = rgba(c.light, 0.5);
  g.lineWidth = 1.5;
  for (const y of [676, 689, 702, 715]) {
    g.beginPath();
    g.moveTo(486, y);
    g.lineTo(514, y);
    g.stroke();
  }

  // Bulbs along the frame, and one footlight for each month.
  const bulbs = (points: readonly Point[], every: number, size: number, alpha: number) => {
    let walked = 0;
    let next = every / 2;
    for (let index = 1; index < points.length; index += 1) {
      const [ax, ay] = points[index - 1];
      const [bx, by] = points[index];
      const long = Math.hypot(bx - ax, by - ay);
      while (next <= walked + long) {
        const t = (next - walked) / long;
        const [x, y] = [lerp(ax, bx, t), lerp(ay, by, t)];
        glow(g, x, y, size * 6.4, c.hot, 0.62 * alpha);
        glow(g, x, y, size * 2.6, c.light, 0.95 * alpha);
        g.fillStyle = '#fffaf0';
        g.globalAlpha = alpha;
        g.beginPath();
        g.arc(x, y, size, 0, TAU);
        g.fill();
        g.globalAlpha = 1;
        next += every;
      }
      walked += long;
    }
  };
  g.strokeStyle = mixHex(c.hot, c.dark, 0.5);
  g.lineWidth = 11;
  trace(g, arch(15), false);
  g.stroke();
  g.strokeStyle = mixHex(c.light, c.hot, 0.35);
  g.lineWidth = 2.4;
  trace(g, arch(21), false);
  g.stroke();
  bulbs(arch(15), 47, 6.6, 1);
  bulbs(arch(62), 78, 3.6, 0.55);
  for (let month = 0; month < 12; month += 1) {
    const x = 196 + (month / 11) * 608;
    const power = s.months[month] ?? 0;
    g.fillStyle = mixHex(c.deep, '#000000', 0.4);
    g.beginPath();
    g.arc(x, stageY + 92, 17, Math.PI, TAU);
    g.fill();
    glow(g, x, stageY + 80, 26 + power * 120, c.hot, 0.34 + power * 0.6);
    glow(g, x, stageY + 80, 12 + power * 26, c.light, 0.3 + power * 0.7);
  }

  // The stalls, empty and dark.
  for (let row = 0; row < 7; row += 1) {
    const y = 1136 + row * 62 + row * row * 3;
    const wide = 74 + row * 13;
    const shift = row % 2 ? wide / 2 : 0;
    for (let x = -wide + shift; x < W + wide; x += wide) {
      const sag = ((x - 500) / 500) ** 2 * 18;
      g.fillStyle = mixHex(mixHex(c.dark, c.deep, 0.45 + row * 0.07), '#000000', 0.22 + row * 0.07);
      g.beginPath();
      g.roundRect(x + 4, y - sag, wide - 8, 130, 18);
      g.fill();
      g.strokeStyle = rgba(c.hot, 0.3 * (1 - row / 8) * (1 - Math.abs(x - 500) / 800));
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + 18, y - sag + 1);
      g.lineTo(x + wide - 18, y - sag + 1);
      g.stroke();
    }
  }

  calmFloor(s, 1110, 0.8);
  bloom(s, 0.42, 24);
  vignette(s, 0.6, 500, 620);
  await printInks(s, 0.18);
  grain(s, 0.45);
}

/** An empty square before the day begins. One window is still awake. */
export async function square(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const vp: Point = [520, 902];
  await sky(s, {
    horizon: vp[1],
    stops: [[0, mixHex(c.deep, c.dark, 0.7)], [0.34, mixHex(c.dark, c.mid, 0.55)], [0.62, mixHex(c.mid, c.hot, 0.24)], [0.82, mixHex(c.hot, c.light, 0.4)], [1, c.light]],
    light: [540, 860],
    spread: [470, 300],
    weather: 0.16,
    reach: 0.34,
  });
  glow(g, 540, 850, 520, c.hot, 0.62, { sy: 0.66 });
  glow(g, 540, 880, 260, c.light, 0.7, { sy: 0.5 });

  // The far side: a hall with its clock tower.
  const hall = layerOf(s, d => {
    d.fillStyle = mixHex(c.dark, c.mid, 0.34);
    d.fillRect(318, 706, 404, 214);
    trace(d, [[306, 706], [734, 706], [700, 668], [340, 668]]);
    d.fill();
    d.fillRect(468, 392, 104, 330);
    d.fillRect(458, 486, 124, 14);
    d.fillRect(458, 620, 124, 12);
    trace(d, [[456, 394], [584, 394], [540, 318], [524, 196], [516, 196], [500, 318]]);
    d.fill();
  });
  wash(hall, s, 200, 920, [[0, mixHex(c.dark, c.mid, 0.16)], [0.7, mixHex(c.dark, c.mid, 0.52)], [1, mixHex(c.mid, c.light, 0.3)]]);
  place(s, hall);
  rim(s, hall, [0.9, -0.3], 3, c.light, 0.55);
  g.fillStyle = mixHex(c.light, c.hot, 0.25);
  g.beginPath();
  g.arc(520, 552, 33, 0, TAU);
  g.fill();
  g.strokeStyle = mixHex(c.deep, c.dark, 0.4);
  g.lineCap = 'round';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(520, 552);
  g.lineTo(505, 567);
  g.moveTo(520, 552);
  g.lineTo(528, 526);
  g.stroke();
  for (let column = 0; column < 9; column += 1) {
    g.fillStyle = rgba(c.deep, 0.5);
    const x = 338 + column * 42;
    if (x > 440 && x < 580) continue;
    g.beginPath();
    g.roundRect(x, 736, 22, 62, 11);
    g.fill();
    g.beginPath();
    g.roundRect(x - 3, 830, 28, 92, 14);
    g.fill();
  }

  // Two long façades that close the square.
  const facade = (
    near: readonly [number, number, number], far: readonly [number, number, number],
    columns: number, floors: number, ink: string, lit?: readonly [number, number],
  ) => {
    const shape = layerOf(s, d => {
      d.fillStyle = ink;
      trace(d, [[near[0], near[1]], [far[0], far[1]], [far[0], far[2]], [near[0], near[2]]]);
      d.fill();
      trace(d, [[near[0], near[1] - 26], [far[0], far[1] - 8], [far[0], far[1] + 6], [near[0], near[1] + 14]]);
      d.fill();
    });
    wash(shape, s, near[1], near[2], [[0, mixHex(ink, c.mid, 0.16)], [0.5, ink], [1, mixHex(ink, '#000000', 0.3)]]);
    place(s, shape);
    rim(s, shape, [near[0] < far[0] ? 0.9 : -0.9, -0.4], 3, c.light, 0.42);
    // Equal windows, spaced as the eye sees them.
    const at = (u: number, v: number): Point => {
      const k = 1 / (1 + (1 - u) * 2.4);
      const t = (k - 1 / 3.4) / (1 - 1 / 3.4);
      const x = lerp(far[0], near[0], t);
      return [x, lerp(lerp(far[1], near[1], t), lerp(far[2], near[2], t), v)];
    };
    for (let column = 0; column < columns; column += 1) {
      for (let floor = 0; floor < floors; floor += 1) {
        const [u0, u1] = [(column + 0.24) / columns, (column + 0.76) / columns];
        const [v0, v1] = [(floor + 0.3) / (floors + 0.8), (floor + 0.86) / (floors + 0.8)];
        const pane = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
        const awake = lit && lit[0] === column && lit[1] === floor;
        g.fillStyle = awake ? mixHex(c.hot, c.light, 0.5) : rgba(mixHex(c.deep, c.mid, 0.16 + s.r() * 0.16), 0.95);
        trace(g, pane);
        g.fill();
        g.strokeStyle = rgba(c.mid, awake ? 0.2 : 0.24);
        g.lineWidth = 1.2;
        g.stroke();
        if (awake) {
          const [cx, cy] = [(pane[0][0] + pane[2][0]) / 2, (pane[0][1] + pane[2][1]) / 2];
          glow(g, cx, cy, 340, c.hot, 0.72);
          glow(g, cx, cy, 120, c.light, 0.9);
        }
      }
    }
  };
  facade([1046, 214, 1190], [716, 628, 930], 9, 6, mixHex(c.dark, c.deep, 0.35));
  facade([-46, 62, 1236], [322, 566, 934], 9, 8, mixHex(c.deep, c.dark, 0.5), [6, 4]);

  // Wet stones.
  const stone = makeRamp([[0, mixHex(c.deep, '#000000', 0.2)], [0.5, mixHex(c.deep, c.dark, 0.8)], [1, mixHex(c.mid, c.light, 0.35)]]);
  await field(s, { detail: 560, box: [0, vp[1] + 12, W, 1500 - vp[1] - 12] }, (x, y, out) => {
    const d = (y - vp[1]) / 600;
    const z = 1 / (d + 0.02);
    const row = z * 5.4;
    const across = ((x - vp[0]) * z) / 44 + Math.floor(row) * 0.5;
    const joint = Math.min(Math.abs((row % 1) - 0.5), Math.abs((((across % 1) + 1) % 1) - 0.5));
    const sheen = Math.exp(-(((x - 540) / (150 + d * 420)) ** 2)) * (1 - d) ** 1.3;
    shade(out, stone, 0.3 + sheen * 0.62 - smooth(0.42, 0.5, Math.max(Math.abs((row % 1) - 0.5), Math.abs((((across % 1) + 1) % 1) - 0.5))) * 0.2 * (1 - d) + s.n.fbm(x * z * 0.01, z * 2, 3) * 0.2 - d * 0.16 + joint * 0.06);
  });
  reflect(s, vp[1] + 20, { depth: 480, squash: 0.9, wave: 5, alpha: 0.5, fade: 1.1, smear: 16 });
  glow(g, 214, 1206, 250, c.hot, 0.4, { sy: 0.5 });

  const post = layerOf(s, d => {
    d.strokeStyle = mixHex(c.deep, '#000000', 0.3);
    d.fillStyle = d.strokeStyle;
    d.lineWidth = 8;
    d.beginPath();
    d.moveTo(752, 1136);
    d.lineTo(752, 706);
    d.stroke();
    d.lineWidth = 5;
    d.beginPath();
    d.moveTo(714, 730);
    d.quadraticCurveTo(752, 690, 790, 730);
    d.stroke();
    for (const x of [714, 790]) {
      d.beginPath();
      d.arc(x, 748, 17, 0, TAU);
      d.fill();
    }
    d.beginPath();
    d.ellipse(752, 1136, 24, 9, 0, 0, TAU);
    d.fill();
  });
  place(s, post);
  rim(s, post, [-0.8, -0.3], 2.4, c.light, 0.7);
  person(g, 560, 1004, 62, mixHex(c.deep, '#000000', 0.45));
  // A few birds leave the tower.
  g.strokeStyle = rgba(c.deep, 0.85);
  g.lineWidth = 2.6;
  for (let index = 0; index < 11; index += 1) {
    const x = 610 + s.r() * 190;
    const y = 300 + s.r() * 190;
    const w = 8 + s.r() * 10;
    g.beginPath();
    g.moveTo(x - w, y - w * 0.4);
    g.quadraticCurveTo(x - w * 0.3, y - w * 0.5, x, y);
    g.quadraticCurveTo(x + w * 0.3, y - w * 0.5, x + w, y - w * 0.4);
    g.stroke();
  }
  await mist(s, mixHex(c.light, c.mid, 0.3), 900, 60, 0.5, 4);

  calmFloor(s, 1040, 0.93);
  bloom(s, 0.22, 26);
  vignette(s, 0.42, 520, 640);
  await printInks(s, 0.2);
  grain(s, 0.42);
}

/** A Ferris wheel half lost in fog. Each cabin is a month, lit by its plays. */
export async function wheel(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hub: Point = [520, 556];
  const R = 398;
  const turn = -0.16;
  const ground = 1032;
  await sky(s, {
    horizon: 1100,
    stops: [[0, c.deep], [0.34, c.dark], [0.7, mixHex(c.dark, c.mid, 0.72)], [1, c.mid]],
    light: [hub[0], hub[1] + 60],
    spread: [520, 520],
    weather: 0.24,
    reach: 0.42,
  });
  glow(g, hub[0], hub[1], 640, c.hot, 0.3);

  const spoke = (angle: number, radius: number): Point => [hub[0] + Math.cos(angle) * radius, hub[1] + Math.sin(angle) * radius];
  const structure = layerOf(s, d => {
    d.strokeStyle = mixHex(c.deep, c.dark, 0.35);
    d.lineCap = 'round';
    for (const [dx, wide] of [[-212, 17], [212, 17], [-150, 9], [150, 9]] as const) {
      d.lineWidth = wide;
      d.beginPath();
      d.moveTo(...hub);
      d.lineTo(hub[0] + dx, ground + 20);
      d.stroke();
    }
    d.lineWidth = 5;
    for (const t of [0.42, 0.62, 0.82]) {
      d.beginPath();
      d.moveTo(hub[0] - 212 * t, lerp(hub[1], ground + 20, t));
      d.lineTo(hub[0] + 212 * t, lerp(hub[1], ground + 20, t));
      d.stroke();
    }
    d.lineWidth = 9;
    for (const radius of [R, R - 34]) {
      d.beginPath();
      d.arc(hub[0], hub[1], radius, 0, TAU);
      d.stroke();
    }
    d.lineWidth = 3.4;
    for (let index = 0; index < 48; index += 1) {
      const a = (index / 48) * TAU + turn;
      d.beginPath();
      d.moveTo(...spoke(a, R - 34));
      d.lineTo(...spoke(a + TAU / 96, R));
      d.lineTo(...spoke(a + TAU / 48, R - 34));
      d.stroke();
    }
    for (let index = 0; index < 24; index += 1) {
      const a = (index / 24) * TAU + turn;
      d.lineWidth = index % 2 ? 2.4 : 4.6;
      d.beginPath();
      d.moveTo(...spoke(a, 30));
      d.lineTo(...spoke(a, R - 34));
      d.stroke();
    }
    d.fillStyle = d.strokeStyle;
    d.beginPath();
    d.arc(hub[0], hub[1], 38, 0, TAU);
    d.fill();
  });
  place(s, structure);
  rim(s, structure, [-0.5, -0.85], 2, mixHex(c.accent, c.light, 0.4), 0.5);

  const bulb = (x: number, y: number, size: number, color: string, alpha: number) => {
    glow(g, x, y, size * 6, color, 0.5 * alpha);
    glow(g, x, y, size * 2.2, mixHex(color, '#ffffff', 0.5), 0.9 * alpha);
  };
  for (let index = 0; index < 72; index += 1) {
    const a = (index / 72) * TAU + turn;
    bulb(...spoke(a, R), 4.4, index % 6 ? c.hot : c.accent, 0.95);
  }
  for (let index = 0; index < 12; index += 1) {
    const a = (index / 12) * TAU + turn;
    for (let step = 1; step <= 9; step += 1) {
      const t = step / 10;
      bulb(...spoke(a, 40 + t * (R - 74)), 2.6, mixHex(c.accent, c.hot, t), 0.34 + t * 0.4);
    }
  }
  glow(g, hub[0], hub[1], 150, c.accent, 0.85);
  glow(g, hub[0], hub[1], 52, '#ffffff', 0.95);

  // January hangs at the top; the year turns with the clock.
  for (let month = 0; month < 12; month += 1) {
    const a = (month / 12) * TAU - Math.PI / 2 + turn;
    const [x, y] = spoke(a, R + 6);
    const power = s.months[month] ?? 0;
    g.fillStyle = mixHex(c.deep, '#000000', 0.25);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 25, y + 22);
    g.lineTo(x + 25, y + 22);
    g.closePath();
    g.fill();
    g.beginPath();
    g.roundRect(x - 29, y + 20, 58, 50, 12);
    g.fill();
    if (power > 0) {
      glow(g, x, y + 42, 40 + power * 110, c.light, 0.35 + power * 0.6);
      g.fillStyle = rgba(mixHex(c.hot, c.light, 0.35 + power * 0.6), 0.35 + power * 0.65);
      g.beginPath();
      g.roundRect(x - 22, y + 27, 44, 24, 6);
      g.fill();
    }
  }

  // The fairground below.
  const fair = layerOf(s, d => {
    d.fillStyle = mixHex(c.deep, '#000000', 0.2);
    d.fillRect(-20, ground + 8, W + 40, 500);
    for (const [x, w, h] of [[92, 150, 74], [276, 96, 58], [716, 122, 66], [866, 170, 86]] as const) {
      d.fillRect(x - w / 2, ground - h * 0.62, w, h);
      trace(d, [[x - w * 0.62, ground - h * 0.6], [x + w * 0.62, ground - h * 0.6], [x, ground - h * 1.24]]);
      d.fill();
    }
  });
  place(s, fair);
  for (const [x, w, h, tone] of [[92, 150, 74, c.hot], [276, 96, 58, c.accent], [716, 122, 66, c.hot], [866, 170, 86, c.accent]] as const) {
    g.fillStyle = mixHex(tone, c.light, 0.45);
    g.fillRect(x - w * 0.36, ground - h * 0.42, w * 0.72, h * 0.34);
    glow(g, x, ground - h * 0.3, 170, tone, 0.75);
    for (let index = 0; index <= 8; index += 1) bulb(x - w * 0.6 + (index / 8) * w * 1.2, ground - h * 0.6, 2.8, c.light, 0.8);
  }
  person(g, 470, ground + 26, 58, mixHex(c.deep, '#000000', 0.5));
  person(g, 496, ground + 25, 53, mixHex(c.deep, '#000000', 0.5));

  // Fog in front of everything: it eats one side of the wheel.
  const fog = rgbOf(mixHex(c.mid, c.light, 0.34));
  await field(s, { detail: 260, box: [0, 60, W, 1060] }, (x, y, out) => {
    const roll = s.n.fbm(x / 340 + 5, y / 150 + 3, 5);
    const side = smooth(430, 1000, x + roll * 260) * 0.62;
    const low = smooth(700, 1010, y + roll * 120) * 0.72;
    out[0] = fog[0];
    out[1] = fog[1];
    out[2] = fog[2];
    out[3] = 255 * clamp(Math.max(side * (1 - smooth(820, 1100, y) * 0.3), low) * (0.62 + roll * 0.9)) * 0.92 * smooth(60, 330, y);
  });
  reflect(s, ground + 34, { depth: 300, squash: 1.2, wave: 9, alpha: 0.42, fade: 1, smear: 22 });

  calmFloor(s, 1030, 0.92);
  bloom(s, 0.36, 28);
  vignette(s, 0.5, 500, 620);
  await printInks(s, 0.18);
  grain(s, 0.4);
}
