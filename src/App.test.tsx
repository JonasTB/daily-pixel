import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { artSize } from "./SceneCanvas";
import { answer, NOON } from "./weather/fixture";
import { HOUR, MINUTE } from "./weather/time";

let root: Root;
let host: HTMLElement;
let body: (now: number) => unknown;

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)!;
const text = (selector: string) => $(selector)?.textContent;
const spoken = (selector: string) => $(selector)?.getAttribute("aria-label");
const badges = () => [...host.querySelectorAll(".badge")].map((badge) => badge.textContent);
const slider = () => $<HTMLInputElement>("input[type=range]");

const pass = (time: number) => act(async () => void (await vi.advanceTimersByTimeAsync(time)));
const open = async () => {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root.render(<App />));
  await pass(0);
};
const close = async () => {
  await act(async () => root.unmount());
  host.remove();
};
const slide = (position: number) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider(), String(position));
    slider().dispatchEvent(new Event("input", { bubbles: true }));
  });
const offline = () => {
  body = () => {
    throw new TypeError("offline");
  };
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // Drawing is covered by render.test.ts; here only the interface matters.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  body = (now) => answer(now);
  vi.stubGlobal("fetch", async () => Response.json(body(Date.now())));
  localStorage.clear();
});

afterEach(async () => {
  await close();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("opens on the current estimate, with its times and the credit", async () => {
    await open();
    expect(spoken(".city")).toBe("Fortaleza");
    expect(spoken(".temperature")).toBe("30°");
    expect(spoken(".condition")).toBe("Predominantemente limpo");
    expect(badges()).toEqual(["Condição atual estimada por modelo"]);
    expect(text(".marker")).toBe("Agora");
    expect(text(".validity")).toBe("Estimativa válida em 23/12 às 12:00");
    expect(text(".fetched")).toBe("Última busca: 23/12 às 12:00");
    expect(text(".credit")).toBe("Open-Meteo · CC BY 4.0 · Dados adaptados para a representação visual");
    expect([...host.querySelectorAll<HTMLAnchorElement>(".credit a")].map((link) => link.href)).toEqual([
      "https://open-meteo.com/",
      "https://creativecommons.org/licenses/by/4.0/deed.pt-br",
    ]);
    expect([...host.querySelectorAll(".panel button")].map((button) => button.textContent)).toEqual(["Agora"]);
    expect(host.textContent).not.toMatch(/simulad/i);
  });

  it("shows the next 24 hours and names tomorrow", async () => {
    body = (now) => answer(now, {}, (offset) => (offset === 15 ? { code: 61, temperature: 24.6 } : {}));
    await open();
    expect(host.querySelectorAll(".bar")).toHaveLength(25);
    expect(slider().max).toBe("24");
    expect(text(".days")).toBe("Hoje 23/12Amanhã 24/12");
    await slide(15);
    expect(text(".marker")).toBe("03:00");
    expect(badges()).toEqual(["Previsão"]);
    expect(text(".validity")).toBe("Previsão: amanhã, 24/12, às 03:00");
    expect(text(".note")).toBe("Precipitação entre 02:00 e 03:00");
    expect(slider().getAttribute("aria-valuetext")).toBe(
      "Previsão: amanhã, 24/12, às 03:00. 25°C. Chuva. Precipitação entre 02:00 e 03:00",
    );
    await slide(0);
    expect(text(".marker")).toBe("Agora");
  });

  it("returns from a forecast to the current estimate with the Agora button", async () => {
    await open();
    const now = $<HTMLButtonElement>(".panel button");
    expect(now.getAttribute("aria-pressed")).toBe("true");
    await slide(15);
    expect(now.getAttribute("aria-pressed")).toBe("false");
    expect(badges()).toEqual(["Previsão"]);
    await act(async () => now.click());
    expect(now.getAttribute("aria-pressed")).toBe("true");
    expect(slider().value).toBe("0");
    expect(text(".marker")).toBe("Agora");
    expect(badges()).toEqual(["Condição atual estimada por modelo"]);
    expect(text(".validity")).toBe("Estimativa válida em 23/12 às 12:00");
    // It follows the present again, instead of holding the instant of the click.
    await pass(HOUR);
    expect(slider().value).toBe("0");
  });

  it("speaks every badge that the validity text does not already say", async () => {
    const spokenText = () => slider().getAttribute("aria-valuetext");
    await open();
    expect(spokenText()).toBe(
      "Agora. Estimativa válida em 23/12 às 12:00. 30°C. Predominantemente limpo. Condição atual estimada por modelo",
    );
    offline();
    await close();
    await pass(3 * HOUR);
    await open();
    expect(badges()).toEqual(["Dados em cache"]);
    expect(spokenText()).toBe(
      "Agora. Última estimativa: 23/12 às 12:00. Condição atual indisponível. Dados em cache",
    );
    await slide(1);
    expect(spokenText()).toMatch(/^Previsão: hoje, 23\/12, às 16:00\. .*Dados desatualizados\. Dados em cache$/);
  });

  it("follows the selected instant as time passes and then returns to now", async () => {
    await open();
    await slide(2);
    expect(text(".marker")).toBe("14:00");
    await pass(HOUR);
    expect(text(".marker")).toBe("14:00");
    expect(slider().value).toBe("1");
    await pass(HOUR);
    expect(text(".marker")).toBe("Agora");
    expect(slider().value).toBe("0");
  });

  it("keeps aging without network, across reloads, and recovers", async () => {
    await open();
    offline();
    await close();
    await pass(29 * MINUTE);
    await open();
    expect(badges()).toEqual(["Condição atual estimada por modelo", "Dados em cache"]);
    await pass(MINUTE);
    expect(badges()).toEqual(["Última estimativa do modelo", "Dados desatualizados", "Dados em cache"]);
    await close();
    await open();
    expect(text(".validity")).toBe("Estimativa válida em 23/12 às 12:00");
    expect(text(".fetched")).toBe("Última busca: 23/12 às 12:00");
    expect(badges()).toEqual(["Última estimativa do modelo", "Dados desatualizados", "Dados em cache"]);
    await pass(2.5 * HOUR);
    expect(spoken(".condition")).toBe("Condição atual indisponível");
    expect($(".temperature")).toBeNull();
    expect(text(".fetched")).toBe("Última busca: 23/12 às 12:00");
    await slide(3);
    expect(badges()).toEqual(["Previsão", "Dados desatualizados", "Dados em cache"]);
    body = (now) => answer(now);
    await pass(30 * MINUTE);
    expect(badges()).toEqual(["Previsão"]);
  });

  it("says so when there is no data at all", async () => {
    offline();
    await open();
    expect(badges()).toEqual(["Sem dados"]);
    expect(spoken(".condition")).toBe("Condição atual indisponível");
    expect(text(".fetched")).toBe("Busca falhou; tentará de novo");
    expect(host.querySelectorAll(".bar.missing")).toHaveLength(25);
  });
});

describe("artSize", () => {
  it.each([[390, 844, 3], [1440, 900, 2], [320, 568, 2], [844, 390, 3], [1024, 768, 1]])(
    "covers %ix%i at %ix with whole device pixels",
    (width, height, ratio) => {
      const size = artSize(width, height, ratio);
      expect(size.scale * ratio).toBeCloseTo(Math.round(size.scale * ratio));
      expect(size.width * size.scale).toBeGreaterThanOrEqual(width);
      expect(size.height * size.scale).toBeGreaterThanOrEqual(height);
    },
  );
});
