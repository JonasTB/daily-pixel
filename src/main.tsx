import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { registerWorker } from "./pwa/register";
import "./styles.css";

// The simulated scenarios open at /?demo, in development only: the build drops this branch and its files.
const View =
  import.meta.env.DEV && new URLSearchParams(location.search).has("demo")
    ? (await import("./demo/DemoApp")).DemoApp
    : App;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <View />
  </StrictMode>,
);

registerWorker();
