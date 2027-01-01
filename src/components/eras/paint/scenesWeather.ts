import {
  addLight,
  bloom,
  bolt,
  calmFloor,
  clamp,
  clouds,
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
  rain,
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
  trace,
  vignette,
  wash,
  water,
  type Point,
  type Stage,
} from './toolkit';

/** A turning storm above a small lit arena. Lightning falls on the loudest month. */
export async function storm(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hz = 1000;
  const heart: Point = [500, 392];
  const body = makeRamp([
    [0, mixHex(c.deep, '#000000', 0.45)], [0.3, c.deep], [0.52, c.dark], [0.74, c.mid], [0.9, mixHex(c.mid, c.hot, 0.72)], [1, c.light],
  ]);
  const inner = rgbOf(mixHex(c.hot, c.light, 0.35));
  const low = rgbOf(mixHex(c.accent, c.mid, 0.35));
  // The cell is a slow column of cloud: its bands wrap round it, so they are
  // read on a cylinder that narrows towards the ground.
  await field(s, { detail: 500, box: [0, 0, W, hz + 20] }, (x, y, out) => {
    const t = (y - 40) / 600;
    const dx = x - heart[0];
    const ragged = s.n.fbm(x / 210 + 3, y / 90 + 8, 5);
    const deck = s.n.fbm(x / 420 + 21, y / 105 + 2, 5);
    const away = Math.exp(-((Math.hypot(dx / 620, (y - 470) / 420)) ** 2));
    shade(out, body, 0.2 + deck * 0.34 + away * 0.2 - smooth(640, 900, y) * 0.16);
    addLight(out, inner, away * clamp(deck + 0.1) * 0.3);

    const wide = lerp(780, 236, smooth(-0.1, 1, t)) * (1 + ragged * 0.16);
    const q = dx / wide;
    const held = (1 - smooth(0.84, 1.04, Math.abs(q))) * (1 - smooth(0.9, 1.06, t + ragged * 0.08));
    if (held <= 0) return;
    const round = Math.asin(clamp(q, -0.999, 0.999));
    const sag = Math.cos(round) * 0.19;
    const level = t - sag;
    const u = round * 1.5 + level * 1.9;
    const grainy = s.n.fbm(u * 1.5 + 4, level * 8.4 + 1, 5);
    const bands = Math.sin(level * 31 + s.n.fbm(u * 1.1 + 9, level * 4, 4) * 3.4);
    const lit = Math.cos(round + 0.85);
    const value = 0.3 + lit * 0.24 + grainy * 0.42 + bands * 0.095 - smooth(0.62, 1, t) * 0.1;
    const [r, gg, b] = [out[0], out[1], out[2]];
    shade(out, body, value);
    addLight(out, inner, clamp(lit) ** 3 * clamp(0.3 + grainy + bands * 0.3) * 0.5);
    addLight(out, low, Math.exp(-(((t - 0.9) / 0.13) ** 2)) * (0.5 + grainy) * 0.9);
    out[0] = lerp(r, out[0], held);
    out[1] = lerp(gg, out[1], held);
    out[2] = lerp(b, out[2], held);
  });
  // Lightning inside the cloud, and the glow it leaves under the base.
  glow(g, heart[0] + 150, 300, 330, c.hot, 0.55, { sy: 0.6 });
  glow(g, heart[0] - 20, 604, 300, c.accent, 0.5, { sy: 0.24 });
  // Clear strip on the horizon, where the city is.
  g.fillStyle = sweep(g, [0, 776, 0, hz], [[0, rgba(c.hot, 0)], [0.66, rgba(c.hot, 0.24)], [1, rgba(mixHex(c.hot, c.light, 0.5), 0.72)]]);
  g.fillRect(0, 776, W, hz - 776);

  // Curtains of rain on one side.
  g.save();
  g.globalCompositeOperation = 'screen';
  for (let index = 0; index < 90; index += 1) {
    const x = 640 + s.r() * 380;
    g.strokeStyle = rgba(c.mid, 0.05 + s.r() * 0.1);
    g.lineWidth = 3 + s.r() * 9;
    g.beginPath();
    g.moveTo(x + 46, 640 + s.r() * 90);
    g.lineTo(x - 20, hz);
    g.stroke();
  }
  g.restore();

  const strike = 130 + (s.peak / 11) * 740;
  glow(g, strike, 690, 330, c.hot, 0.75);
  bolt(s, [lerp(heart[0], strike, 0.62), 590], [strike, hz - 6], 3.6, c.hot, '#ffffff');
  bolt(s, [lerp(heart[0], strike, 0.2), 520], [strike > 500 ? 224 : 772, 812], 1.7, c.accent, c.light, 1);

  // City lights around a bowl of light.
  const ground = mixHex(c.deep, '#000000', 0.45);
  g.fillStyle = ground;
  g.fillRect(0, hz - 4, W, 520);
  for (let x = -10; x < W; x += 9 + s.r() * 17) {
    const tall = 8 + s.r() ** 3 * 60;
    g.fillStyle = mixHex(ground, c.dark, 0.35);
    g.fillRect(x, hz - tall, 8 + s.r() * 20, tall + 6);
    if (s.r() < 0.5) {
      g.fillStyle = rgba(s.r() < 0.7 ? c.light : c.accent, 0.5 + s.r() * 0.5);
      g.fillRect(x + 3, hz - tall * s.r(), 2.2, 2.2);
    }
  }
  const [ax, ay] = [500, hz + 4];
  for (const [dx, lean] of [[-262, -0.24], [-150, -0.1], [150, 0.1], [262, 0.24]] as const) {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.translate(ax + dx, ay - 74);
    g.rotate(lean);
    g.fillStyle = sweep(g, [0, 0, 0, -520], [[0, rgba(c.accent, 0.62)], [0.4, rgba(c.accent, 0.16)], [1, rgba(c.accent, 0)]]);
    trace(g, [[-5, 0], [5, 0], [66, -520], [-66, -520]]);
    g.fill();
    g.restore();
  }
  glow(g, ax, ay - 40, 430, c.accent, 0.72, { sy: 0.5 });
  const bowl = layerOf(s, d => {
    d.fillStyle = ground;
    d.beginPath();
    d.moveTo(ax - 268, ay - 52);
    d.quadraticCurveTo(ax - 250, ay + 30, ax - 196, ay + 44);
    d.lineTo(ax + 196, ay + 44);
    d.quadraticCurveTo(ax + 250, ay + 30, ax + 268, ay - 52);
    d.closePath();
    d.fill();
    d.lineWidth = 7;
    d.strokeStyle = ground;
    for (const dx of [-262, -150, 150, 262]) {
      d.beginPath();
      d.moveTo(ax + dx, ay - 40);
      d.lineTo(ax + dx, ay - 82);
      d.stroke();
    }
  });
  g.fillStyle = mixHex(c.accent, '#ffffff', 0.55);
  g.beginPath();
  g.ellipse(ax, ay - 52, 262, 26, 0, 0, TAU);
  g.fill();
  place(s, bowl);
  rim(s, bowl, [0, -1], 3, c.light, 0.8);
  g.save();
  g.strokeStyle = rgba(c.accent, 0.42);
  g.lineWidth = 1.6;
  for (let index = -9; index <= 9; index += 1) {
    g.beginPath();
    g.moveTo(ax + index * 27, ay - 34 + Math.abs(index) * -1.2);
    g.lineTo(ax + index * 20, ay + 40);
    g.stroke();
  }
  g.restore();
  for (const dx of [-262, -150, 150, 262]) {
    glow(g, ax + dx, ay - 84, 62, '#ffffff', 1);
    glow(g, ax + dx, ay - 84, 190, c.accent, 0.5, { sy: 0.06 });
  }
  reflect(s, hz + 52, { depth: 400, squash: 1.1, wave: 8, alpha: 0.46, fade: 1, smear: 20 });
  rain(s, { count: 130, box: [0, 420, W, 760], color: c.light, alpha: 0.24, length: 90, lean: -16 });

  calmFloor(s, 1020, 0.9);
  bloom(s, 0.42, 28);
  vignette(s, 0.5, 520, 560);
  await printInks(s, 0.16);
  grain(s, 0.42);
}

