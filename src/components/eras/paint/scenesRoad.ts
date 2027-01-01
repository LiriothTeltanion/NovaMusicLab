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
  rain,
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
  vignette,
  water,
  type Pixel,
  type Point,
  type Rgb,
  type Stage,
} from './toolkit';

/** One palm seen against the light: a leaning trunk and a crown of arching fronds. */
function palm(g: CanvasRenderingContext2D, s: Stage, base: Point, top: Point, size: number): void {
  const bend = (top[0] - base[0]) * 0.1;
  const spine = (t: number): Point => [
    lerp(base[0], top[0], t ** 1.5) + Math.sin(t * Math.PI) * bend,
    lerp(base[1], top[1], t),
  ];
  const left: Point[] = [];
  const right: Point[] = [];
  for (let step = 0; step <= 26; step += 1) {
    const t = step / 26;
    const [x, y] = spine(t);
    const half = size * (0.05 - t * 0.026) * (step % 2 ? 1.12 : 0.94) + (t < 0.06 ? size * 0.03 : 0);
    left.push([x - half, y]);
    right.unshift([x + half, y]);
  }
  trace(g, [...left, ...right]);
  g.fill();
  const fronds = 13;
  for (let index = 0; index < fronds; index += 1) {
    const turn = (index / (fronds - 1)) * Math.PI * 1.32 - Math.PI * 1.16;
    const long = size * (0.74 + s.r() * 0.34);
    const fall = size * (0.34 + s.r() * 0.34);
    const point = (t: number): Point => [
      top[0] + Math.cos(turn) * long * t,
      top[1] + Math.sin(turn) * long * t * 0.72 + fall * t * t,
    ];
    g.lineWidth = size * 0.014;
    g.beginPath();
    g.moveTo(top[0], top[1]);
    for (let step = 1; step <= 14; step += 1) g.lineTo(...point(step / 14));
    g.stroke();
    for (let step = 2; step <= 30; step += 1) {
      const t = step / 30;
      const [x, y] = point(t);
      const leaf = size * 0.25 * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.82) * (0.7 + s.r() * 0.4);
      const lean = Math.cos(turn) * leaf * 0.5;
      g.lineWidth = size * 0.011 * (1.3 - t * 0.6);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + lean * 0.7, y + leaf * 0.3, x + lean, y + leaf);
      g.stroke();
    }
  }
}

