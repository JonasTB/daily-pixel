import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Runs the real entry point at the given address. */
async function enter(address: string, dev: boolean) {
  vi.stubEnv("DEV", dev);
  history.replaceState(null, "", address);
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => void (await import("../main")));
  return document.body;
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("simulated scenarios", () => {
  it("open in development, marked as simulated", async () => {
    const page = await enter("/?demo", true);
    expect(page.querySelectorAll(".scenarios button")).toHaveLength(6);
    expect(page.querySelector(".badge")!.textContent).toBe("Dados simulados");
  });

  it.each([["/?demo", false], ["/", false], ["/", true]])("stay out of %s with DEV=%s", async (address, dev) => {
    const page = await enter(address, dev);
    expect(page.querySelector(".credit")).not.toBeNull();
    expect(page.querySelector(".scenarios")).toBeNull();
    expect(page.textContent).not.toMatch(/simulad/i);
  });
});