/** Snow over lit rooftops. */
export async function snow(s: Stage): Promise<void> {
  const { g, c, W } = s;
  await sky(s, {
    horizon: 860,
    stops: [[0, mixHex(c.deep, '#000000', 0.2)], [0.4, c.deep], [0.74, c.dark], [1, mixHex(c.dark, c.mid, 0.75)]],
    light: [470, 800],
    spread: [520, 300],
    weather: 0.18,
    reach: 0.34,
  });
  glow(g, 470, 800, 620, c.hot, 0.34, { sy: 0.6 });
  glow(g, 840, 720, 420, c.accent, 0.3);

  const towers = (base: number, count: number, tall: number, ink: string, lights: number) => {
    for (let index = 0; index < count; index += 1) {
      const wide = 44 + s.r() * 74;
      const x = (index / count) * (W + 120) - 60 + s.r() * 30;
      const high = tall * (0.45 + s.r() * 0.75);
      g.fillStyle = sweep(g, [0, base - high, 0, base], [[0, ink], [1, mixHex(ink, c.mid, 0.35)]]);
      g.fillRect(x, base - high, wide, high + 80);
      if (s.r() < 0.4) g.fillRect(x + wide * 0.48, base - high - 46, 3, 50);
      for (let wx = x + 7; wx < x + wide - 8; wx += 11) {
        for (let wy = base - high + 12; wy < base - 6; wy += 16) {
          if (s.r() > lights) continue;
          g.fillStyle = rgba(s.r() < 0.72 ? c.hot : c.accent, 0.25 + s.r() * 0.6);
          g.fillRect(wx, wy, 5, 8);
        }
      }
    }
  };
  towers(800, 15, 430, mixHex(c.dark, c.mid, 0.42), 0.1);
  await mist(s, mixHex(c.mid, c.hot, 0.2), 700, 120, 0.5, 1);
  towers(850, 12, 330, mixHex(c.deep, c.dark, 0.85), 0.16);
  await mist(s, mixHex(c.mid, c.light, 0.15), 806, 70, 0.55, 2);

  const white = mixHex(c.light, c.mid, 0.12);
  const shadeBlue = mixHex(c.mid, c.light, 0.34);
  /** A cap of snow with a soft lower edge. */
  const cap = (left: number, right: number, y: number, slope: number, thick: number) => {
    g.beginPath();
    g.moveTo(left - 6, y + slope * (left - right) * 0.5 + thick * 0.55);
    for (let step = 0; step <= 24; step += 1) {
      const t = step / 24;
      const x = lerp(left - 6, right + 6, t);
      const rise = Math.sin(t * Math.PI) ** 0.32;
      g.lineTo(x, y + slope * (x - (left + right) / 2) - thick * rise * (0.82 + s.n.noise(x / 46, y / 40) * 0.24));
    }
    for (let step = 24; step >= 0; step -= 1) {
      const t = step / 24;
      const x = lerp(left - 6, right + 6, t);
      g.lineTo(x, y + slope * (x - (left + right) / 2) + thick * 0.3 * (0.5 + Math.abs(s.n.noise(x / 17, y / 9)) * 1.3));
    }
    g.closePath();
    g.fillStyle = sweep(g, [0, y - thick, 0, y + thick * 0.55], [[0, white], [0.5, mixHex(white, shadeBlue, 0.4)], [1, shadeBlue]]);
    g.fill();
  };

  interface Roof { x: number; w: number; y: number; gable: boolean }
  const rows: ReadonlyArray<{ base: number; roofs: readonly Roof[]; ink: string; thick: number }> = [
    { base: 1010, thick: 20, ink: mixHex(c.deep, c.dark, 0.72), roofs: [
      { x: 40, w: 190, y: 800, gable: false }, { x: 246, w: 168, y: 748, gable: true },
      { x: 430, w: 210, y: 822, gable: false }, { x: 660, w: 150, y: 770, gable: true }, { x: 826, w: 200, y: 806, gable: false },
    ] },
    { base: 1130, thick: 28, ink: mixHex(c.deep, c.dark, 0.42), roofs: [
      { x: -60, w: 250, y: 912, gable: true }, { x: 206, w: 268, y: 956, gable: false },
      { x: 494, w: 210, y: 898, gable: true }, { x: 722, w: 320, y: 946, gable: false },
    ] },
    { base: 1500, thick: 42, ink: mixHex(c.deep, '#000000', 0.15), roofs: [
      { x: -80, w: 420, y: 1086, gable: false }, { x: 372, w: 300, y: 1046, gable: true }, { x: 706, w: 400, y: 1100, gable: false },
    ] },
  ];
  rows.forEach((row, depth) => {
    for (const roof of row.roofs) {
      const peak = roof.gable ? roof.w * 0.3 : 0;
      const middle = roof.x + roof.w / 2;
      g.fillStyle = sweep(g, [0, roof.y - peak, 0, row.base], [[0, row.ink], [1, mixHex(row.ink, '#000000', 0.4)]]);
      trace(g, roof.gable
        ? [[roof.x, row.base + 60], [roof.x, roof.y], [middle, roof.y - peak], [roof.x + roof.w, roof.y], [roof.x + roof.w, row.base + 60]]
        : [[roof.x, row.base + 60], [roof.x, roof.y], [roof.x + roof.w, roof.y], [roof.x + roof.w, row.base + 60]]);
      g.fill();
      const cell = 24 + depth * 12;
      for (let x = roof.x + cell * 0.7; x < roof.x + roof.w - cell; x += cell * 1.5) {
        for (let y = roof.y + cell * (roof.gable ? 0.5 : 1); y < Math.min(row.base, 1180) - cell; y += cell * 1.7) {
          const awake = s.r() < 0.4 - depth * 0.06;
          g.fillStyle = awake ? mixHex(c.hot, c.light, s.r() * 0.5) : mixHex(row.ink, '#000000', 0.45);
          g.fillRect(x, y, cell * 0.72, cell);
          if (awake) {
            glow(g, x + cell * 0.36, y + cell * 0.5, cell * 2.6, c.hot, 0.44);
            g.fillStyle = rgba(row.ink, 0.8);
            g.fillRect(x + cell * 0.33, y, cell * 0.06, cell);
            g.fillRect(x, y + cell * 0.46, cell * 0.72, cell * 0.05);
          }
        }
      }
      if (roof.gable) {
        cap(roof.x - 8, middle + 4, roof.y - peak / 2, -peak / (roof.w / 2), row.thick);
        cap(middle - 4, roof.x + roof.w + 8, roof.y - peak / 2, peak / (roof.w / 2), row.thick);
      } else {
        cap(roof.x - 8, roof.x + roof.w + 8, roof.y, 0, row.thick);
      }
      if (s.r() < 0.8) {
        const x = roof.x + roof.w * (0.2 + s.r() * 0.5);
        const y = roof.y - peak * 0.5;
        const size = 14 + depth * 9;
        g.fillStyle = mixHex(row.ink, '#000000', 0.3);
        g.fillRect(x, y - size * 2.4, size, size * 2.6);
        cap(x - 3, x + size + 3, y - size * 2.4, 0, size * 0.5);
        for (let puff = 0; puff < 7; puff += 1) {
          glow(g, x + size / 2 + puff * size * 0.9 + s.r() * 8, y - size * 2.9 - puff * size * 1.3, size * (1 + puff * 0.5), mixHex(c.mid, c.light, 0.4), 0.2 - puff * 0.022);
        }
      }
    }
  });

  // Neon tubes without a word: a hexagon, a ring and three bars.
  const tube = (draw: () => void, x: number, y: number, reach: number, color: string) => {
    glow(g, x, y, reach, color, 0.85);
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const [wide, tone, alpha] of [[17, color, 0.22], [9, color, 0.75], [3.4, mixHex(color, '#ffffff', 0.78), 1]] as const) {
      g.lineWidth = wide;
      g.strokeStyle = tone;
      g.globalAlpha = alpha;
      draw();
    }
    g.restore();
  };
  const hexagon = (x: number, y: number, size: number) => {
    trace(g, Array.from({ length: 6 }, (_, index) => {
      const a = (index / 6) * TAU + Math.PI / 6;
      return [x + Math.cos(a) * size, y + Math.sin(a) * size] as Point;
    }));
    g.stroke();
  };
  tube(() => { hexagon(600, 838, 46); hexagon(600, 838, 25); }, 600, 838, 320, c.hot);
  tube(() => { g.beginPath(); g.arc(872, 872, 40, 0, TAU); g.stroke(); }, 872, 872, 300, c.accent);
  tube(() => {
    for (const dx of [-26, 0, 26]) {
      g.beginPath();
      g.moveTo(122 + dx, 838);
      g.lineTo(122 + dx, 938);
      g.stroke();
    }
  }, 122, 888, 280, c.accent);

  // A water tank keeps watch.
  const tank = layerOf(s, d => {
    d.fillStyle = mixHex(c.deep, '#000000', 0.25);
    d.strokeStyle = d.fillStyle;
    d.fillRect(326, 618, 112, 104);
    trace(d, [[318, 620], [446, 620], [382, 566]]);
    d.fill();
    d.lineWidth = 8;
    for (const dx of [334, 382, 430]) {
      d.beginPath();
      d.moveTo(dx, 720);
      d.lineTo(dx + (dx - 382) * 0.24, 824);
      d.stroke();
    }
    d.lineWidth = 4;
    d.beginPath();
    d.moveTo(330, 770);
    d.lineTo(434, 790);
    d.moveTo(434, 770);
    d.lineTo(330, 790);
    d.stroke();
  });
  place(s, tank);
  rim(s, tank, [0.9, 0.2], 3.4, c.hot, 0.9);
  cap(314, 384, 594, -0.84, 16);
  cap(380, 450, 594, 0.84, 16);

  // Three depths of snow.
  g.save();
  for (let index = 0; index < 1150; index += 1) {
    const near = s.r() ** 3;
    const x = s.r() * W;
    const y = s.r() * 1260;
    const size = 0.9 + near * 4.4;
    g.globalAlpha = 0.25 + s.r() * 0.65;
    g.fillStyle = s.r() < 0.1 ? mixHex(c.hot, '#ffffff', 0.5) : '#ffffff';
    g.beginPath();
    g.ellipse(x, y, size, size * 1.16, 0.4, 0, TAU);
    g.fill();
  }
  g.restore();
  for (let index = 0; index < 34; index += 1) {
    glow(g, s.r() * W, s.r() * 1150, 12 + s.r() * 26, c.light, 0.3 + s.r() * 0.3);
  }

  calmFloor(s, 1040, 0.92);
  bloom(s, 0.34, 26);
  vignette(s, 0.5, 500, 660);
  await printInks(s, 0.12);
  grain(s, 0.38);
}

