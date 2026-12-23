import { conditionOf } from "./conditions";
import { isStale } from "./freshness";
import type { Sample } from "./model";
import { formatDate, formatInstant, formatTime, HOUR } from "./time";
import type { Snapshot } from "./updates";
import { currentSample, type UpcomingHour } from "./window";

/** Everything the interface says about the selected instant. */
export interface Reading {
  sample?: Sample;
  temperature?: string;
  condition: string;
  /** What kind of data this is, followed by its warnings. */
  badges: string[];
  /** The instant the values are valid for. */
  validity: string;
  /** The last successful fetch. */
  fetched: string;
  note?: string;
}

const STALE = "Dados desatualizados";
const CACHED = "Dados em cache";

/** Describes the current estimate, or the given forecast hour. */
export function describe({ weather, cached, status }: Snapshot, now: number, hour?: UpcomingHour): Reading {
  const sample = hour ? hour.sample : currentSample(weather, now);
  const condition = conditionOf(sample?.code ?? null);
  const stale = sample !== undefined && weather !== undefined && isStale(hour ? weather.fetchedAt : sample.time, now);
  const badges: string[] = [];
  if (!weather) badges.push(status === "loading" ? "Buscando dados" : "Sem dados");
  else if (hour) badges.push(sample ? "Previsão" : "Sem previsão");
  else if (sample) badges.push(stale ? "Última estimativa do modelo" : "Condição atual estimada por modelo");
  if (stale) badges.push(STALE);
  if (weather && cached) badges.push(CACHED);

  const day = hour && `${hour.tomorrow ? "amanhã" : "hoje"}, ${formatDate(hour.time)}, às ${formatTime(hour.time)}`;
  return {
    sample,
    temperature: sample && sample.temperature !== null ? `${Math.round(sample.temperature)}°` : undefined,
    condition: condition?.label ?? (hour || sample ? "Condição indisponível" : "Condição atual indisponível"),
    badges,
    validity: hour
      ? `${sample ? "Previsão" : "Sem previsão"}: ${day}`
      : weather
        ? `${sample ? "Estimativa válida em" : "Última estimativa:"} ${formatInstant(weather.current.time)}`
        : "Nenhuma estimativa recebida",
    fetched: weather
      ? `Última busca: ${formatInstant(weather.fetchedAt)}`
      : status === "failed"
        ? "Busca falhou; tentará de novo"
        : "Nenhuma busca concluída",
    note:
      hour && condition?.precipitation
        ? `Precipitação entre ${formatTime(hour.time - HOUR)} e ${formatTime(hour.time)}`
        : undefined,
  };
}
