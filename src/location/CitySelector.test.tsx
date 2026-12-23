import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LIMIT_KEY } from "../weather/cache";
import { answer, NOON } from "../weather/fixture";
import { HOUR, MINUTE } from "../weather/time";
import { CITY_KEY } from "./city";

const DEBOUNCE = 350;
const TOKYO = {
  id: 1850147, name: "Tóquio", admin1: "Tóquio", country: "Japão",
  latitude: 35.6895, longitude: 139.69171, timezone: "Asia/Tokyo", population: 1,
};
const CAIRO = { id: 360630, name: "القاهرة", latitude: 30.06263, longitude: 31.24967, timezone: "Africa/Cairo" };

let root: Root;
let host: HTMLElement;
let search: (name: string, init: RequestInit) => Response | Promise<Response>;
let forecast: (url: URL, init: RequestInit) => Response | Promise<Response>;
let searches: URL[];
let forecasts: URL[];

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)!;
const texts = (selector: string) => [...host.querySelectorAll(selector)].map((element) => element.textContent);
const input = () => $<HTMLInputElement>(".search input");
const status = () => $("[role=status]").textContent;
const trigger = () => $<HTMLButtonElement>(".city-trigger");
const badges = () => texts(".badge");

const pass = (time: number) => act(async () => void (await vi.advanceTimersByTimeAsync(time)));
const click = async (element: Element) => {
  await act(async () => (element as HTMLElement).click());
  await pass(0);
};
const load = async () => {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root.render(<App />));
  await pass(0);
};
const unload = async () => {
  await act(async () => root.unmount());
  host.remove();
};
const reload = async () => {
  await unload();
  await load();
};
const type = (value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
const find = async (term: string) => {
  await type(term);
  await pass(DEBOUNCE);
};
const option = (name: string) =>
  [...host.querySelectorAll(".choices-body button")].find((button) => button.querySelector(".option-name")?.textContent === name)!;
const choose = async (name: string) => {
  if (!$("dialog")) await click(trigger());
  await click(option(name));
};
/** The API answers in whole seconds. */
const wholeSecond = () => Math.floor(Date.now() / 1000) * 1000;
const found = (...results: unknown[]) => () => Response.json({ results });
const offline = () => {
  throw new TypeError("offline");
};
const never = (_: unknown, { signal }: RequestInit) =>
  new Promise<Response>((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)));

beforeEach(async () => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  searches = [];
  forecasts = [];
  search = found(TOKYO);
  forecast = (url) => Response.json({ ...answer(wholeSecond()), timezone: url.searchParams.get("timezone") });
  vi.stubGlobal("fetch", async (address: string, init: RequestInit) => {
    const url = new URL(address);
    if (url.hostname === "geocoding-api.open-meteo.com") {
      searches.push(url);
      return search(url.searchParams.get("name")!, init);
    }
    forecasts.push(url);
    return forecast(url, init);
  });
  localStorage.clear();
  await load();
});

