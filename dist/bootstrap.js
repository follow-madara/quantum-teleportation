import { createExperiment } from "./app.js";
const experiment = createExperiment();
const events = new AbortController();
experiment.mount(document.getElementById("teleportationExperiment"));
// Compatibility with the independent CV demo on the current standalone page.
window.addEventListener("teleportation:pause", () => experiment.pause(), {
  signal: events.signal,
});
window.addEventListener("teleportation:resume", () => experiment.resume(), {
  signal: events.signal,
});
window.addEventListener(
  "pagehide",
  () => {
    experiment.destroy();
    events.abort();
  },
  { once: true, signal: events.signal },
);