/** A platform out at sea, known only by its red lights. */
export async function platform(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hz = 952;
  await sky(s, {
    horizon: hz,
    stops: [[0, mixHex(c.deep, '#000000', 0.35)], [0.42, c.deep], [0.76, c.dark], [1, mixHex(c.dark, c.mid, 0.85)]],
    light: [540, 830],
    spread: [480, 300],
    weather: 0.2,
    reach: 0.32,
  });
  await clouds(s, {
    top: 60, bottom: 470, light: [560, 860], dark: mixHex(c.deep, '#000000', 0.3), lit: mixHex(c.dark, c.mid, 0.6),
    edge: mixHex(c.mid, c.hot, 0.34), cover: 0.06, scale: 420, alpha: 0.86, seed: 4,
  });
  glow(g, 560, 600, 560, c.hot, 0.3);
  await water(s, {
    horizon: hz, light: 556, far: mixHex(c.mid, c.dark, 0.5), near: mixHex(c.deep, '#000000', 0.45), glint: mixHex(c.hot, c.light, 0.3), strength: 0.4,
  });

  const ink = mixHex(c.deep, '#000000', 0.4);
  const lattice = (d: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, cells: number) => {
    const length = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / length;
    const ny = (x1 - x0) / length;
    const at = (t: number, side: number): Point => {
      const w = lerp(w0, w1, t) / 2;
      return [lerp(x0, x1, t) + nx * w * side, lerp(y0, y1, t) + ny * w * side];
    };
    d.lineWidth = 5;
    for (const side of [-1, 1]) {
      d.beginPath();
      d.moveTo(...at(0, side));
      d.lineTo(...at(1, side));
      d.stroke();
    }
    d.lineWidth = 2.6;
    for (let cell = 0; cell < cells; cell += 1) {
      const [t, u] = [cell / cells, (cell + 1) / cells];
      d.beginPath();
      d.moveTo(...at(t, -1));
      d.lineTo(...at(u, 1));
      d.moveTo(...at(t, 1));
      d.lineTo(...at(u, -1));
      d.moveTo(...at(u, -1));
      d.lineTo(...at(u, 1));
      d.stroke();
    }
  };
  const rig = layerOf(s, d => {
    d.fillStyle = ink;
    d.strokeStyle = ink;
    d.lineCap = 'round';
    for (const [x, wide] of [[300, 44], [452, 36], [640, 36], [796, 44]] as const) d.fillRect(x - wide / 2, 690, wide, hz - 660);
    d.lineWidth = 11;
    for (const [a, b] of [[300, 452], [452, 640], [640, 796]] as const) {
      d.beginPath();
      d.moveTo(a, 724);
      d.lineTo(b, hz - 40);
      d.moveTo(b, 724);
      d.lineTo(a, hz - 40);
      d.stroke();
    }
    d.fillRect(236, 646, 624, 52);
    d.fillRect(262, 590, 560, 40);
    d.fillRect(262, 628, 560, 20);
    d.fillRect(290, 512, 190, 92);
    d.fillRect(330, 466, 104, 60);
    d.fillRect(508, 548, 120, 50);
    d.fillRect(700, 528, 132, 70);
    // Landing deck.
    trace(d, [[196, 470], [352, 470], [334, 490], [214, 490]]);
    d.fill();
    d.lineWidth = 6;
    d.beginPath();
    d.moveTo(230, 490);
    d.lineTo(292, 560);
    d.stroke();
    lattice(d, 566, 556, 566, 196, 118, 26, 11);
    d.fillRect(546, 172, 40, 28);
    lattice(d, 770, 536, 930, 262, 22, 12, 11);
    d.lineWidth = 2.4;
    d.beginPath();
    d.moveTo(930, 262);
    d.lineTo(930, 480);
    d.moveTo(930, 262);
    d.lineTo(770, 470);
    d.stroke();
    lattice(d, 264, 620, 82, 436, 20, 10, 9);
  });
  place(s, rig);
  rim(s, rig, [0.35, 0.9], 3, mixHex(c.mid, c.hot, 0.35), 0.75);
  rim(s, rig, [-0.9, -0.2], 2, mixHex(c.accent, c.mid, 0.4), 0.55);

  // Cabins: as many lit windows as months with music.
  const windows: Point[] = [];
  for (let x = 282; x < 812; x += 21) windows.push([x, 604], [x, 662]);
  for (let x = 302; x < 470; x += 21) windows.push([x, 530], [x, 560]);
  for (let x = 712; x < 824; x += 21) windows.push([x, 546]);
  const awake = s.active / 12;
  for (const [x, y] of windows) {
    if (s.r() > 0.34 + awake * 0.46) continue;
    g.fillStyle = rgba(mixHex(c.light, c.accent, s.r() * 0.35), 0.9);
    g.fillRect(x, y, 10, 11);
    glow(g, x + 5, y + 5, 26, c.light, 0.36);
  }
  // The flare at the end of the boom.
  glow(g, 76, 418, 260, c.hot, 0.8);
  glow(g, 76, 404, 96, c.light, 1, { sy: 1.5 });
  g.fillStyle = mixHex(c.light, '#ffffff', 0.4);
  g.beginPath();
  g.moveTo(82, 436);
  g.bezierCurveTo(54, 404, 92, 384, 70, 340);
  g.bezierCurveTo(112, 372, 108, 410, 82, 436);
  g.fill();

  const beacons: ReadonlyArray<readonly [number, number, number]> = [
    [566, 164, 1.25], [930, 256, 0.95], [204, 464, 0.72], [344, 458, 0.6], [248, 640, 0.66], [848, 640, 0.66], [300, 905, 0.5], [796, 905, 0.5],
  ];
  for (const [x, y, k] of beacons) {
    glow(g, x, y, 330 * k, c.hot, 0.78);
    glow(g, x, y, 92 * k, c.hot, 1);
    glow(g, x, y, 24 * k, '#ffffff', 1);
  }
  const fog = rgbOf(mixHex(c.mid, c.hot, 0.18));
  await field(s, { detail: 200, box: [0, 620, W, 420] }, (x, y, out) => {
    const roll = s.n.fbm(x / 300 + 2, y / 70 + 9, 4);
    out[0] = fog[0];
    out[1] = fog[1];
    out[2] = fog[2];
    out[3] = 255 * clamp(Math.exp(-(((y - 922 + roll * 70) / 66) ** 2)) * (0.5 + roll * 0.9));
  });
  reflect(s, hz, { depth: 430, squash: 1.35, wave: 20, alpha: 0.66, fade: 0.9, smear: 9 });
  // A supply boat, far away.
  g.fillStyle = ink;
  trace(g, [[118, hz + 20], [196, hz + 20], [186, hz + 34], [128, hz + 34]]);
  g.fill();
  g.fillRect(140, hz + 6, 26, 16);
  glow(g, 153, hz + 2, 44, c.light, 0.9);

  calmFloor(s, 1040, 0.9);
  bloom(s, 0.46, 30);
  vignette(s, 0.5, 540, 600);
  await printInks(s, 0.14);
  grain(s, 0.42);
}

