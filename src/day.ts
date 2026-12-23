/** The six looks the scene can take. */
export const SCENARIO_IDS = ["manha", "tarde", "nublado", "chuva", "por-do-sol", "noite"] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export const CITY = "Fortaleza";
