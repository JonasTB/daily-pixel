import { afterEach, describe, expect, it, vi } from "vitest";
import { registerWorker } from "./register";

const register = vi.fn(() => Promise.resolve());
const browser = (value: unknown) =>
  Object.defineProperty(navigator, "serviceWorker", { value, configurable: true });

afterEach(() => {
  Reflect.deleteProperty(navigator, "serviceWorker");
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  register.mockClear();
});

describe("registerWorker", () => {
  it("registers in production, for the folder of the page and without the browser cache", () => {
    vi.stubEnv("PROD", true);
    browser({ register });
    registerWorker();
    expect(register).toHaveBeenCalledExactlyOnceWith("./sw.js", { scope: "./", updateViaCache: "none" });
  });

  it("stays out of development", () => {
    vi.stubEnv("PROD", false);
    browser({ register });
    registerWorker();
    expect(register).not.toHaveBeenCalled();
  });

  it("lets the app work where it is missing or refused", async () => {
    vi.stubEnv("PROD", true);
    registerWorker();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    browser({ register: () => Promise.reject(new Error("blocked")) });
    registerWorker();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
  });
});