/** First sunrise over the city. The sun comes up at the loudest month. */
export async function sunrise(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hz = 930;
  const sun: Point = [270 + (s.peak / 11) * 460, hz - 196];
  const R = 132 + s.power * 44;
  const dawn = makeRamp([
    [0, c.dark], [0.28, mixHex(c.dark, c.mid, 0.7)], [0.52, c.mid], [0.74, c.hot], [0.9, mixHex(c.hot, c.light, 0.6)], [1, c.light],
  ]);
  const gold = rgbOf(c.light);
  await field(s, { detail: 400, box: [0, 0, W, hz + 20] }, (x, y, out) => {
    const dx = x - sun[0];
    const dy = y - sun[1];
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const near = Math.exp(-((distance / 520) ** 1.5));
    const shaft = s.n.fbm(angle * 5.2 + 3, 0.4, 3) * 0.9 + s.n.noise(angle * 17, 2.4) * 0.35;
    shade(out, dawn, clamp(y / hz) ** 1.5 * 0.6 + near * 0.44 + s.n.fbm(x / 380, y / 90, 5) * 0.14);
    addLight(out, gold, clamp(shaft + 0.08) * Math.exp(-distance / 620) * 0.62);
  });
  await clouds(s, {
    top: 150, bottom: 470, light: sun, dark: mixHex(c.dark, c.mid, 0.42), lit: mixHex(c.hot, c.mid, 0.3), edge: c.light,
    cover: -0.14, scale: 330, alpha: 0.85, seed: 9,
  });
  glow(g, sun[0], sun[1], R * 4.2, c.hot, 0.62);
  glow(g, sun[0], sun[1], R * 2.2, c.light, 0.85);
  g.fillStyle = sweep(g, [0, sun[1] - R, 0, sun[1] + R], [[0, '#fffdf2'], [0.6, c.light], [1, mixHex(c.light, c.hot, 0.5)]]);
  g.beginPath();
  g.arc(sun[0], sun[1], R, 0, TAU);
  g.fill();

  // Three ranks of towers; the near ones are ink, the far ones are light.
  const rank = (base: number, tall: number, count: number, ink: string, edge: string, clear: number, lit: number) => {
    const windows: Array<readonly [number, number]> = [];
    const shape = layerOf(s, d => {
      d.fillStyle = ink;
      for (let index = 0; index < count; index += 1) {
        const wide = (W / count) * (0.5 + s.r() * 0.5);
        const x = ((index + 0.5) / count) * W - wide / 2 + (s.r() - 0.5) * 14;
        const open = 1 - clear * Math.exp(-(((x + wide / 2 - sun[0]) / 190) ** 2));
        const high = tall * (0.34 + s.r() ** 1.5 * 0.72) * open;
        const top = base - high;
        d.fillRect(x, top, wide, high + 110);
        d.fillRect(x - 3, base - high * 0.32, wide + 6, high * 0.32 + 110);
        const style = s.r();
        if (style < 0.42) {
          // Setbacks, and a mast on the tallest.
          const step = wide * 0.16;
          d.fillRect(x + step, top - high * 0.09, wide - step * 2, high * 0.1);
          d.fillRect(x + step * 2, top - high * 0.16, wide - step * 4, high * 0.1);
          if (high > tall * 0.62) d.fillRect(x + wide / 2 - 1.6, top - high * 0.16 - 74, 3.2, 78);
        } else if (style < 0.62) {
          trace(d, [[x, top + 1], [x + wide, top + 1], [x + wide, top - wide * 0.34]]);
          d.fill();
        } else if (style < 0.82) {
          d.fillRect(x + wide * 0.2, top - 15, wide * 0.24, 16);
          d.fillRect(x + wide * 0.66, top - 38, 2.6, 40);
        }
        if (lit <= 0) continue;
        for (let wx = x + 7; wx < x + wide - 8; wx += 11) {
          for (let wy = top + 14; wy < base + 24; wy += 17) if (s.r() < lit) windows.push([wx, wy]);
        }
      }
    });
    wash(shape, s, base - tall, base, [[0, ink], [1, mixHex(ink, c.hot, 0.34)]]);
    place(s, shape);
    rim(s, shape, [sun[0] - 500 || 0.2, -60], 2.6, edge, 0.7);
    for (const [x, y] of windows) {
      g.fillStyle = rgba(s.r() < 0.8 ? c.light : c.accent, 0.35 + s.r() * 0.5);
      g.fillRect(x, y, 4, 7);
    }
  };
  rank(hz, 430, 21, mixHex(c.mid, c.hot, 0.6), c.light, 0.62, 0);
  await mist(s, mixHex(c.hot, c.light, 0.55), hz - 90, 130, 0.78, 2);
  rank(hz + 16, 310, 17, mixHex(c.dark, c.mid, 0.62), c.light, 0.7, 0);
  await mist(s, mixHex(c.hot, c.light, 0.35), hz - 14, 70, 0.62, 5);
  rank(hz + 62, 290, 12, mixHex(c.deep, c.dark, 0.5), mixHex(c.light, c.hot, 0.3), 0.66, 0.16);

  // The river takes the sky in.
  const river = hz + 70;
  await water(s, { horizon: river, light: sun[0], far: mixHex(c.hot, c.mid, 0.4), near: mixHex(c.deep, '#000000', 0.2), glint: c.light, strength: 1 });
  reflect(s, river, { depth: 330, squash: 1.2, wave: 14, alpha: 0.5, fade: 0.9, smear: 8 });
  person(g, 838, river + 74, 92, mixHex(c.deep, '#000000', 0.5));
  g.fillStyle = mixHex(c.deep, '#000000', 0.45);
  g.fillRect(0, river + 70, W, 14);
  for (let x = 20; x < W; x += 64) g.fillRect(x, river + 40, 5, 34);
  g.fillRect(0, river + 38, W, 4);

  g.strokeStyle = rgba(c.deep, 0.86);
  g.lineWidth = 2.6;
  for (let index = 0; index < 14; index += 1) {
    const x = sun[0] + 40 + (s.r() - 0.3) * 420;
    const y = 470 + (s.r() - 0.5) * 210;
    const w = 7 + s.r() * 12;
    g.beginPath();
    g.moveTo(x - w, y - w * 0.3);
    g.quadraticCurveTo(x - w * 0.3, y - w * 0.55, x, y);
    g.quadraticCurveTo(x + w * 0.3, y - w * 0.55, x + w, y - w * 0.3);
    g.stroke();
  }

  calmFloor(s, 1060, 0.93);
  bloom(s, 0.26, 30);
  vignette(s, 0.36, 500, 640);
  await printInks(s, 0.14);
  grain(s, 0.36);
}