/** A coast road at the last light. The slats of the sun are the active months. */
export async function coast(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const hz = 812;
  const sun: Point = [592, hz - 212];
  const R = 214 + s.power * 40;
  await sky(s, {
    horizon: hz,
    stops: [
      [0, mixHex(c.deep, '#000000', 0.25)], [0.3, c.dark], [0.62, c.mid],
      [0.86, mixHex(c.mid, c.hot, 0.85)], [1, mixHex(c.hot, c.light, 0.45)],
    ],
    light: sun,
    spread: [600, 400],
    weather: 0.13,
  });
  stars(s, 240, hz * 0.55, c.light, 0.9);
  glow(g, sun[0], sun[1], R * 3, c.hot, 0.75);
  glow(g, sun[0], sun[1], R * 1.55, c.light, 0.3);

  const slats = clamp(s.active, 4, 12);
  const disc = layerOf(s, d => {
    d.save();
    d.beginPath();
    d.arc(sun[0], sun[1], R, 0, TAU);
    d.clip();
    d.fillStyle = sweep(d, [0, sun[1] - R, 0, sun[1] + R], [
      [0, mixHex(c.light, '#ffffff', 0.35)], [0.36, c.light], [0.68, c.hot], [1, c.mid],
    ]);
    d.fillRect(sun[0] - R, sun[1] - R, R * 2, R * 2);
    d.globalCompositeOperation = 'destination-out';
    for (let index = 0; index < slats; index += 1) {
      const t = index / slats;
      d.fillRect(sun[0] - R, sun[1] - R * 0.1 + t * R * 1.1, R * 2, R * (0.014 + 0.07 * t ** 1.1));
    }
    d.restore();
  });
  place(s, disc);

  // Long thin clouds, lit from under by the sun.
  for (let index = 0; index < 9; index += 1) {
    const y = hz - 420 + index * 44 + s.r() * 18;
    const wide = 150 + s.r() * 330;
    const x = sun[0] + (s.r() - 0.5) * 900;
    const tall = 5 + s.r() * 12;
    g.fillStyle = rgba(mixHex(c.dark, c.mid, 0.35), 0.72);
    g.beginPath();
    g.ellipse(x, y, wide, tall, 0, 0, TAU);
    g.fill();
    g.fillStyle = rgba(c.light, 0.34);
    g.beginPath();
    g.ellipse(x, y + tall * 0.72, wide * 0.82, 1.6, 0, 0, TAU);
    g.fill();
  }

  await water(s, {
    horizon: hz,
    light: sun[0],
    far: mixHex(c.hot, c.mid, 0.4),
    near: mixHex(c.deep, '#000000', 0.25),
    glint: c.light,
    strength: 1,
  });

  // The headland the road turns around.
  const cliff = (from: number, tall: number, seed: number, step: number): Point[] => {
    const line: Point[] = [[W + 40, 1120]];
    for (let x = W + 40; x >= from; x -= step) {
      const t = clamp((x - from) / (W - from));
      line.push([x, hz + 6 - tall * t ** 0.72 * (0.72 + s.n.ridge(x / 150 + seed, seed, 5) * 0.36)]);
    }
    line.push([from - 10, hz + 8], [from + 60, 1120]);
    return line;
  };
  const farLand = layerOf(s, d => {
    d.fillStyle = mixHex(c.mid, c.dark, 0.42);
    trace(d, [[-20, hz + 4], [-20, hz - 92], [60, hz - 104], [130, hz - 62], [212, hz - 48], [300, hz - 12], [350, hz + 4]]);
    d.fill();
  });
  place(s, farLand);
  rim(s, farLand, [1, -0.5], 3, c.hot, 0.8);
  const land = layerOf(s, d => {
    d.fillStyle = mixHex(c.deep, c.dark, 0.55);
    trace(d, cliff(640, 330, 3.1, 5));
    d.fill();
  });
  place(s, land);
  rim(s, land, [-1, -0.35], 6, c.hot, 0.95);

  // The road: a centre line that swings around the headland.
  const centre = (z: number) => 596 + (-352 + 560 * Math.sin((z - 1) * 0.3)) / z ** 0.92;
  const ground = (z: number) => hz + 10 + 700 / z;
  const half = (z: number) => 372 / z;
  const depths = Array.from({ length: 90 }, (_, index) => 0.96 + (index / 89) ** 2.1 * 21);
  const edge = (side: number, lift = 0): Point[] => depths.map(z => [
    centre(z) + side * half(z),
    ground(z) - lift * half(z),
  ]);
  g.save();
  trace(g, [...edge(-1), ...edge(1).reverse()]);
  g.fillStyle = sweep(g, [0, hz, 0, 1500], [
    [0, mixHex(c.hot, c.mid, 0.4)], [0.16, mixHex(c.dark, c.mid, 0.3)], [0.5, c.deep], [1, mixHex(c.deep, '#000000', 0.5)],
  ]);
  g.fill();
  g.clip();
  glow(g, centre(4), ground(4), 230, c.hot, 0.5, { sy: 0.4 });
  g.restore();

  const neon = (points: readonly Point[], color: string, width: number, alpha: number) => {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.lineCap = 'round';
    for (let index = 1; index < points.length; index += 1) {
      const z = depths[index];
      for (const [k, a] of [[9, 0.07], [4, 0.16], [1, 1]] as const) {
        g.globalAlpha = alpha * a;
        g.strokeStyle = k === 1 ? mixHex(color, '#ffffff', 0.45) : color;
        g.lineWidth = Math.max(0.7, (width * k) / z);
        g.beginPath();
        g.moveTo(...points[index - 1]);
        g.lineTo(...points[index]);
        g.stroke();
      }
    }
    g.restore();
  };
  neon(edge(-1, 0.18), c.accent, 6, 0.85);
  neon(edge(1, 0.18), c.accent, 5, 0.55);

  // Long exposure: the traffic of the year, denser when the year was louder.
  const trails = 9 + Math.round(s.power * 9);
  for (let index = 0; index < trails; index += 1) {
    const leaving = index % 2 === 0;
    const lane = leaving ? 0.16 + s.r() * 0.58 : -0.16 - s.r() * 0.58;
    const lift = 0.16 + s.r() * 0.2;
    const line = depths.map(z => [
      centre(z) + lane * half(z) + Math.sin(z * 1.4 + index) * 5 / z,
      ground(z) - lift * half(z) * 0.55,
    ] as Point);
    neon(line, leaving ? mixHex(c.hot, '#ff2a2a', 0.35) : c.light, 1.8 + s.r() * 2.6, 0.34 + s.r() * 0.4);
  }
  for (let z = 1.45; z < 15; z *= 1.27) {
    const x = centre(z) - half(z) * 1.06;
    const foot = ground(z);
    const tall = 330 / z;
    g.strokeStyle = mixHex(c.deep, '#000000', 0.3);
    g.lineWidth = Math.max(1, 6 / z);
    g.beginPath();
    g.moveTo(x, foot);
    g.lineTo(x, foot - tall);
    g.quadraticCurveTo(x, foot - tall * 1.07, x + tall * 0.16, foot - tall * 1.07);
    g.stroke();
    glow(g, x + tall * 0.17, foot - tall * 1.05, 120 / z + 10, c.accent, 0.95);
    glow(g, x + tall * 0.17, foot - tall * 1.05, 26 / z + 3, '#ffffff', 1);
  }

  const palms = layerOf(s, d => {
    d.fillStyle = mixHex(c.deep, '#000000', 0.45);
    d.strokeStyle = d.fillStyle;
    d.lineCap = 'round';
    palm(d, s, [958, 1250], [862, 478], 300);
    palm(d, s, [1040, 1300], [1010, 640], 250);
    palm(d, s, [22, 1290], [66, 640], 210);
  });
  place(s, palms);
  rim(s, palms, [-0.9, 0.2], 2.6, c.hot, 0.9);

  calmFloor(s, 1020, 0.9);
  bloom(s, 0.42, 26);
  vignette(s, 0.5, 560, 640);
  await printInks(s, 0.24);
  grain(s, 0.4);
}

