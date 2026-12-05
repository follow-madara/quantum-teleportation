import {mountRepeaters} from './repeaters-app.js';

const host = document.getElementById('repeaters');
let instance = mountRepeaters(host, {syncUrl: true});
window.addEventListener('pagehide', () => instance.destroy());
window.addEventListener('pageshow', event => {
  if (event.persisted) instance = mountRepeaters(host, {syncUrl: true});
});
