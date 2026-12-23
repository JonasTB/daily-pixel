import { LOOKS, type Look, mix } from "./scene/looks";

export const SCENARIO_IDS = ["manha", "tarde", "nublado", "chuva", "por-do-sol", "noite"] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

interface Scenario {
  label: string;
  condition: string;
  /** Hour the scenario button jumps to. */
  hour: number;
}

export const CITY = "Fortaleza";

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  manha: { label: "Manhã", condition: "Céu limpo", hour: 6 },
  tarde: { label: "Tarde", condition: "Ensolarado", hour: 12 },
  nublado: { label: "Nublado", condition: "Nublado", hour: 14 },
  chuva: { label: "Chuva", condition: "Chuva", hour: 16 },
  "por-do-sol": { label: "Pôr do sol", condition: "Céu limpo", hour: 18 },
  noite: { label: "Noite", condition: "Noite clara", hour: 21 },
};

export interface HourReading {
  scenario: ScenarioId;
  temperature: number;
  look: Look;
}

const at = (scenario: ScenarioId, temperature: number, look = LOOKS[scenario]): HourReading => ({
  scenario,
  temperature,
  look,
});
/** Late morning: the sunrise look gradually turns into the midday one. */
const lateMorning = (temperature: number, progress: number) =>
  at("manha", temperature, mix(LOOKS.manha, LOOKS.tarde, progress));

/** One simulated day; the index is the local hour. Not a real forecast. */
export const DAY: readonly HourReading[] = [
  at("noite", 26),
  at("noite", 25),
  at("noite", 25),
  at("noite", 25),
  at("noite", 24),
  at("manha", 24),
  at("manha", 25),
  at("manha", 26),
  lateMorning(28, 0.3),
  lateMorning(29, 0.55),
  lateMorning(30, 0.75),
  lateMorning(31, 0.9),
  at("tarde", 31),
  at("tarde", 30),
  at("nublado", 28),
  at("chuva", 26),
  at("chuva", 25),
  at("por-do-sol", 27),
  at("por-do-sol", 27),
  at("noite", 27),
  at("noite", 27),
  at("noite", 26),
  at("noite", 26),
  at("noite", 26),
];

export const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