/** A polished train that crosses the city faster than the eye. */
export async function train(s: Stage): Promise<void> {
  const { g, c, H } = s;
  const vp: Point = [918, 566];
  const night = makeRamp([
    [0, mixHex(c.deep, '#000000', 0.35)], [0.55, c.dark], [0.86, mixHex(c.dark, c.mid, 0.6)], [1, c.mid],
  ]);
  await field(s, { detail: 280 }, (x, y, out) => {
    shade(out, night, clamp(y / 640) ** 1.2 * 0.92 + s.n.fbm(x / 420, y / 90, 4) * 0.12);
  });
  glow(g, vp[0], vp[1] + 10, 640, c.mid, 0.9, { sy: 0.6 });
  glow(g, vp[0], vp[1], 260, c.hot, 0.55, { sy: 0.7 });

  // The city has dissolved into lines that run to the vanishing point.
  const streak = (count: number, top: number, bottom: number, alpha: number) => {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.lineCap = 'round';
    for (let index = 0; index < count; index += 1) {
      const from: Point = [-120 + s.r() * 200, lerp(top, bottom, s.r())];
      const a = s.r() ** 0.7 * 0.84;
      const b = Math.min(0.985, a + 0.05 + s.r() * 0.3);
      const pick = s.r();
      g.strokeStyle = pick < 0.34 ? c.accent : pick < 0.58 ? c.hot : pick < 0.84 ? c.light : c.mid;
      g.globalAlpha = alpha * (0.12 + s.r() * 0.7);
      g.lineWidth = lerp(5.4, 0.6, a) * (0.4 + s.r());
      g.beginPath();
      g.moveTo(lerp(from[0], vp[0], a), lerp(from[1], vp[1], a));
      g.lineTo(lerp(from[0], vp[0], b), lerp(from[1], vp[1], b));
      g.stroke();
    }
    g.restore();
  };
  streak(150, -560, 470, 0.62);

  // Overhead wires and their masts.
  g.strokeStyle = rgba(mixHex(c.deep, '#000000', 0.2), 0.9);
  for (const y of [-120, 30, 62]) {
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-40, y);
    g.quadraticCurveTo(420, lerp(y, vp[1], 0.52) + 26, vp[0], vp[1] - 8);
    g.stroke();
  }

  // The ground runs to the horizon on both sides of the track.
  const floor = mixHex(c.deep, '#000000', 0.3);
  g.fillStyle = sweep(g, [0, vp[1], 0, vp[1] + 420], [[0, mixHex(c.mid, c.hot, 0.18)], [0.06, mixHex(c.dark, c.mid, 0.4)], [0.34, mixHex(c.deep, c.dark, 0.5)], [1, floor]]);
  g.fillRect(-4, vp[1], 1008, H - vp[1] + 4);
  for (let index = 0; index < 26; index += 1) {
    const depth = (index / 26) ** 2;
    g.strokeStyle = rgba(mixHex(c.mid, c.light, 0.35), 0.16 * (1 - depth));
    g.lineWidth = 1 + depth * 5;
    g.beginPath();
    g.moveTo(vp[0] - 40 + s.r() * 60, vp[1] + 6 + depth * 420);
    g.lineTo(1010, vp[1] + 6 + depth * 420 + s.r() * 6);
    g.stroke();
  }

  const nose = 214;
  const chrome = makeRamp([
    [0, mixHex(c.light, '#ffffff', 0.5)], [0.07, c.light], [0.16, mixHex(c.mid, c.light, 0.35)],
    [0.34, c.mid], [0.47, mixHex(c.mid, c.dark, 0.6)], [0.535, mixHex(c.deep, '#000000', 0.5)],
    [0.56, mixHex(c.hot, c.light, 0.35)], [0.66, mixHex(c.hot, c.dark, 0.45)], [0.8, c.dark],
    [0.93, mixHex(c.deep, c.dark, 0.4)], [1, mixHex(c.deep, '#000000', 0.5)],
  ]);
  const topAt = (x: number) => (x >= nose
    ? lerp(404, vp[1] - 8, (x - nose) / (vp[0] - nose))
    : 404 + 392 * clamp((nose - x) / 196) ** 2.1);
  const bottomAt = (x: number) => (x >= nose
    ? lerp(1006, vp[1] + 16, (x - nose) / (vp[0] - nose))
    : 1006 - 96 * clamp((nose - x) / 196) ** 2.4);
  const [glassDark, lamp, line, stripe] = [
    rgbOf(mixHex(c.deep, '#000000', 0.35)), rgbOf(mixHex(c.light, '#ffe2b0', 0.5)), rgbOf(c.accent), rgbOf(c.hot),
  ];
  await field(s, { detail: 620, box: [14, 380, 910, H - 380] }, (x, y, out) => {
    const top = topAt(x);
    const bottom = bottomAt(x);
    const tall = bottom - top;
    const v = (y - top) / tall;
    if (x < 18 || v < 0 || tall < 3) { out[3] = 0; return; }
    const away = clamp((x - nose) / (vp[0] - nose));
    // Equal carriages shrink with distance: position along the train in lengths.
    const along = 1 / (1.012 - away);
    const front = clamp((nose - x) / 196);
    const body = (at: number, into: Pixel) => {
      const wobble = s.n.noise(along * 1.3, at * 2) * 0.02 + s.n.noise(x / 60, y / 380) * 0.012;
      shade(into, chrome, clamp(at + wobble + front * 0.2 * (1 - at)));
      const window = smooth(0.175, 0.2, at) * (1 - smooth(0.35, 0.375, at)) * smooth(0.02, 0.05, away - front);
      if (window > 0) {
        tint(into, glassDark, window * 0.94);
        const cell = Math.abs(((along * 3.1) % 1) - 0.5);
        const lit = 0.55 + 0.45 * s.n.noise(Math.floor(along * 3.1) * 3.7, 2.2);
        addLight(into, lamp, window * smooth(0.5, 0.2, cell) * lit * 1.35);
      }
      const shield = front > 0 ? smooth(0.12, 0.2, at) * (1 - smooth(0.42, 0.5, at)) * smooth(0.06, 0.2, front) * (1 - smooth(0.78, 0.94, front)) : 0;
      tint(into, glassDark, shield * 0.95);
      addLight(into, line, Math.exp(-(((at - 0.435) / 0.011) ** 2)) * 1.1 + Math.exp(-(((at - 0.435) / 0.05) ** 2)) * 0.3);
      addLight(into, stripe, Math.exp(-(((at - 0.86) / 0.008) ** 2)) * 0.9);
      const joint = Math.abs(((along * 0.62) % 1) - 0.5);
      tint(into, glassDark, smooth(0.488, 0.499, joint) * 0.5 * (1 - front));
    };
    if (v <= 1) {
      body(v, out);
      out[3] = 255 * smooth(0, 0.012, v) * smooth(18, 26, x);
      return;
    }
    // Wet platform: the same train, upside down and broken.
    const down = (v - 1) * 0.8;
    const ripple = s.n.noise(x / 24, y / 7) * 0.035 + s.n.noise(x / 90, y / 24) * 0.05;
    body(clamp(1 - down + ripple), out);
    const keep = (1 - clamp(down)) ** 2.2 * 0.5;
    out[3] = 255 * keep * 1.7 * smooth(14, 120, x) * (1 - smooth(780, 924, x));
  });
  streak(46, 760, 2100, 0.34);

  const lamps: ReadonlyArray<readonly [number, number, number]> = [[74, 862, 1], [132, 898, 0.8]];
  for (const [x, y, k] of lamps) {
    glow(g, x, y, 360 * k, c.accent, 0.62);
    glow(g, x, y, 120 * k, '#ffffff', 1);
    glow(g, x, y, 620 * k, c.light, 0.75, { sy: 0.02 });
  }
  // Light caught by the rail, brighter where the train has just passed.
  g.save();
  g.globalCompositeOperation = 'screen';
  for (const [offset, alpha] of [[0, 0.9], [26, 0.45]] as const) {
    g.strokeStyle = sweep(g, [nose, 1006, vp[0], vp[1]], [[0, rgba(c.accent, 0)], [0.25, rgba(c.accent, alpha)], [1, rgba(c.light, alpha)]]);
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(nose, 1010 + offset);
    g.lineTo(vp[0], vp[1] + 17);
    g.stroke();
  }
  g.restore();

  calmFloor(s, 1010, 0.86);
  bloom(s, 0.5, 30);
  vignette(s, 0.55, 430, 660);
  await printInks(s, 0.18);
  grain(s, 0.4);
}

