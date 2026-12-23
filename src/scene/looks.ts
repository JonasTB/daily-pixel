import type { ScenarioId } from "../day";

export type RGB = readonly [number, number, number];

/** Everything that changes with time and weather. Geometry never depends on it. */
export interface Look {
  /** Gradient stops, from the top of the sky to the horizon. */
  sky: readonly RGB[];
  cloudLight: RGB;
  cloudMid: RGB;
  cloudDark: RGB;
  far: RGB;
  farLit: RGB;
  near: RGB;
  nearLit: RGB;
  seaFar: RGB;
  seaNear: RGB;
  glint: RGB;
  /** Glitter density and spread on the water. */
  sparkle: number;
  spread: number;
  /** Multiplier applied to the colors of land, house, trees and boat. */
  light: RGB;
  /** Celestial body: x in pixels from the center, altitude as a fraction of the height. */
  bodyX: number;
  bodyAltitude: number;
  body: RGB;
  halo: RGB;
  /** Intensities from 0 to 1. */
  sun: number;
  moon: number;
  stars: number;
  clouds: number;
  overcast: number;
  rain: number;
  lamps: number;
}

const hex = (value: string): RGB => {
  const n = Number.parseInt(value, 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const hexes = (values: string) => values.split(" ").map(hex);

export const LOOKS: Record<ScenarioId, Look> = {
  manha: {
    sky: hexes("5b6fb0 9a8cc4 e3a3c0 f8c1b4 ffe0bf"),
    cloudLight: hex("ffe9de"), cloudMid: hex("f4bdc4"), cloudDark: hex("bd90b8"),
    far: hex("9c86b4"), farLit: hex("cf9fb9"),
    near: hex("5f6c92"), nearLit: hex("8a84a2"),
    seaFar: hex("dba9ba"), seaNear: hex("4f7ea6"),
    glint: hex("fff0d0"), sparkle: 0.75, spread: 1,
    light: [0.98, 0.86, 0.88],
    bodyX: -48, bodyAltitude: 0.09, body: hex("fff3d6"), halo: hex("ffcdb0"),
    sun: 1, moon: 0, stars: 0, clouds: 0.8, overcast: 0, rain: 0, lamps: 0.25,
  },
  tarde: {
    sky: hexes("1f74d0 3a93e4 69b5f0 9ed4f6 d3eefa"),
    cloudLight: hex("ffffff"), cloudMid: hex("dcebf8"), cloudDark: hex("a9c6e3"),
    far: hex("7fa3cf"), farLit: hex("a3c2e0"),
    near: hex("3f7f78"), nearLit: hex("5fa283"),
    seaFar: hex("5bb8e0"), seaNear: hex("1f86b8"),
    glint: hex("ffffff"), sparkle: 0.5, spread: 4,
    light: [1.04, 1.02, 0.98],
    bodyX: 46, bodyAltitude: 0.29, body: hex("fff8d8"), halo: hex("d8f0ff"),
    sun: 1, moon: 0, stars: 0, clouds: 1, overcast: 0, rain: 0, lamps: 0,
  },
  nublado: {
    sky: hexes("6f86a3 869bb4 9db0c4 b4c3d1 c9d3dc"),
    cloudLight: hex("d3dde7"), cloudMid: hex("aebccb"), cloudDark: hex("8596ac"),
    far: hex("8597ae"), farLit: hex("96a7ba"),
    near: hex("55707a"), nearLit: hex("6b858a"),
    seaFar: hex("9bb0c1"), seaNear: hex("4d7089"),
    glint: hex("dfe9f0"), sparkle: 0, spread: 4,
    light: [0.8, 0.86, 0.92],
    bodyX: 46, bodyAltitude: 0.29, body: hex("e6edf2"), halo: hex("c9d3dc"),
    sun: 0, moon: 0, stars: 0, clouds: 0.6, overcast: 1, rain: 0, lamps: 0.2,
  },
  chuva: {
    sky: hexes("3f5068 50637b 63778e 788ba0 8fa0b1"),
    cloudLight: hex("8796aa"), cloudMid: hex("65778f"), cloudDark: hex("4b5c73"),
    far: hex("64778e"), farLit: hex("6f8298"),
    near: hex("3d5460"), nearLit: hex("4a636c"),
    seaFar: hex("758b9d"), seaNear: hex("34536b"),
    glint: hex("c4d3e0"), sparkle: 0, spread: 4,
    light: [0.6, 0.68, 0.8],
    bodyX: 20, bodyAltitude: 0.2, body: hex("a9b8c6"), halo: hex("8fa0b1"),
    sun: 0, moon: 0, stars: 0, clouds: 0.3, overcast: 1, rain: 1, lamps: 0.8,
  },
  "por-do-sol": {
    sky: hexes("3b3470 7d4587 cf5f6e f58f4f ffd071"),
    cloudLight: hex("ffc37a"), cloudMid: hex("e5786a"), cloudDark: hex("8a4a7a"),
    far: hex("7a4574"), farLit: hex("b0596c"),
    near: hex("43315a"), nearLit: hex("754458"),
    seaFar: hex("f0a35c"), seaNear: hex("54406f"),
    glint: hex("ffe49a"), sparkle: 0.95, spread: 1.2,
    light: [1, 0.78, 0.68],
    bodyX: -42, bodyAltitude: 0.025, body: hex("fff0a8"), halo: hex("ffb84f"),
    sun: 1, moon: 0, stars: 0.12, clouds: 0.9, overcast: 0, rain: 0, lamps: 0.6,
  },
  noite: {
    sky: hexes("070b22 0d1538 16224f 233567 3a4f82"),
    cloudLight: hex("4a5c8e"), cloudMid: hex("2f3e6c"), cloudDark: hex("1f2b52"),
    far: hex("1d2950"), farLit: hex("2b3a68"),
    near: hex("121c38"), nearLit: hex("1c2a4a"),
    seaFar: hex("2f4475"), seaNear: hex("0e1a3c"),
    glint: hex("dfe8ff"), sparkle: 0.65, spread: 0.8,
    light: [0.3, 0.38, 0.66],
    bodyX: -42, bodyAltitude: 0.13, body: hex("f4f1da"), halo: hex("4a63a0"),
    sun: 0, moon: 1, stars: 1, clouds: 0.35, overcast: 0, rain: 0, lamps: 1,
  },
};

/** Interpolates every number inside two values of the same shape. */
export function mix<T>(from: T, to: T, progress: number): T {
  if (typeof from === "number") return (from * (1 - progress) + (to as number) * progress) as T;
  if (Array.isArray(from)) return from.map((item, i) => mix(item, (to as unknown[])[i], progress)) as T;
  return Object.fromEntries(
    Object.entries(from as object).map(([key, value]) => [
      key,
      mix(value, (to as Record<string, unknown>)[key], progress),
    ]),
  ) as T;
}
