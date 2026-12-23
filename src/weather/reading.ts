import { conditionOf } from "./conditions";
import { isStale } from "./freshness";
import type { Sample } from "./model";
import { HOUR, localTime } from "./time";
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
export function describe(
  { weather, cached, status }: Snapshot,
  now: number,
  timeZone: string,
  hour?: UpcomingHour,
): Reading {
  const local = localTime(timeZone);
  const sample = hour ? hour.sample : currentSample(weather, now);
  const condition = conditionOf(sample?.code ?? null);
  const stale = sample !== undefined && weather !== undefined && isStale(hour ? weather.fetchedAt : sample.time, now);
  const badges: string[] = [];
  if (!weather) badges.push(status === "loading" ? "Buscando dados" : "Sem dados");
  else if (hour) badges.push(sample ? "Previsão" : "Sem previsão");
  else if (sample) badges.push(stale ? "Última estimativa do modelo" : "Condição atual estimada por modelo");
  if (stale) badges.push(STALE);
  if (weather && cached) badges.push(CACHED);

  const instant = (time: number) => `${local.date(time)} às ${local.time(time)}`;
  /** An instant whose local hour happens twice, with its offset. Short, to fit one line on a phone. */
  const repeated = (time: number) => {
    const offset = local.repeated(time);
    return offset && `${local.date(time)}, ${local.time(time)} ${offset}`;
  };
  const forecast = ({ time, tomorrow, later }: UpcomingHour) =>
    repeated(time) ?? `${tomorrow ? "amanhã, " : later ? "" : "hoje, "}${local.date(time)}, às ${local.time(time)}`;
  const estimate = (time: number) => {
    const text = repeated(time);
    if (text) return `Estimativa: ${text}`;
    return `${sample ? "Estimativa válida em" : "Última estimativa:"} ${instant(time)}`;
  };
  const precipitation = (end: number) =>
    repeated(end - HOUR) || repeated(end)
      ? `Precipitação: 1 h até ${[local.time(end), local.repeated(end)].filter(Boolean).join(" ")}`
      : `Precipitação entre ${local.time(end - HOUR)} e ${local.time(end)}`;

  return {
    sample,
    temperature: sample && sample.temperature !== null ? `${Math.round(sample.temperature)}°` : undefined,
    condition: condition?.label ?? (hour || sample ? "Condição indisponível" : "Condição atual indisponível"),
    badges,
    validity: hour
      ? `${sample ? "Previsão" : "Sem previsão"}: ${forecast(hour)}`
      : weather
        ? estimate(weather.current.time)
        : "Nenhuma estimativa recebida",
    fetched: weather
      ? `Última busca: ${repeated(weather.fetchedAt) ?? instant(weather.fetchedAt)}`
      : status === "failed"
        ? "Busca falhou; tentará de novo"
        : "Nenhuma busca concluída",
    note: hour && condition?.precipitation ? precipitation(hour.time) : undefined,
  };
}
