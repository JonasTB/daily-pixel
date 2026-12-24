import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative addresses: the same dist/ works at the root of a host or in a folder.
  base: "./",
  plugins: [react()],
  test: { environment: "happy-dom" },
});
