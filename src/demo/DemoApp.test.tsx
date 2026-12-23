import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCENARIO_IDS } from "../day";
import { LOOKS } from "../scene/looks";
import { DAY, SCENARIOS } from "./day";
import { DemoApp } from "./DemoApp";

let root: Root;
let host: HTMLElement;

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)!;
const pressed = () => [...host.querySelectorAll("button[aria-pressed=true]")].map((button) => button.textContent);

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // Drawing is covered by render.test.ts; here only the interface matters.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root.render(<DemoApp />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("simulated day", () => {
  it("has 24 hours and six scenarios, each reachable at its own hour", () => {
    expect(DAY).toHaveLength(24);
    expect(new Set(DAY.map((reading) => reading.scenario))).toEqual(new Set(SCENARIO_IDS));
    for (const id of SCENARIO_IDS) {
      expect(DAY[SCENARIOS[id].hour]).toMatchObject({ scenario: id, look: LOOKS[id] });
    }
  });
});

describe("DemoApp", () => {
  it.each([
    ["Manhã", "06:00", "25°", "Céu limpo"],
    ["Tarde", "12:00", "31°", "Ensolarado"],
    ["Nublado", "14:00", "28°", "Nublado"],
    ["Chuva", "16:00", "25°", "Chuva"],
    ["Pôr do sol", "18:00", "27°", "Céu limpo"],
    ["Noite", "21:00", "26°", "Noite clara"],
  ])("%s shows %s, %s and %s", async (label, hour, temperature, condition) => {
    const button = [...host.querySelectorAll("button")].find((item) => item.textContent === label)!;
    await act(async () => button.click());
    expect(pressed()).toEqual([label]);
    expect($(".marker").textContent).toBe(hour);
    expect($(".temperature").getAttribute("aria-label")).toBe(temperature);
    expect($(".condition").getAttribute("aria-label")).toBe(condition);
  });

  it("follows the timeline", async () => {
    const slider = $<HTMLInputElement>("input[type=range]");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "15");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(pressed()).toEqual(["Chuva"]);
    expect(slider.getAttribute("aria-valuetext")).toBe("15:00, 26 °C, Chuva");
  });

  it("labels the data as simulated and names the city", () => {
    expect($(".badge").textContent).toBe("Dados simulados");
    expect($(".city").getAttribute("aria-label")).toBe("Fortaleza");
  });
});
