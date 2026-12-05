import { createQuantumStateTransfer } from "./quantum-state-transfer.js";
const experiment = createQuantumStateTransfer();
const container = document.getElementById("quantumStateTransfer");
experiment.mount(container);
window.addEventListener("pagehide", () => experiment.destroy());
window.addEventListener("pageshow", (event) => {
  if (event.persisted && !experiment.getState().mounted)
    experiment.mount(container);
});
