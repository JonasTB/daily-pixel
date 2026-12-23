import type { Look, RGB } from "./looks";

/*
 * Pure pixel renderer for the original Daily Pixel cove: mountains, sea, a
 * jangada, a beach house and coconut palms. It only writes to an RGBA buffer,
 * so the same (size, look, time) always produces the same picture.
 * X coordinates are relative to the center: wider screens reveal more coast.
 */

const SKY = 0;
const LAND_FAR = 1;
const WATER = 2;
const LAND = 3;

const WHITE: RGB = [255, 255, 255];
const LAMP: RGB = [255, 206, 112];
const RAINDROP: RGB = [198, 216, 234];
const RIPPLE: RGB = [226, 238, 248];
const SPLASH: RGB = [238, 246, 252];
const SHALLOW: RGB = [120, 214, 205];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in (0, 1). */
const dither = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

function hash(x: number, y = 0): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (a: number, b: number, v: number) => {
  const p = clamp((v - a) / (b - a));
  return p * p * (3 - 2 * p);
};
const blend = (a: RGB, b: RGB, p: number): RGB => [
  lerp(a[0], b[0], p),
  lerp(a[1], b[1], p),
  lerp(a[2], b[2], p),
];

function noise(x: number, y = 0): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const u = smooth(0, 1, x - x0);
  const v = smooth(0, 1, y - y0);
  return lerp(
    lerp(hash(x0, y0), hash(x0 + 1, y0), u),
    lerp(hash(x0, y0 + 1), hash(x0 + 1, y0 + 1), u),
    v,
  );
}

type Peak = readonly [center: number, height: number, halfWidth: number];
const FAR_PEAKS: Peak[] = [
  [40, 60, 62], [84, 47, 52], [8, 27, 34], [142, 66, 78], [212, 42, 70], [290, 58, 80],
  [-128, 13, 26], [-222, 44, 74], [-300, 60, 80],
];
const NEAR_PEAKS: Peak[] = [
  [62, 25, 58], [116, 31, 66], [22, 11, 34], [186, 27, 80], [270, 32, 80], [-262, 25, 70], [-330, 32, 60],
];

const ridge = (peaks: Peak[], x: number, roughness: number) => {
  let height = 0;
  for (const [center, top, half] of peaks) height = Math.max(height, top * (1 - Math.abs(x - center) / half));
  return height > 0 ? Math.round(height + (noise(x * 0.22, top(peaks)) - 0.5) * roughness * clamp(height / 8)) : 0;
};
const top = (peaks: Peak[]) => peaks.length * 17;

/** Bumps of a cloud: offset and radius. The base is flat. */
const PUFFS = [
  [[0, 0, 8], [-11, 1, 6], [11, 1, 7], [-19, 2, 4], [20, 2, 4], [4, -5, 7]],
  [[0, 0, 6], [-9, 1, 5], [8, 0, 5], [15, 2, 3], [-3, -4, 5]],
  [[0, 0, 5], [-8, 1, 3], [7, 1, 4]],
] as const;
/** [start, height as fraction of the sky, shape, speed] */
const CLOUDS = [
  [0.1, 0.56, 0, 1.5], [0.42, 0.7, 1, 1.0], [0.72, 0.5, 1, 1.4], [0.9, 0.8, 2, 0.7],
  [0.27, 0.84, 2, 0.6], [0.58, 0.28, 0, 1.9], [0.8, 0.2, 1, 2.1],
] as const;

export interface SceneRenderer {
  render(target: Uint8ClampedArray, look: Look, seconds: number): void;
}

