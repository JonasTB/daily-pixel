import { type CSSProperties, useState } from "react";
import { CITY, DAY, formatHour, SCENARIO_IDS, SCENARIOS } from "./day";
import { PixelText } from "./PixelText";
import { SceneCanvas } from "./SceneCanvas";

const temperatures = DAY.map((reading) => reading.temperature);
const coldest = Math.min(...temperatures);
const hottest = Math.max(...temperatures);
const barHeight = (temperature: number) => 30 + (70 * (temperature - coldest)) / (hottest - coldest);

export function App() {
  const [hour, setHour] = useState(SCENARIOS.manha.hour);
  const reading = DAY[hour]!;
  const { condition } = SCENARIOS[reading.scenario];

  return (
    <main className="app" data-scenario={reading.scenario}>
      <SceneCanvas look={reading.look} />

      <header className="reading">
        <h1>
          <PixelText className="city" text={CITY} />
        </h1>
        <PixelText className="temperature" text={`${reading.temperature}°`} />
        <PixelText className="condition" text={condition} />
        <p className="badge">Dados simulados</p>
      </header>

      <section className="panel" aria-label="Linha do tempo simulada">
        <div className="timeline">
          <div className="bars" aria-hidden="true">
            {DAY.map(({ scenario, temperature }, index) => (
              <span
                key={index}
                className={index === hour ? "bar current" : "bar"}
                data-scenario={scenario}
                style={{ height: `${barHeight(temperature)}%` }}
              />
            ))}
          </div>
          <div className="marker" style={{ "--at": (hour + 0.5) / DAY.length } as CSSProperties} aria-hidden="true">
            <span>{formatHour(hour)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={DAY.length - 1}
            value={hour}
            onChange={(event) => setHour(Number(event.target.value))}
            aria-label="Horário"
            aria-valuetext={`${formatHour(hour)}, ${reading.temperature} °C, ${condition}`}
          />
        </div>
        <div className="ticks" aria-hidden="true">
          {[0, 6, 12, 18].map((tick) => (
            <span key={tick}>{formatHour(tick)}</span>
          ))}
        </div>
        <div className="scenarios" role="group" aria-label="Cenários simulados">
          {SCENARIO_IDS.map((id) => (
            <button
              key={id}
              type="button"
              data-scenario={id}
              aria-pressed={id === reading.scenario}
              onClick={() => setHour(SCENARIOS[id].hour)}
            >
              {SCENARIOS[id].label}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
