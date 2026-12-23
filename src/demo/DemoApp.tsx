import { useState } from "react";
import { CITY, SCENARIO_IDS } from "../day";
import { PixelText } from "../PixelText";
import { SceneCanvas } from "../SceneCanvas";
import { Timeline } from "../weather/Timeline";
import { DAY, formatHour, SCENARIOS } from "./day";

const slots = DAY.map(({ scenario, temperature }, key) => ({ key, scenario, temperature }));

/** The six simulated scenarios. Development only: `main.tsx` never loads it in production. */
export function DemoApp() {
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
        <p className="badges">
          <span className="badge">Dados simulados</span>
        </p>
      </header>

      <section className="panel" aria-label="Linha do tempo simulada">
        <Timeline
          slots={slots}
          index={hour}
          label={formatHour(hour)}
          valueText={`${formatHour(hour)}, ${reading.temperature} °C, ${condition}`}
          onSelect={setHour}
        />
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