interface TunnelHit {
  angle: number;
  depth: number;
}

/** Looking out of a tunnel into rain and a red sky. */
export async function tunnel(s: Stage): Promise<void> {
  const { g, c, W } = s;
  const eye: Point = [500, 652];
  const scale = 452;
  const floorAt = 0.6;
  const exitDepth = 3.15;
  const wall = makeRamp([
    [0, mixHex(c.deep, '#000000', 0.5)], [0.3, c.deep], [0.6, c.dark], [0.86, c.mid], [1, mixHex(c.mid, c.light, 0.5)],
  ]);
  const exit = makeRamp([
    [0, mixHex(c.hot, c.deep, 0.62)], [0.36, c.hot], [0.72, mixHex(c.hot, c.light, 0.55)], [1, c.light],
  ]);
  const [lampColor, exitColor, black] = [
    rgbOf(mixHex(c.accent, '#ffffff', 0.35)), rgbOf(c.hot), rgbOf(mixHex(c.deep, '#000000', 0.4)),
  ];

  const paintWall = (hit: TunnelHit, out: Pixel) => {
    const { angle, depth } = hit;
    const grime = s.n.fbm(angle * 2.6 + 4, depth * 1.7, 4);
    const ring = Math.abs(((depth * 3.2) % 1) - 0.5);
    const course = Math.abs(((angle * 9) % 1) - 0.5);
    // Two rows of lamps near the crown, in segments.
    const fromCrown = Math.abs(Math.abs(angle + Math.PI / 2) - 0.56);
    const segment = smooth(0.5, 0.44, Math.abs(((depth * 1.25) % 1) - 0.5) + 0.12);
    const lit = Math.exp(-((fromCrown / 0.46) ** 2)) * (0.26 + segment * 0.5);
    shade(out, wall, 0.22 + lit * 0.56 + grime * 0.2 - smooth(0.46, 0.5, ring) * 0.16 - smooth(0.47, 0.5, course) * 0.05);
    addLight(out, exitColor, 0.86 * Math.exp(-((exitDepth - depth) * 1.35)));
    addLight(out, lampColor, Math.exp(-((fromCrown / 0.034) ** 2)) * segment * 1.5);
  };
  const paintExit = (dx: number, dy: number, out: Pixel) => {
    const cloud = s.n.fbm(dx * 9 + 3, dy * 15, 5);
    shade(out, exit, 0.6 + cloud * 0.55 - dy * 0.9);
    // Far hills under the red sky.
    if (dy > 0.045 + s.n.fbm(dx * 14, 1, 3) * 0.05) tint(out, black, 0.86);
  };
  const cast = (ox: number, oy: number, oz: number, dx: number, dy: number, out: Pixel) => {
    const a = dx * dx + dy * dy;
    const b = 2 * (ox * dx + oy * dy);
    const k = ox * ox + oy * oy - 1;
    const t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * k))) / Math.max(1e-5, 2 * a);
    const depth = oz + t;
    if (depth > exitDepth) { paintExit(dx, dy, out); return; }
    paintWall({ angle: Math.atan2(oy + dy * t, ox + dx * t), depth }, out);
  };
  const reflection: Pixel = [0, 0, 0, 255];
  await field(s, { detail: 560 }, (x, y, out) => {
    const dx = (x - eye[0]) / scale;
    const dy = (y - eye[1]) / scale;
    const floorDepth = dy > 0 ? floorAt / dy : Number.POSITIVE_INFINITY;
    const wallDepth = 1 / Math.max(1e-4, Math.hypot(dx, dy));
    if (floorDepth >= wallDepth || floorDepth > exitDepth) { cast(0, 0, 0, dx, dy, out); return; }
    const gx = dx * floorDepth;
    // Wet asphalt: the vault again, bent by a film of water.
    const film = s.n.fbm(gx * 9, floorDepth * 11, 3);
    cast(gx, floorAt, floorDepth, dx + film * 0.11, -dy + film * 0.2, reflection);
    const rough = 0.5 + s.n.fbm(gx * 34, floorDepth * 40, 2) * 0.35;
    shade(out, wall, 0.12 + rough * 0.14);
    const wet = smooth(-0.3, 0.42, s.n.fbm(gx * 2.1 + 9, floorDepth * 2.2, 3)) * 0.5 + 0.34;
    for (let channel = 0; channel < 3; channel += 1) out[channel] = lerp(out[channel], reflection[channel], wet);
    const dash = Math.abs(gx) < 0.024 && ((floorDepth * 2.4) % 1) < 0.5 ? 0.5 : 0;
    addLight(out, lampColor, dash);
  });
  glow(g, eye[0], eye[1] - 6, 560, c.hot, 0.62);
  glow(g, eye[0], eye[1] - 18, 210, c.light, 0.55);

  // The only traveller, and the rain that waits outside.
  person(g, eye[0] + 30, eye[1] + 94, 74, mixHex(c.deep, '#000000', 0.6));
  rain(s, { count: 240, box: [330, 470, 340, 330], color: c.light, alpha: 0.5, length: 46, lean: -9, width: 1 });
  rain(s, { count: 70, box: [-40, -60, W + 80, 1100], color: mixHex(c.accent, c.light, 0.5), alpha: 0.2, length: 150, lean: -30, width: 1.6 });
  await mist(s, mixHex(c.hot, c.dark, 0.35), 812, 90, 0.5, 2);

  calmFloor(s, 980, 0.88);
  bloom(s, 0.5, 28);
  vignette(s, 0.55, 500, 650);
  await printInks(s, 0.16);
  grain(s, 0.45);
}