export function createScene(width: number, height: number): SceneRenderer {
  const cx = width >> 1;
  const horizon = Math.round(height * 0.46);
  const beachY = Math.round(height * 0.645);
  const bluffY = Math.round(height * 0.56);

  // --- Fixed geometry -----------------------------------------------------
  const mask = new Uint8Array(width * height);
  const farTop = new Int16Array(width);
  const nearTop = new Int16Array(width);
  const groundAt = (x: number) =>
    Math.round(
      lerp(beachY, bluffY, smooth(-16, 20, x)) + (noise(x * 0.09, 5) - 0.5) * 3 + Math.sin(x * 0.024) * 2,
    );
  const ground = new Int16Array(width);
  for (let sx = 0; sx < width; sx++) {
    const x = sx - cx;
    farTop[sx] = horizon - ridge(FAR_PEAKS, x, 9);
    nearTop[sx] = horizon - Math.round(ridge(NEAR_PEAKS, x, 5));
    ground[sx] = groundAt(x);
    for (let y = 0; y < height; y++) {
      mask[y * width + sx] =
        y >= ground[sx]! ? LAND : y >= horizon ? WATER : y >= Math.min(farTop[sx]!, nearTop[sx]!) ? LAND_FAR : SKY;
    }
  }

  // --- Pixel helpers --------------------------------------------------------
  let out: Uint8ClampedArray = new Uint8ClampedArray(0);
  let light: RGB = WHITE;

  /** Writes a pixel in screen coordinates. */
  const put = (sx: number, y: number, color: RGB, alpha = 1) => {
    if (sx < 0 || y < 0 || sx >= width || y >= height) return;
    const i = (y * width + sx) * 4;
    out[i] = lerp(out[i]!, color[0], alpha);
    out[i + 1] = lerp(out[i + 1]!, color[1], alpha);
    out[i + 2] = lerp(out[i + 2]!, color[2], alpha);
    out[i + 3] = 255;
  };
  const maskAt = (sx: number, y: number) =>
    sx < 0 || y < 0 || sx >= width || y >= height ? -1 : mask[y * width + sx]!;
  const lit = (color: RGB): RGB => [color[0] * light[0], color[1] * light[1], color[2] * light[2]];
  /** Paints a lit pixel in centered coordinates. */
  const dot = (x: number, y: number, color: RGB, alpha = 1) =>
    put(Math.round(x) + cx, Math.round(y), lit(color), alpha);
  /** Same as `dot`, but keeps the sea and the sky from being drawn over it. */
  const solid = (x: number, y: number, color: RGB) => {
    dot(x, y, color);
    const sx = Math.round(x) + cx;
    if (maskAt(sx, y) !== -1) mask[y * width + sx] = LAND;
  };
  const rect = (x: number, y: number, w: number, h: number, color: RGB, paint = dot) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) paint(x + i, y + j, color);
  };

  // --- Static layers: repainted only when the look changes --------------------
  function paintSky(look: Look) {
    const steps = 20;
    const colors = Array.from({ length: steps + 2 }, (_, i) => {
      const p = clamp(i / steps) * (look.sky.length - 1);
      const k = Math.min(look.sky.length - 2, Math.floor(p));
      return blend(look.sky[k]!, look.sky[k + 1]!, p - k);
    });
    const bodyX = cx + Math.round(look.bodyX);
    const bodyY = horizon - Math.round(look.bodyAltitude * height);
    const shine = Math.max(look.sun, look.moon);
    const haloRadius = look.moon > look.sun ? 34 : 62;
    const radius = look.moon > look.sun ? 8 : 10;
    for (let y = 0; y < horizon; y++) {
      const level = (y / horizon) * steps;
      for (let sx = 0; sx < width; sx++) {
        if (mask[y * width + sx] !== SKY) continue;
        const d = dither(sx, y);
        put(sx, y, colors[Math.floor(level) + (level % 1 > d ? 1 : 0)]!);
        const distance = Math.hypot(sx - bodyX, y - bodyY);
        if (shine > 0 && distance < haloRadius) {
          const rings = Math.floor((1 - distance / haloRadius) * 5 + d) / 5;
          put(sx, y, look.halo, rings * 0.75 * shine);
        }
        if (shine > 0 && distance < radius + 0.3) {
          const crater =
            look.moon > 0.5 && (Math.hypot(sx - bodyX + 3, y - bodyY + 2) < 2.2 || Math.hypot(sx - bodyX - 2, y - bodyY - 3) < 1.8);
          put(sx, y, crater ? blend(look.body, look.halo, 0.35) : look.body, shine);
        }
      }
    }
  }

  function paintMountains(look: Look) {
    for (let sx = 0; sx < width; sx++) {
      const x = sx - cx;
      for (let y = farTop[sx]!; y < horizon; y++) {
        const depth = y - farTop[sx]!;
        const k = x + depth * 0.45;
        const facing = ridge(FAR_PEAKS, k + 2, 9) - ridge(FAR_PEAKS, k - 2, 9);
        put(sx, y, facing > 0 ? look.farLit : look.far);
        // Mist gathers at the foot of the mountains.
        const mist = clamp(1 - (horizon - y) / 22) * 0.55;
        if (mist > dither(sx, y)) put(sx, y, look.sky.at(-1)!, 0.45);
      }
      for (let y = nearTop[sx]!; y < horizon; y++) {
        const depth = y - nearTop[sx]!;
        const canopy = noise(x * 0.35, y * 0.5);
        put(sx, y, canopy > 0.55 - (depth < 3 ? 0.2 : 0) ? look.nearLit : look.near);
      }
    }
  }

  const SAND: RGB = [240, 214, 160];
  const SAND_DARK: RGB = [220, 188, 134];
  const GRASS: RGB[] = [[58, 122, 72], [76, 146, 78], [104, 172, 84], [150, 200, 96]];
  const ROCK: RGB[] = [[112, 86, 82], [146, 112, 98], [178, 142, 116]];

  function paintLand() {
    for (let sx = 0; sx < width; sx++) {
      const x = sx - cx;
      const beach = beachY + (noise(x * 0.09, 5) - 0.5) * 3 + Math.sin(x * 0.024) * 2;
      const sandWidth = (15 + noise(x * 0.12, 9) * 6) * (1 - smooth(6, 40, x));
      const edge = groundAt(x - 5 - Math.floor(hash(x) * 2));
      for (let y = ground[sx]!; y < height; y++) {
        const depth = y - ground[sx]!;
        const grain = hash(x, y);
        let color: RGB;
        if (y < beach && edge > y && depth > 1) {
          color = ROCK[Math.min(2, Math.floor(noise(x * 0.4, y * 0.55) * 3.2))]!;
        } else if (y >= beach && y - beach < sandWidth) {
          color = y - beach < 2 ? SAND_DARK : grain > 0.93 ? SAND_DARK : grain < 0.03 ? WHITE : SAND;
        } else {
          const patch = noise(x * 0.07, y * 0.16) + (grain - 0.5) * 0.35 - depth * 0.004;
          color = GRASS[depth < 2 ? 3 : patch > 0.68 ? 2 : patch > 0.38 ? 1 : 0]!;
        }
        put(sx, y, lit(color));
      }
    }
    // Sandy path from the door down to the beach.
    const from = bluffY + 8;
    const to = beachY + 14;
    for (let y = from; y < to; y++) {
      const p = (y - from) / (to - from);
      const middle = lerp(39, -8, p * p) + Math.sin(p * 6) * 2;
      const half = 1.5 + p * 3;
      for (let x = Math.round(middle - half); x <= middle + half; x++) {
        if (maskAt(x + cx, y) === LAND) dot(x, y, hash(x, y) > 0.8 ? SAND_DARK : SAND);
      }
    }
  }

  const LEAF: RGB[] = [[36, 88, 62], [54, 118, 66], [92, 160, 78]];
  function paintBush(x: number, y: number, radius: number, flower: RGB) {
    for (let j = -radius; j <= 1; j++) {
      for (let i = -radius * 2; i <= radius * 2; i++) {
        const bump = Math.hypot(i / 1.8, j) + (noise((x + i) * 0.5, j * 0.6) - 0.5) * 2.4;
        if (bump > radius) continue;
        const shade = -j / radius + (hash(x + i, j) - 0.5) * 0.7;
        solid(x + i, y + j, LEAF[shade > 0.62 ? 2 : shade > 0.2 ? 1 : 0]!);
        if (hash(x + i, j + 40) > 0.9 && j < 0) solid(x + i, y + j, flower);
      }
    }
  }

  const CORAL: RGB = [236, 104, 92];
  const YELLOW: RGB = [255, 214, 96];
  const PINK: RGB = [240, 142, 178];
  function paintBushes() {
    paintBush(14, bluffY + 9, 4, PINK);
    paintBush(67, bluffY + 9, 5, CORAL);
    paintBush(92, bluffY + 13, 6, YELLOW);
    paintBush(-34, beachY + 27, 5, YELLOW);
    paintBush(30, beachY + 14, 6, PINK);
    paintBush(62, beachY + 22, 7, YELLOW);
    paintBush(-84, beachY + 26, 6, CORAL);
    for (let x = 120; x < cx; x += 47) paintBush(x, bluffY + 12 + Math.round(hash(x) * 22), 6, x % 2 ? PINK : YELLOW);
    for (let x = -130; x > -cx; x -= 53) paintBush(x, beachY + 25 + Math.round(hash(x) * 8), 6, x % 2 ? CORAL : YELLOW);
  }

  const block = (x: number, y: number, w: number, h: number, color: RGB) => rect(x, y, w, h, color, solid);
  const houseX = 20;
  const houseY = bluffY + 8;
  const WALL: RGB = [250, 238, 214];
  const WALL_SHADE: RGB = [214, 194, 172];
  const TEAL: RGB = [42, 148, 148];
  const WOOD: RGB = [120, 78, 58];
  const LIGHTS: ReadonlyArray<readonly [x: number, y: number]> = [
    [houseX + 5, houseY - 10],
    [houseX + 28, houseY - 10],
  ];

  function paintHouse(look: Look) {
    const w = 38;
    block(houseX, houseY - 15, w, 15, WALL);
    block(houseX, houseY - 15, w, 2, WALL_SHADE);
    block(houseX, houseY - 2, w, 2, ROCK[1]!);
    // Recessed porch with a hammock.
    block(houseX + 34, houseY - 13, 12, 11, [158, 126, 116]);
    block(houseX + 33, houseY - 2, 14, 2, WOOD);
    block(houseX + 46, houseY - 14, 1, 14, WOOD);
    block(houseX + 34, houseY - 14, 1, 14, WOOD);
    for (let i = 0; i < 11; i++) {
      const sag = Math.round(Math.sin((i / 10) * Math.PI) * 4);
      block(houseX + 35 + i, houseY - 11 + sag, 1, i > 1 && i < 9 ? 2 : 1, i % 3 ? CORAL : YELLOW);
    }
    // Terracotta roof with rows of tiles.
    for (let row = 0; row < 11; row++) {
      const inset = 10 - row;
      const from = houseX - 3 + inset;
      const to = houseX + 49 - inset * 0.8;
      for (let x = from; x < to; x++) {
        const tile = (x + (row >> 1) * 2) % 4;
        solid(x, houseY - 25 + row, row === 0 ? [240, 150, 104] : row === 10 ? [140, 62, 54] : tile === 0 ? [178, 80, 62] : [214, 106, 76]);
      }
    }
    block(houseX + 8, houseY - 29, 5, 7, WALL);
    block(houseX + 7, houseY - 30, 7, 2, ROCK[0]!);
    // Door and windows.
    block(houseX + 15, houseY - 12, 8, 11, WALL_SHADE);
    block(houseX + 16, houseY - 11, 6, 10, TEAL);
    solid(houseX + 20, houseY - 6, YELLOW);
    for (const [x, y] of LIGHTS) {
      block(x - 2, y - 1, 9, 8, TEAL);
      const glass = blend(lit([96, 150, 176]), LAMP, look.lamps);
      for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) put(cx + x + i, y + j, glass);
      block(x + 2, y, 1, 6, WALL);
      block(x, y + 2, 5, 1, WALL);
    }
    // Lamplight spills over wall and grass in three dithered steps.
    if (look.lamps > 0) {
      for (const [lx, ly] of [...LIGHTS, [houseX + 40, houseY - 9] as const]) {
        for (let j = -14; j < 24; j++) {
          for (let i = -22; i <= 22; i++) {
            const power = 1 - Math.hypot(i / 1.3, j > 0 ? j / 1.3 : j * 1.3) / 18;
            const x = lx + 2 + i;
            const y = ly + 3 + j;
            if (power <= 0 || y < houseY - 14) continue;
            const level = Math.floor(power * 3 + dither(x + cx, y)) / 3;
            put(x + cx, y, LAMP, level * 0.38 * look.lamps);
          }
        }
      }
    }
  }

  // --- Animated layers --------------------------------------------------------
  function drawStars(look: Look, t: number) {
    if (look.stars <= 0) return;
    const count = Math.round((width * horizon) / 260);
    for (let i = 0; i < count; i++) {
      const sx = Math.floor(hash(i, 1) * width);
      const y = Math.floor(hash(i, 2) ** 1.4 * horizon);
      if (maskAt(sx, y) !== SKY || Math.hypot(sx - cx - look.bodyX, y - horizon + look.bodyAltitude * height) < 13) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(t * (0.6 + hash(i, 3) * 1.6) + i);
      put(sx, y, WHITE, look.stars * twinkle * (0.35 + hash(i, 4) * 0.65));
      if (hash(i, 5) > 0.94) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (maskAt(sx + dx, y + dy) === SKY) put(sx + dx, y + dy, WHITE, look.stars * twinkle * 0.35);
        }
      }
    }
  }

  const overcastAt = (x: number, y: number) =>
    noise(x * 0.028, y * 0.07) * 0.65 + noise(x * 0.08 + 40, y * 0.17) * 0.35;

  function drawOvercast(look: Look, t: number) {
    if (look.overcast <= 0) return;
    const limit = Math.round(horizon * 0.82);
    for (let y = 0; y < limit; y++) {
      const threshold = lerp(0.22, 0.72, y / limit);
      for (let sx = 0; sx < width; sx++) {
        if (mask[y * width + sx] !== SKY) continue;
        const x = sx - cx - t * 2.2;
        const body = overcastAt(x, y) - threshold;
        const d = dither(sx, y);
        if (body <= 0 || look.overcast <= d) continue;
        // Light comes from above: tops are bright, bellies are dark.
        const shade = (overcastAt(x, y + 4) - overcastAt(x, y - 4)) * 4 + (d - 0.5) * 0.25;
        put(sx, y, shade > 0.3 ? look.cloudLight : shade > -0.35 ? look.cloudMid : look.cloudDark);
      }
    }
  }

  function drawClouds(look: Look, t: number) {
    const span = Math.max(width, 260) + 70;
    for (const [start, level, shape, speed] of CLOUDS) {
      const baseX = Math.round(((start * span + t * speed) % span) - 35);
      const baseY = Math.round(level * horizon);
      for (let j = -13; j <= 4; j++) {
        for (let i = -25; i <= 25; i++) {
          let shade = -9;
          for (const [px, py, r] of PUFFS[shape]) {
            const dx = i - px;
            const dy = j - py;
            if (dx * dx + dy * dy <= r * r) shade = Math.max(shade, (-dx * 0.4 - dy) / r - py * 0.05);
          }
          const sx = baseX + i;
          const y = baseY + j;
          const d = dither(sx, y);
          if (shade === -9 || look.clouds <= 0 || maskAt(sx, y) !== SKY) continue;
          const tone = shade + (d - 0.5) * 0.3 - (j > 1 ? 0.7 : 0);
          put(sx, y, tone > 0.4 ? look.cloudLight : tone > -0.15 ? look.cloudMid : look.cloudDark, look.clouds);
        }
      }
    }
  }

  function drawSea(look: Look, t: number) {
    const bodyX = cx + look.bodyX;
    const deep = beachY - horizon;
    const shallow = lit(SHALLOW);
    const foam = lit(WHITE);
    // Calmer wave highlights under rain let the ripples stand out.
    const highlight = 0.22 * (1 - look.rain * 0.55);
    for (let y = horizon; y < beachY + 5; y++) {
      const d = y - horizon;
      const band = Math.floor((d / deep) * 9) / 9;
      const base = blend(look.seaFar, look.seaNear, clamp(band));
      const wobble = Math.round(Math.sin(y * 0.9 + t * 1.7) * (0.6 + d * 0.05));
      const reflection = 0.45 - band * 0.2;
      const length = 5 + d * 0.32;
      const drift = (y % 2 ? 1 : -0.6) * t * (1.6 + d * 0.06);
      const glintHalf = (3 + d * 0.3) * look.spread;
      for (let sx = 0; sx < width; sx++) {
        if (mask[y * width + sx] !== WATER) continue;
        put(sx, y, base);
        const mirrorX = Math.min(width - 1, Math.max(0, sx + wobble));
        const i = (Math.max(0, horizon - 1 - Math.round(d * 1.25)) * width + mirrorX) * 4;
        put(sx, y, [out[i]!, out[i + 1]!, out[i + 2]!], reflection);

        const toShore = ground[sx]! - y;
        if (toShore < 9) put(sx, y, shallow, (Math.floor((1 - toShore / 9) * 3 + dither(sx, y)) / 3) * 0.5);

        const wave = noise((sx + drift) / length, y * 7.31);
        if (wave > 0.74) put(sx, y, look.glint, highlight);
        else if (wave < 0.24) put(sx, y, look.seaNear, 0.35);

        const away = Math.abs(sx - bodyX) / glintHalf;
        if (away < 1 && look.sparkle > 0) {
          const cell = (sx + (y % 2)) >> 1;
          const phase = Math.floor(t * 3 + hash(cell, y) * 7);
          if (hash(cell + phase * 57, y) < look.sparkle * (1 - away) * 0.8) put(sx, y, look.glint, 0.85);
        }

        const swash = 2 + Math.sin(t * 0.9 + (sx - cx) * 0.045) * 1.6;
        const gap = noise((sx - cx) * 0.2 + t * 0.3, 3);
        if (toShore <= swash && toShore > swash - 1.3 && gap > 0.25) put(sx, y, foam, 0.8);
        if (Math.round(toShore - swash * 1.7) === 5 && gap > 0.52) put(sx, y, foam, 0.45);
      }
    }
  }

  function drawJangada(look: Look, t: number) {
    const x = -27;
    const y = horizon + Math.round((beachY - horizon) * 0.42) + Math.round(Math.sin(t * 1.1) * 0.8);
    const SAIL: RGB = [255, 246, 226];
    for (let row = 1; row < 11; row++) {
      const half = (11 - row) * 0.5;
      const sway = Math.round(Math.sin(row * 1.1 + t * 2) * 1.2);
      for (let i = -half * 1.6; i < half * 0.6; i++) {
        if (maskAt(Math.round(x + i + sway) + cx, y + 1 + row) === WATER) dot(x + i + sway, y + 1 + row, SAIL, 0.28);
      }
    }
    for (let row = 0; row < 18; row++) {
      const reach = Math.round(Math.sin((row / 18) * 2.1) * 11);
      for (let i = 1; i <= reach; i++) {
        dot(x - i, y - 20 + row, row > 10 && row < 14 ? CORAL : i === reach ? [222, 204, 184] : SAIL);
      }
    }
    rect(x, y - 21, 1, 21, WOOD);
    rect(x - 12, y - 1, 20, 1, [196, 140, 92]);
    rect(x - 10, y, 17, 1, WOOD);
    if (look.lamps > 0.5) {
      put(cx + x + 5, y - 3, LAMP, look.lamps);
      put(cx + x + 5, y + 2, LAMP, look.lamps * 0.5);
    }
  }

  function drawPalm(x: number, y: number, size: number, lean: number, t: number) {
    for (let s = 0; s <= size; s++) {
      const p = s / size;
      const tx = Math.round(x + lean * p * p);
      const ring = s % 4 === 0;
      dot(tx, y - s, ring ? [112, 78, 62] : [172, 128, 92]);
      dot(tx + 1, y - s, ring ? [90, 62, 56] : [134, 96, 74]);
      if (p < 0.12) dot(tx - 1, y - s, [172, 128, 92]);
    }
    const crownX = Math.round(x + lean);
    const crownY = y - size;
    const reach = 12 + size * 0.16;
    const angles = [-3.5, 0.35, -3.05, -0.1, -2.55, -0.6, -2.05, -1.1, -1.55];
    angles.forEach((angle, index) => {
      const a = angle + Math.sin(t * 0.9 + index * 0.8 + x) * 0.05;
      for (let s = 1; s < reach; s++) {
        const fx = crownX + Math.cos(a) * s;
        const fy = crownY + Math.sin(a) * s * 0.85 + s * s * 0.034;
        const leaflet = Math.round(Math.sin((s / reach) * Math.PI) * 3.4);
        for (let j = 1; j <= leaflet; j++) dot(fx, fy + j, LEAF[j === leaflet ? 0 : 1]!);
        dot(fx, fy, LEAF[index % 2 && s > 3 ? 1 : 2]!);
      }
    });
    rect(crownX - 1, crownY + 1, 2, 2, [146, 98, 58]);
    rect(crownX + 2, crownY + 2, 2, 2, [118, 78, 52]);
  }

  function drawPalms(t: number) {
    drawPalm(-60, beachY + 19, 54, -12, t);
    drawPalm(-52, beachY + 23, 38, 10, t);
    drawPalm(76, bluffY + 12, 46, 8, t);
    for (let x = 150; x < cx + 20; x += 74) drawPalm(x, bluffY + 15, 44 + Math.round(hash(x) * 14), x % 4 ? 9 : -9, t);
    for (let x = -152; x > -cx - 20; x -= 82) drawPalm(x, beachY + 20, 44 + Math.round(hash(x) * 14), x % 4 ? 10 : -10, t);
  }

  /** Drawn right after the sea, so boat and palms stay in front. */
  function drawRipples(look: Look, t: number) {
    if (look.rain <= 0) return;
    const rings = Math.round((width * (beachY - horizon)) / 170);
    for (let i = 0; i < rings; i++) {
      const life = t * (0.9 + hash(i, 11) * 0.5) + hash(i, 12);
      const cycle = Math.floor(life);
      const p = life - cycle;
      const x = Math.floor(hash(i, cycle + 13) * width);
      const depth = hash(i, cycle + 14);
      const y = horizon + 2 + Math.floor(depth * (beachY - horizon));
      const rx = 1 + p * (2 + depth * 4);
      const ry = rx * 0.38;
      const steps = Math.ceil(rx * 6);
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const px = Math.round(x + Math.cos(a) * rx);
        const py = Math.round(y + Math.sin(a) * ry);
        if (maskAt(px, py) === WATER) put(px, py, RIPPLE, (1 - p) * 0.72 * look.rain);
      }
      if (p < 0.22 && maskAt(x, y) === WATER) put(x, y, SPLASH, (1 - p / 0.22) * 0.85 * look.rain);
    }
  }

  function drawRain(look: Look, t: number) {
    if (look.rain <= 0) return;
    const slant = 0.36;
    const drops = Math.round(((width * height) / 120) * look.rain);
    for (let i = 0; i < drops; i++) {
      const near = i % 3 === 0;
      const y = Math.floor((hash(i, 21) * height + t * (near ? 250 : 180)) % (height + 12)) - 12;
      const reach = width + height * slant;
      const x = hash(i, 22) * reach - y * slant;
      for (let j = 0; j < (near ? 8 : 5); j++) put(Math.round(x - j * slant), y + j, RAINDROP, near ? 0.5 : 0.28);
    }
  }

  // --- Frame ------------------------------------------------------------------
  const base = new Uint8ClampedArray(width * height * 4);
  let baseLook: Look | null = null;

  return {
    render(target, look, seconds) {
      light = look.light;
      if (look !== baseLook) {
        out = base;
        paintSky(look);
        paintMountains(look);
        paintLand();
        paintHouse(look);
        paintBushes();
        baseLook = look;
      }
      target.set(base);
      out = target;
      drawStars(look, seconds);
      drawOvercast(look, seconds);
      drawClouds(look, seconds);
      drawSea(look, seconds);
      drawRipples(look, seconds);
      drawJangada(look, seconds);
      drawPalms(seconds);
      drawRain(look, seconds);
    },
  };
}
