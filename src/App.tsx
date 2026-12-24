import { type CSSProperties, useState } from "react";
import { type City, loadCity, saveCity } from "./location/city";
import { CitySelector } from "./location/CitySelector";
import { PixelText } from "./PixelText";
import { SceneCanvas } from "./SceneCanvas";
import { describe } from "./weather/reading";
import { sceneryOf } from "./weather/scenery";
import { localTime } from "./weather/time";
import { Timeline } from "./weather/Timeline";
import { useWeather } from "./weather/useWeather";
import { currentSample, upcoming } from "./weather/window";

/** Narrower groups have no room for their own label. */
const LABEL_SLOTS = 7;

export function App() {
  const [city, setCity] = useState(loadCity);
  const { snapshot, now } = useWeather(city);
  /** A forecast instant, or null for the current estimate. */
  const [selected, setSelected] = useState<number | null>(null);

  const selectCity = (chosen: City) => {
    if (chosen.id === city.id) return;
    setCity(chosen);
    saveCity(chosen);
    setSelected(null);
  };

  const { timeZone } = city;
  const local = localTime(timeZone);
  const { weather } = snapshot;
  const hours = upcoming(weather, now, timeZone);
  // An hour that left the window is not found, which brings the selection back to "Agora".
  const index = hours.findIndex((hour) => hour.time === selected) + 1;
  const hour = hours[index - 1];
  const reading = describe(snapshot, now, timeZone, hour);
  const sun = weather?.sun ?? [];
  const { look, scenario } = sceneryOf(reading.sample, sun, timeZone);

  const current = currentSample(weather, now);
  const slots = [{ time: 0, sample: current }, ...hours].map(({ time, sample }) => ({
    key: time,
    temperature: sample?.temperature ?? null,
    scenario: sceneryOf(sample, sun, timeZone).scenario,
  }));
  // A clock change can leave no hour of tomorrow in the window, or some of the day after it.
  const tomorrow = hours.filter((item) => item.tomorrow);
  const laterSlots = hours.filter((item) => item.later).length;
  const todaySlots = slots.length - tomorrow.length - laterSlots;

  return (
    <main className="app" data-scenario={scenario}>
      <SceneCanvas look={look} />

      <header className="reading">
        <CitySelector city={city} onSelect={selectCity} />
        {reading.temperature && <PixelText className="temperature" text={reading.temperature} />}
        <PixelText className="condition" text={reading.condition} />
        <p className="badges">
          {reading.badges.map((badge) => (
            <span key={badge} className="badge">
              {badge}
            </span>
          ))}
        </p>
      </header>

      <section className="panel" aria-label="Agora e próximas 24 horas">
        <Timeline
          slots={slots}
          index={index}
          label={hour ? local.time(hour.time) : "Agora"}
          valueText={[
            ...(hour ? [] : ["Agora"]),
            reading.validity,
            reading.temperature && `${reading.temperature}C`,
            reading.condition,
            // "Previsão" and "Sem previsão" already open the validity text.
            ...reading.badges.filter((badge) => !reading.validity.startsWith(badge)),
            reading.note,
          ]
            .filter(Boolean)
            .join(". ")}
          onSelect={(position) => setSelected(hours[position - 1]?.time ?? null)}
        />
        <div className="hours" aria-hidden="true">
          <span>Agora</span>
          {hours.map(({ time }, i) =>
            // The first positions belong to the "Agora" label. An hour that happens twice is labeled once.
            i >= 4 &&
            Number(local.time(time).slice(0, 2)) % 6 === 0 &&
            local.time(time) !== local.time(hours[i - 1]!.time) ? (
              <span key={time} className="tick" style={{ "--at": (i + 1.5) / slots.length } as CSSProperties}>
                {local.time(time)}
              </span>
            ) : null,
          )}
        </div>
        <div className="days" aria-hidden="true">
          <span style={{ flexGrow: todaySlots }}>
            {todaySlots >= LABEL_SLOTS && (
              <>
                Hoje<span className="day-date"> {local.date(now)}</span>
              </>
            )}
          </span>
          {tomorrow[0] && (
            <span
              className={tomorrow.length < LABEL_SLOTS ? "tomorrow narrow" : "tomorrow"}
              style={{ flexGrow: tomorrow.length }}
            >
              Amanhã<span className="day-date"> {local.date(tomorrow[0].time)}</span>
            </span>
          )}
          {laterSlots > 0 && <span style={{ flexGrow: laterSlots }} />}
        </div>
        <div className="details">
          <div className="times">
            <p className="validity">{reading.validity}</p>
            <p className="fetched">{reading.fetched}</p>
            <p className="note">{reading.note}</p>
          </div>
          <button type="button" aria-pressed={index === 0} onClick={() => setSelected(null)}>
            Agora
          </button>
          <p className="credit">
            <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
              Open-Meteo
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br" target="_blank" rel="noopener noreferrer">
              CC BY 4.0
            </a>{" "}
            · Dados adaptados para a representação visual
          </p>
        </div>
      </section>
    </main>
  );
}
