import {mountStateTransfer} from './state-transfer-app.js';

const host = document.getElementById('state-transfer');
let instance = mountStateTransfer(host, {syncUrl: true});
window.addEventListener('pagehide', () => instance.destroy());
window.addEventListener('pageshow', event => {
  if (event.persisted) instance = mountStateTransfer(host, {syncUrl: true});
});
