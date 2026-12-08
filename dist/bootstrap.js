import {createExperiment} from './app.js';
import {experimentHeader} from './experiment-shell.js';

document.getElementById('lab-header').innerHTML = experimentHeader();

const host = document.getElementById('teleportationExperiment');
let experiment;
function mount() {
  experiment = createExperiment();
  experiment.mount(host);
}
mount();
window.addEventListener('teleportation:pause', () => experiment.pause());
window.addEventListener('teleportation:resume', () => experiment.resume());
window.addEventListener('pagehide', () => experiment.destroy());
window.addEventListener('pageshow', event => {
  if (event.persisted) mount();
});
