export interface Condition {
  /** Drawn with PixelText: at most 27 characters fit a 375 px screen. */
  label: string;
  sky: "clear" | "few" | "partly" | "dense";
  /** Intensity of the existing rain effect. */
  rain: number;
  /** Hourly codes of this kind describe the hour before their time. */
  precipitation: boolean;
}

const dry = (label: string, sky: Condition["sky"]): Condition => ({ label, sky, rain: 0, precipitation: false });
const wet = (label: string, rain: number): Condition => ({ label, sky: "dense", rain, precipitation: true });

const drizzle = wet("Garoa", 0.25);
const freezingDrizzle = wet("Garoa congelante", 0.25);
const rain = wet("Chuva", 1);
const freezingRain = wet("Chuva congelante", 1);
const showers = wet("Pancadas", 1);
const snow = wet("Neve", 0);
const snowShowers = wet("Pancadas de neve", 0);
const hail = wet("Trovoada com granizo", 1);
const fog = dry("Nevoeiro", "dense");

/** WMO weather interpretation codes used by Open-Meteo. */
export const CONDITIONS: ReadonlyMap<number, Condition> = new Map([
  [0, dry("Céu limpo", "clear")],
  [1, dry("Predominantemente limpo", "few")],
  [2, dry("Parcialmente nublado", "partly")],
  [3, dry("Nublado", "dense")],
  [45, fog], [48, fog],
  [51, drizzle], [53, drizzle], [55, drizzle],
  [56, freezingDrizzle], [57, freezingDrizzle],
  [61, rain], [63, rain], [65, rain],
  [66, freezingRain], [67, freezingRain],
  [71, snow], [73, snow], [75, snow], [77, snow],
  [80, showers], [81, showers], [82, showers],
  [85, snowShowers], [86, snowShowers],
  [95, wet("Trovoada", 1)],
  [96, hail], [99, hail],
]);

export const conditionOf = (code: number | null) => (code === null ? undefined : CONDITIONS.get(code));