afterEach(async () => {
  await unload();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("selector", () => {
  it("opens on the field and gives the focus back however it closes", async () => {
    expect(trigger().getAttribute("aria-label")).toBe("Fortaleza, trocar de cidade");
    const outside = async (from: Element) => {
      from.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await click($("dialog"));
    };
    const ways = [
      () => click($("button[aria-label=Fechar]")),
      () => act(async () => $<HTMLDialogElement>("dialog").close()), // What the browser does on Escape.
      () => click(option("Fortaleza")),
      () => outside($("dialog")),
    ];
    for (const leave of ways) {
      expect(trigger().getAttribute("aria-expanded")).toBe("false");
      await click(trigger());
      expect(trigger().getAttribute("aria-expanded")).toBe("true");
      expect($<HTMLDialogElement>("dialog").open).toBe(true);
      expect(document.activeElement).toBe(input());
      await leave();
      expect($("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger());
    }
    await click(trigger());
    await outside(input()); // Selecting text and releasing outside.
    expect($("dialog")).not.toBeNull();
    expect(forecasts).toHaveLength(1);
  });

  it.each([
    ["the close button", () => click($("button[aria-label=Fechar]"))],
    ["Escape", () => act(async () => $<HTMLDialogElement>("dialog").close())],
  ])("stays open when reopened right after %s, before the browser reports the closing", async (_, leave) => {
    // Browsers only send the event in a later frame.
    vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (this: HTMLDialogElement) {
      if (!this.open) return;
      this.removeAttribute("open");
      setTimeout(() => this.dispatchEvent(new Event("close")), 200);
    });
    await click(trigger());
    await leave();
    await click(trigger());
    await pass(200);
    expect($<HTMLDialogElement>("dialog").open).toBe(true);
    await leave();
    await pass(200);
    expect($("dialog")).toBeNull();
  });

  it("offers the catalog, the current city and the credit, without any search", async () => {
    await click(trigger());
    expect(texts(".catalog button")).toEqual(["Fortaleza", "São Paulo", "Manaus", "Rio Branco"]);
    expect(texts("[aria-current=true]")).toEqual(["Fortaleza"]);
    expect($(".choices .credit").textContent).toBe("Dados geográficos: GeoNames via Open-Meteo · CC BY 4.0");
    expect([...host.querySelectorAll<HTMLAnchorElement>(".choices .credit a")].map((link) => link.href)).toEqual([
      "https://www.geonames.org/",
      "https://open-meteo.com/en/docs/geocoding-api",
      "https://creativecommons.org/licenses/by/4.0/deed.pt-br",
    ]);
    await pass(HOUR);
    expect(searches).toEqual([]);
  });
});

describe("changing the city", () => {
  const slide = (position: number) =>
    act(async () => {
      const slider = $<HTMLInputElement>("input[type=range]");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, String(position));
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });

  it("shows the weather in the time of the city and returns to Agora", async () => {
    await slide(3);
    await choose("Rio Branco");
    expect($(".city").getAttribute("aria-label")).toBe("Rio Branco");
    expect($(".marker").textContent).toBe("Agora");
    expect($(".validity").textContent).toBe("Estimativa válida em 23/12 às 10:00");
    expect($(".fetched").textContent).toBe("Última busca: 23/12 às 10:00");
    expect(texts(".tick")).toEqual(["18:00", "00:00", "06:00"]);
    expect(forecasts.at(-1)!.searchParams.get("timezone")).toBe("America/Rio_Branco");
  });

  it("never shows one city under the name of another", async () => {
    forecast = never;
    await choose("Manaus");
    expect(badges()).toEqual(["Buscando dados"]);
    expect($(".temperature")).toBeNull();
    expect($(".validity").textContent).toBe("Nenhuma estimativa recebida");
  });

  it("ignores the answers of the cities left behind", async () => {
    const waiting: (() => void)[] = [];
    forecast = (url) =>
      new Promise((resolve) => {
        const timezone = url.searchParams.get("timezone");
        const temperature = timezone === "America/Manaus" ? 35 : 15;
        waiting.push(() => resolve(Response.json({ ...answer(NOON, { temperature }), timezone })));
      });
    for (const name of ["Manaus", "São Paulo", "Manaus", "São Paulo"]) await choose(name);
    for (const arrive of waiting.reverse()) {
      await act(async () => arrive());
      await pass(0);
      expect($(".temperature").getAttribute("aria-label")).toBe("15°");
    }
    expect(localStorage.getItem("daily-pixel:weather:3663517:v1")).toBeNull();
  });

  it("does not restart the landscape", async () => {
    const canvas = $("canvas");
    await choose("Manaus");
    expect($("canvas")).toBe(canvas);
  });

  it("restores a city from the search offline, without searching again", async () => {
    await click(trigger());
    await find("Tóquio");
    await choose("Tóquio");
    expect(JSON.parse(localStorage.getItem(CITY_KEY)!).city).toEqual({
      id: 1850147, name: "Tóquio", region: "Tóquio", country: "Japão",
      latitude: 35.6895, longitude: 139.69171, timeZone: "Asia/Tokyo",
    });
    forecast = offline;
    search = offline;
    await reload();
    expect($(".city").getAttribute("aria-label")).toBe("Tóquio");
    expect(badges()).toEqual(["Condição atual estimada por modelo", "Dados em cache"]);
    expect($(".validity").textContent).toBe("Estimativa válida em 24/12 às 00:00");
    expect(searches).toHaveLength(1);
  });

  it("keeps the selection in memory when storage fails", async () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    await choose("Manaus");
    expect($(".city").getAttribute("aria-label")).toBe("Manaus");
    expect(badges()).toEqual(["Condição atual estimada por modelo"]);
  });

  it("writes in the system font the names that the pixel one cannot draw", async () => {
    search = found(CAIRO);
    await click(trigger());
    await find("Cairo");
    await choose(CAIRO.name);
    expect($(".city")).toBeNull();
    expect($(".city-name").textContent).toBe(CAIRO.name);
    expect($(".city-name").getAttribute("dir")).toBe("auto");
    expect(trigger().getAttribute("aria-label")).toBe(`${CAIRO.name}, trocar de cidade`);
  });

  it.each([
    [Date.UTC(2027, 2, 14, 4, 30), "Amanhã 14/03", 3],
    [Date.UTC(2026, 10, 1, 4), "Hoje 01/11", 1],
  ])("names the days around a clock change at %i", async (now, days, groups) => {
    vi.setSystemTime(now);
    await pass(1000);
    search = found({ ...CAIRO, name: "Nova York", timezone: "America/New_York" });
    await click(trigger());
    await find("Nova York");
    await choose("Nova York");
    expect($(".days").textContent).toBe(days);
    expect($(".days").children).toHaveLength(groups);
  });
});

describe("search", () => {
  beforeEach(() => click(trigger()));

  it("waits for 3 useful characters and for a pause in the typing", async () => {
    for (const short of ["To", "  To  ", "東京"]) {
      await find(short);
      expect(status()).toBe("Digite ao menos 3 letras para buscar outras cidades");
    }
    await type("Tóq");
    expect(status()).toBe("Buscando cidades…");
    await pass(DEBOUNCE - 1);
    await type(" Tóquio ");
    await pass(DEBOUNCE - 1);
    expect(searches).toHaveLength(0);
    await pass(1);
    expect(searches.map(String)).toEqual([
      "https://geocoding-api.open-meteo.com/v1/search?name=T%C3%B3quio&language=pt&count=5",
    ]);
    expect(status()).toBe("1 cidade encontrada");
    expect(texts(".results .option-place")).toEqual(["Tóquio · Japão"]);
  });

  it("does not repeat the active search nor one already answered", async () => {
    await find("Tóquio");
    await find("Tóquio ");
    await find("Tóqui");
    await find("Tóquio");
    expect(searches.map((url) => url.searchParams.get("name"))).toEqual(["Tóquio", "Tóqui"]);
    expect(status()).toBe("1 cidade encontrada");
  });

  it("cancels the search left behind and ignores its answer", async () => {
    const signals: AbortSignal[] = [];
    const arrivals: ((response: Response) => void)[] = [];
    search = (_, { signal }) => {
      signals.push(signal!);
      return new Promise((resolve) => arrivals.push(resolve));
    };
    await find("Cairo");
    await find("Tóquio");
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
    await act(async () => arrivals[1]!(found(TOKYO)()));
    await act(async () => arrivals[0]!(found(CAIRO)()));
    await pass(0);
    expect(texts(".results .option-name")).toEqual(["Tóquio"]);
  });

  it("starts clean on the next opening and forgets a pending answer", async () => {
    let signal!: AbortSignal;
    search = (name, init) => {
      signal = init.signal!;
      return never(name, init);
    };
    await find("Tóquio");
    await click($("button[aria-label=Fechar]"));
    expect(signal.aborted).toBe(true);
    await click(trigger());
    expect(input().value).toBe("");
    expect($(".results")).toBeNull();
  });

  it("shows only usable cities, once each, with the labels they have", async () => {
    search = found(
      TOKYO,
      TOKYO,
      { ...CAIRO, admin1: 7, country: "Egito" },
      { ...CAIRO, id: 1 },
      { ...CAIRO, id: 2, timezone: "Asia/Atlantis" },
      { ...CAIRO, id: 3, latitude: 91 },
      { ...CAIRO, id: "4" },
      null,
      "text",
      { ...CAIRO, id: 3399415, name: "Fortress" },
    );
    await find("qualquer");
    expect(texts(".results button")).toEqual(["TóquioTóquio · Japão", "القاهرةEgito", "القاهرة", "FortalezaCeará · Brasil"]);
    expect(status()).toBe("4 cidades encontradas");
  });

  it("tells apart the cities that share name, state and country", async () => {
    const twin = { ...TOKYO, name: "São José", admin1: "Santa Catarina", country: "Brasil" };
    search = found(
      { ...twin, id: 1, admin2: "São José" },
      { ...twin, id: 2, admin2: "Braço do Norte" },
      { ...twin, id: 3, admin2: 7 },
      { ...twin, id: 4, admin1: "Paraná", admin2: "Curitiba" },
    );
    await click(trigger());
    await find("São José");
    expect(texts(".results .option-place")).toEqual([
      "São José · Santa Catarina · Brasil",
      "Braço do Norte · Santa Catarina · Brasil",
      "Santa Catarina · Brasil",
      "Paraná · Brasil",
    ]);
  });

  it("says when there is nothing", async () => {
    search = () => Response.json({ generationtime_ms: 0.5 });
    await find("zzzqqq");
    expect(status()).toBe("Nenhuma cidade encontrada");
    expect(texts(".catalog button")).toHaveLength(4);
  });

  it.each<[string, typeof search]>([
    ["no network", offline],
    ["a server error", () => new Response("", { status: 503 })],
    ["a refused request", () => Response.json({ error: true, reason: "x" }, { status: 400 })],
    ["an error with status 200", () => Response.json({ error: true, reason: "x" })],
    ["an answer that is not JSON", () => new Response("<html>")],
    ["a list", () => Response.json([])],
    ["results that are not a list", () => Response.json({ results: {} })],
  ])("fails with %s, does not repeat by itself and recovers on request", async (_, failure) => {
    search = failure;
    await find("Tóquio");
    expect(status()).toBe("Busca indisponível agora. Use as cidades iniciais.");
    expect(texts(".catalog button")).toHaveLength(4);
    await act(async () => void window.dispatchEvent(new Event("online")));
    await find("Tó");
    await find("Tóquio");
    await pass(HOUR);
    expect(searches).toHaveLength(1);
    search = found(TOKYO);
    await click($(".retry"));
    expect(document.activeElement).toBe(input());
    await pass(DEBOUNCE);
    expect(status()).toBe("1 cidade encontrada");
  });

  it("gives up after 10 seconds", async () => {
    search = never;
    await find("Tóquio");
    await pass(9_999);
    expect(status()).toBe("Buscando cidades…");
    await pass(1);
    expect(status()).toBe("Busca indisponível agora. Use as cidades iniciais.");
  });
});

describe("shared limit", () => {
  const limited = (retryAfter?: string) => () =>
    new Response("{}", { status: 429, headers: retryAfter ? { "Retry-After": retryAfter } : undefined });

  it.each([
    [undefined, 30],
    ["60", 30],
    ["soon", 30],
    ["7200", 120],
  ])("a 429 in the search with Retry-After %s pauses everything for %i minutes", async (header, minutes) => {
    search = limited(header);
    await click(trigger());
    await find("Tóquio");
    expect(status()).toBe(`Limite de consultas atingido. Tente em cerca de ${minutes} min.`);
    expect(JSON.parse(localStorage.getItem(LIMIT_KEY)!).until).toBe(NOON + DEBOUNCE + minutes * MINUTE);
    // Other terms, another try, another city and a reload: nothing goes out.
    await find("Cairo");
    await click($(".retry"));
    await pass(DEBOUNCE);
    expect(status()).toMatch(/^Limite de consultas atingido/);
    await choose("Manaus");
    expect($(".city").getAttribute("aria-label")).toBe("Manaus");
    await reload();
    expect($(".city").getAttribute("aria-label")).toBe("Manaus");
    await pass((minutes - 1) * MINUTE);
    expect([searches.length, forecasts.length]).toEqual([1, 1]);
    await pass(MINUTE);
    expect(forecasts).toHaveLength(2);
  });

  it("a 429 in the forecast pauses the search", async () => {
    forecast = limited("7200");
    await choose("Manaus");
    await click(trigger());
    await find("Tóquio");
    expect(status()).toBe("Limite de consultas atingido. Tente em cerca de 120 min.");
    expect(searches).toEqual([]);
    vi.setSystemTime(NOON + 2 * HOUR);
    await click($(".retry"));
    await pass(DEBOUNCE);
    expect(status()).toBe("1 cidade encontrada");
  });

  it("never shortens a deadline already known", async () => {
    let answerLate!: (response: Response) => void;
    search = () => new Promise((resolve) => (answerLate = resolve));
    await click(trigger());
    await find("Tóquio");
    localStorage.setItem(LIMIT_KEY, JSON.stringify({ since: NOON, until: NOON + 5 * HOUR }));
    await act(async () => answerLate(limited()()));
    await pass(0);
    expect(JSON.parse(localStorage.getItem(LIMIT_KEY)!).until).toBe(NOON + 5 * HOUR);
    expect(status()).toBe("Limite de consultas atingido. Tente em cerca de 300 min.");
  });
});