/** For a year the archive cannot describe: a lamp at the end of a pier, waiting. */
export async function neutral(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hz = 836;
  await sky(s, {
    horizon: hz,
    stops: [[0, mixHex(c.deep, '#000000', 0.3)], [0.44, c.deep], [0.78, c.dark], [1, mixHex(c.dark, c.mid, 0.9)]],
    light: [500, hz],
    spread: [560, 200],
    weather: 0.14,
    reach: 0.4,
  });
  stars(s, 300, 700, c.light, 0.8);
  const [veil, veil2] = [rgbOf(c.accent), rgbOf(c.hot)];
  await field(s, { detail: 260, box: [0, 40, W, 720], blend: 'screen' }, (x, y, out) => {
    const sway = s.n.fbm(x / 340 + 1, 3, 4) * 170;
    const band = Math.exp(-(((y - 420 - sway) / 150) ** 2));
    const folds = 0.5 + 0.5 * Math.sin(x / 23 + s.n.fbm(x / 120, y / 500, 3) * 9);
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    addLight(out, veil, band * (0.16 + folds * 0.3) * smooth(700, 380, y));
    addLight(out, veil2, band * folds * 0.24 * smooth(300, 560, y));
  });
  glow(g, 500, hz, 620, c.mid, 0.7, { sy: 0.24 });
  await water(s, { horizon: hz, light: 500, far: mixHex(c.mid, c.dark, 0.35), near: mixHex(c.deep, '#000000', 0.4), glint: c.light, strength: 0.55 });
  await mist(s, mixHex(c.mid, c.light, 0.3), hz - 4, 46, 0.72, 1);

  const pier = layerOf(s, d => {
    d.fillStyle = mixHex(c.deep, '#000000', 0.35);
    trace(d, [[462, 884], [538, 884], [840, 1500], [160, 1500]]);
    d.fill();
    for (const z of [1.15, 1.5, 2.1, 3.1, 4.9]) {
      const y = 826 + 290 / z;
      const half = 176 / z;
      for (const side of [-1, 1]) {
        const x = 500 + side * (half + 14 / z);
        d.fillRect(x - 11 / z, y - 84 / z, 22 / z, 150 / z);
      }
    }
    d.fillRect(497, 604, 7, 284);
    d.fillRect(472, 604, 32, 5);
  });
  wash(pier, s, 880, 1400, [[0, mixHex(c.deep, c.dark, 0.5)], [1, mixHex(c.deep, '#000000', 0.5)]]);
  place(s, pier);
  rim(s, pier, [0, -1], 2, mixHex(c.hot, c.light, 0.4), 0.7);
  g.strokeStyle = rgba(c.deep, 0.6);
  for (let z = 1; z < 7; z *= 1.11) {
    const y = 826 + 330 / z;
    g.lineWidth = Math.max(0.8, 3.4 / z);
    g.beginPath();
    g.moveTo(500 - 214 / z, y);
    g.lineTo(500 + 214 / z, y);
    g.stroke();
  }
  glow(g, 478, 622, 420, c.hot, 0.66);
  glow(g, 478, 622, 140, c.light, 0.95);
  glow(g, 478, 622, 30, '#ffffff', 1);
  glow(g, 500, 930, 260, c.hot, 0.46, { sy: 0.3 });

  calmFloor(s, 1020, 0.92);
  bloom(s, 0.36, 28);
  vignette(s, 0.5, 500, 640);
  await printInks(s, 0.2);
  grain(s, 0.4);
}
