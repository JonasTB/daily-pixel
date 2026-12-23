import type { ScenarioId } from "../day";
import { type Look, LOOKS, mix } from "../scene/looks";
import { type Condition, conditionOf } from "./conditions";
import type { Sample, SunTimes } from "./model";
import { HOUR, localTime } from "./time";

export interface Scenery {
  /** Closest of the existing scenarios; gives the timeline bars their color. */
  scenario?: ScenarioId;
  look: Look;
}

type Light = "manha" | "tarde" | "por-do-sol" | "noite";

/** Used when there is no valid condition: daylight without sun, moon, clouds or rain. */
const NEUTRAL: Scenery = {
  look: { ...LOOKS.tarde, sun: 0, moon: 0, stars: 0, clouds: 0, overcast: 0, rain: 0, sparkle: 0 },
};

/** The solar events of the local day of `time`, or none when they do not enclose its daylight. */
function sunOn(time: number, sun: readonly SunTimes[], timeZone: string): Partial<SunTimes> {
  const { day } = localTime(timeZone);
  const isToday = (instant: number | null) => instant !== null && day(instant) === day(time);
  const times = sun.find(({ sunrise, sunset }) => isToday(sunrise ?? sunset));
  if (!times) return {};
  const { sunrise, sunset } = times;
  // Near the poles the sun may not rise, or may set only on the next day.
  if (sunrise !== null && sunset !== null && (sunrise === sunset || !isToday(sunset))) return {};
  return times;
}

function lightAt({ time, isDay }: Sample, sun: readonly SunTimes[], timeZone: string): Light | undefined {
  const events = sunOn(time, sun, timeZone);
  const sunrise = events.sunrise ?? undefined;
  const sunset = events.sunset ?? undefined;
  if (isDay === false) return "noite";
  if (isDay === null) {
    if (sunrise === undefined || sunset === undefined) return undefined;
    if (time < sunrise || time >= sunset) return "noite";
  }
  if (sunrise !== undefined && time < sunrise + HOUR) return "manha";
  if (sunset !== undefined && time >= sunset - HOUR) return "por-do-sol";
  return "tarde";
}

function dense(light: Light, rain: number): Look {
  if (light === "noite") {
    return { ...LOOKS.noite, moon: 0, stars: 0, sparkle: 0, overcast: 1, rain };
  }
  const gray = mix(LOOKS.nublado, LOOKS.chuva, rain);
  if (light === "tarde") return gray;
  // A little of the sunrise or sunset color still gets through the clouds.
  return { ...mix(gray, LOOKS[light], 0.3), sun: 0, stars: 0, sparkle: 0, overcast: 1, rain };
}

function paint(light: Light, { sky, rain }: Condition): Look {
  const base = LOOKS[light];
  if (sky === "clear") return base;
  if (sky === "dense") return dense(light, rain);
  // Partial overcast is only meant for transitions: held still, it looks like a checkerboard.
  return { ...base, clouds: 1, overcast: sky === "partly" ? 1 : 0 };
}

/** One object per combination: SceneCanvas restarts its transition when the object changes. */
const painted = new Map<string, Look>();

export function sceneryOf(sample: Sample | undefined, sun: readonly SunTimes[], timeZone: string): Scenery {
  const condition = sample && conditionOf(sample.code);
  const light = sample && lightAt(sample, sun, timeZone);
  if (!condition || !light) return NEUTRAL;
  const key = `${light} ${condition.sky} ${condition.rain}`;
  const look = painted.get(key) ?? paint(light, condition);
  painted.set(key, look);
  const scenario = condition.rain > 0 ? "chuva" : condition.sky === "dense" ? "nublado" : light;
  return { scenario, look };
}