/** A shopping arcade under water, every window still lit. */
export async function arcade(s: Stage): Promise<void> {
  const { g, c } = s;
  const eye: Point = [500, 690];
  const scale = 470;
  const floorAt = 0.5;
  const spring = -0.42;
  const end = 7.5;
  const glass = makeRamp([[0, mixHex(c.dark, c.mid, 0.5)], [0.45, c.mid], [0.78, mixHex(c.mid, c.light, 0.62)], [1, c.light]]);
  const shops = [c.hot, c.accent, c.light, mixHex(c.hot, c.light, 0.5), mixHex(c.accent, c.light, 0.45), c.mid].map(rgbOf);
  const [frame, ribs, pale] = [rgbOf(mixHex(c.deep, c.dark, 0.55)), rgbOf(mixHex(c.deep, c.dark, 0.85)), rgbOf(mixHex(c.light, c.hot, 0.25))];

  const paintShop = (side: number, y: number, depth: number, out: Pixel) => {
    const pitch = depth * 1.34;
    const index = Math.floor(pitch);
    const across = pitch - index;
    const color = shops[(index * 2 + (side > 0 ? 3 : 0)) % shops.length];
    const pillar = smooth(0.1, 0.07, across) + smooth(0.9, 0.93, across);
    out[0] = frame[0];
    out[1] = frame[1];
    out[2] = frame[2];
    const pane = smooth(-0.24, -0.215, y) * (1 - smooth(0.4, 0.425, y)) * (1 - pillar);
    const inside = 0.66 + 0.34 * Math.sin(across * Math.PI) - (y + 0.2) * 0.32;
    tint(out, color, pane * inside);
    const shelf = Math.abs(((y * 6.2) % 1) - 0.5);
    tint(out, frame, pane * smooth(0.45, 0.49, shelf) * 0.34);
    const sign = Math.exp(-(((y + 0.315) / 0.022) ** 2)) * (1 - pillar) * smooth(0.14, 0.2, across) * (1 - smooth(0.8, 0.86, across));
    addLight(out, color, sign * 1.5 + Math.exp(-(((y + 0.315) / 0.09) ** 2)) * 0.34);
    addLight(out, pale, pillar * 0.14);
  };
  const paintVault = (angle: number, depth: number, out: Pixel) => {
    const pane = Math.abs(((depth * 2.68) % 1) - 0.5);
    const slat = Math.abs(((angle * 3.4) % 1) - 0.5);
    shade(out, glass, 0.52 + Math.sin(angle) * 0.44 + s.n.fbm(angle * 2, depth, 3) * 0.16);
    tint(out, ribs, smooth(0.43, 0.47, pane) * 0.94);
    tint(out, ribs, smooth(0.46, 0.49, slat) * 0.7);
  };
  const cast = (ox: number, oy: number, oz: number, dx: number, dy: number, out: Pixel) => {
    const wallTime = dx === 0 ? Number.POSITIVE_INFINITY : (Math.sign(dx) - ox) / dx;
    const wallY = oy + dy * wallTime;
    let depth = oz + wallTime;
    if (wallY >= spring) {
      if (depth < end) paintShop(Math.sign(dx), wallY, depth, out);
    } else {
      const qy = oy - spring;
      const a = dx * dx + dy * dy;
      const b = 2 * (ox * dx + qy * dy);
      const k = ox * ox + qy * qy - 1;
      const t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * k))) / Math.max(1e-5, 2 * a);
      depth = oz + t;
      if (depth < end) paintVault(Math.atan2(-(qy + dy * t), ox + dx * t), depth, out);
    }
    if (depth >= end) { out[0] = pale[0]; out[1] = pale[1]; out[2] = pale[2]; }
    tint(out, pale, smooth(1.4, end, depth) * 0.72);
  };
  const mirrored: Pixel = [0, 0, 0, 255];
  const deepWater = rgbOf(mixHex(c.deep, c.dark, 0.5));
  await field(s, { detail: 600 }, (x, y, out) => {
    const dx = (x - eye[0]) / scale;
    const dy = (y - eye[1]) / scale;
    const floorDepth = dy > 0 ? floorAt / dy : Number.POSITIVE_INFINITY;
    const wallDepth = Math.abs(dx) < 1e-4 ? Number.POSITIVE_INFINITY : 1 / Math.abs(dx);
    if (floorDepth >= wallDepth || floorDepth > end) { cast(0, 0, 0, dx, dy, out); return; }
    const gx = dx * floorDepth;
    const wave = s.n.fbm(gx * 2.6, floorDepth * 5.4, 4);
    const fine = s.n.noise(gx * 16, floorDepth * 34);
    cast(gx, floorAt, floorDepth, dx + (wave * 0.16 + fine * 0.02), -dy * (1 + wave * 0.3) - Math.abs(fine) * 0.012, mirrored);
    const keep = 0.86 - clamp(dy) * 0.24;
    out[0] = lerp(deepWater[0], mirrored[0], keep);
    out[1] = lerp(deepWater[1], mirrored[1], keep);
    out[2] = lerp(deepWater[2], mirrored[2], keep);
    addLight(out, pale, smooth(0.34, 0.6, wave) * 0.26 * smooth(0.9, 3.4, floorDepth));
  });
  glow(g, eye[0], eye[1] - 20, 420, c.light, 0.62);

  // A line of glass lamps down the middle of the vault.
  for (const depth of [5.2, 3.5, 2.45, 1.72]) {
    const x = eye[0];
    const y = eye[1] - (0.74 * scale) / depth;
    const size = 46 / depth;
    g.strokeStyle = rgba(c.deep, 0.75);
    g.lineWidth = Math.max(0.8, 3 / depth);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, eye[1] - (1.36 * scale) / depth);
    g.stroke();
    glow(g, x, y, size * 5.4, c.hot, 0.6);
    g.fillStyle = sweep(g, [0, y - size, 0, y + size], [[0, '#ffffff'], [1, mixHex(c.light, c.hot, 0.35)]]);
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
  }
  await mist(s, mixHex(c.light, c.hot, 0.3), 742, 70, 0.46, 3);

  calmFloor(s, 1010, 0.92);
  bloom(s, 0.3, 28);
  vignette(s, 0.5, 500, 680);
  await printInks(s, 0.12);
  grain(s, 0.36);
}
