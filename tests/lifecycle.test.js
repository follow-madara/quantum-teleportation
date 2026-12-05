// Optional DOM integration checks: DOM_TEST_MODULE=/absolute/path/to/jsdom/lib/api.js node tests/lifecycle.test.js
// No browser or runtime dependencies are added to the project.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { JSDOM } = await import(process.env.DOM_TEST_MODULE || "jsdom");
const { window } = new JSDOM(
  '<div id="outside"><input id="theta" value="17"></div><div id="one"></div><div id="two"></div>',
);
for (const name of ["document", "Event", "AbortController", "Blob"])
  globalThis[name] = window[name];
globalThis.devicePixelRatio = 1;
const frames = new Map();
let sequence = 0;
globalThis.requestAnimationFrame = (fn) => {
  frames.set(++sequence, fn);
  return sequence;
};
globalThis.cancelAnimationFrame = (id) => frames.delete(id);
function frame(ts) {
  const pending = [...frames.values()];
  frames.clear();
  for (const fn of pending) fn(ts);
}
const observers = new Set();
globalThis.ResizeObserver = class {
  constructor(fn) {
    this.fn = fn;
    observers.add(this);
  }
  observe() {}
  disconnect() {
    observers.delete(this);
  }
};
globalThis.matchMedia = () => ({ matches: false });
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
const context = new Proxy(
  { createLinearGradient: () => ({ addColorStop() {} }) },
  {
    get: (target, key) => target[key] || (() => {}),
    set: (t, k, v) => ((t[k] = v), true),
  },
);
window.HTMLCanvasElement.prototype.getContext = () => context;
const { createExperiment } = await import("../dist/app.js");
const host = document.querySelector("#one"),
  other = document.querySelector("#two");
const local = (id, root = host) =>
  root.querySelector(`[data-local-id="${id}"]`);
const click = (id, root = host) => local(id, root).click();
const scenes = [];
function sceneFactory() {
  const scene = {
    updates: 0,
    pauses: 0,
    resumes: 0,
    disposed: 0,
    update() {
      this.updates++;
    },
    pause() {
      this.pauses++;
    },
    resume() {
      this.resumes++;
    },
    reset() {},
    dispose() {
      this.disposed++;
    },
  };
  scenes.push(scene);
  return scene;
}
const a = createExperiment({ sceneFactory }),
  b = createExperiment({ sceneFactory });
await a.mount(host);
await b.mount(other);
assert.equal(frames.size, 2);
assert.equal(observers.size, 2);
assert.equal(document.querySelector("#outside #theta").value, "17");
assert.notEqual(local("theta").id, local("theta", other).id);
assert.equal(host.querySelector("label").htmlFor, local("theta").id);
click("filmPlay");
frame(0);
frame(100);
assert.ok(a.getState().film.time > 0);
assert.equal(b.getState().film.time, 0);
local("filmSeek").value = 43;
local("filmSeek").dispatchEvent(new Event("input"));
assert.equal(a.getState().step, 5);
assert.equal(a.getState().film.time, 43);
assert.equal(local("filmResult").hidden, false);
local("filmNoiseToggle").checked = true;
local("filmNoiseToggle").dispatchEvent(new Event("change"));
assert.equal(a.getState().settings.noise, "phase");
local("filmNoise").value = 60;
local("filmNoise").dispatchEvent(new Event("input"));
assert.equal(a.getState().settings.strength, 0.6);
click("filmPlay");
a.pause();
a.pause();
assert.equal(frames.size, 1);
const time = a.getState().film.time;
frame(200);
assert.equal(a.getState().film.time, time);
a.resume();
a.resume();
assert.equal(frames.size, 2);
frame(300);
frame(400);
assert.ok(a.getState().film.time > time);
a.reset();
assert.equal(a.getState().film.time, 0);
assert.equal(a.getState().settings.noise, "none");
host.querySelector('[data-mode="lab"]').click();
click("next");
assert.equal(a.getState().step, 1);
local("theta").value = 90;
local("theta").dispatchEvent(new Event("input"));
assert.equal(a.getState().settings.theta, Math.PI / 2);
host.querySelector('[data-mode="research"]').click();
assert.equal(local("research").hidden, false);
const oldNext = local("next");
a.destroy();
a.destroy();
assert.equal(host.children.length, 0);
assert.equal(frames.size, 1);
assert.equal(observers.size, 1);
assert.equal(scenes[0].disposed, 1);
const state = a.getState();
oldNext.click();
assert.deepEqual(a.getState(), state);
await assert.rejects(a.mount(host));
b.destroy();
assert.equal(frames.size, 0);
assert.equal(observers.size, 0);
// A late asynchronous scene must be disposed instead of reattaching to a destroyed experiment.
let finish;
const late = sceneFactory();
const c = createExperiment({
  sceneFactory: () => new Promise((resolve) => (finish = resolve)),
});
const mounting = c.mount(host);
c.destroy();
finish(late);
await mounting;
assert.equal(late.disposed, 1);
assert.equal(frames.size, 0);
assert.equal(observers.size, 0);
// The mounted page remains functional if WebGL creation fails.
const originalError = console.error;
console.error = () => {};
const fallback = createExperiment({
  sceneFactory: () => {
    throw new Error("No WebGL");
  },
});
await fallback.mount(host);
console.error = originalError;
assert.equal(local("sceneFallback").hidden, false);
click("filmPlay");
frame(0);
frame(100);
assert.ok(fallback.getState().film.time > 0);
fallback.destroy();
// Pausing during scene loading also pauses the eventual adapter.
let completePaused;
const pausedScene = sceneFactory();
const loading = createExperiment({
  sceneFactory: () => new Promise((resolve) => (completePaused = resolve)),
});
const loadingMount = loading.mount(host);
loading.pause();
completePaused(pausedScene);
await loadingMount;
assert.equal(pausedScene.pauses, 1);
assert.equal(frames.size, 0);
loading.resume();
assert.equal(frames.size, 1);
let hidden = true;
Object.defineProperty(document, "hidden", {
  configurable: true,
  get: () => hidden,
});
document.dispatchEvent(new Event("visibilitychange"));
assert.equal(frames.size, 0);
hidden = false;
document.dispatchEvent(new Event("visibilitychange"));
assert.equal(frames.size, 1);
loading.pause();
hidden = true;
document.dispatchEvent(new Event("visibilitychange"));
hidden = false;
document.dispatchEvent(new Event("visibilitychange"));
assert.equal(frames.size, 0);
loading.destroy();
assert.equal(observers.size, 0);
// Exercise the real Three.js graph and cleanup with only the GPU renderer replaced.
const three = await import("../dist/vendor/three.module.js");
let graph, renderer;
globalThis.__testThree = {
  ...three,
  WebGLRenderer: class {
    constructor() {
      renderer = this;
      this.domElement = document.createElement("canvas");
      this.rendered = 0;
    }
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
    render(s) {
      graph = s;
      this.rendered++;
    }
    dispose() {
      this.disposed = true;
    }
    forceContextLoss() {
      this.lost = true;
    }
  },
};
const source = (
  await readFile(new URL("../dist/scene.js", import.meta.url), "utf8")
).replace(
  /^import \* as T from [^\n]+;\r?\n/,
  "const T=globalThis.__testThree;",
);
const { createScene } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);
host.innerHTML =
  '<div class="scene-panel"><div id="scene"><div class="alice"></div><div class="bob"></div></div><div class="qubit-labels"><div></div><div></div><div></div></div></div>';
const scene = createScene(host.querySelector("#scene"));
frame(0);
const resources = new Set();
graph.traverse((n) => {
  if (n.geometry) resources.add(n.geometry);
  if (n.material)
    for (const m of Array.isArray(n.material) ? n.material : [n.material])
      resources.add(m);
});
const disposals = new Map();
for (const r of resources)
  r.addEventListener("dispose", () =>
    disposals.set(r, (disposals.get(r) || 0) + 1),
  );
scene.pause();
assert.equal(frames.size, 0);
const rendered = renderer.rendered;
frame(100);
assert.equal(renderer.rendered, rendered);
scene.resume();
scene.resume();
assert.equal(frames.size, 1);
frame(200);
scene.dispose();
scene.dispose();
assert.equal(frames.size, 0);
assert.equal(observers.size, 0);
assert.equal(renderer.disposed, true);
assert.equal(renderer.lost, true);
assert.equal(renderer.domElement.isConnected, false);
for (const r of resources) assert.equal(disposals.get(r), 1);
console.log(
  `Passed: isolated mounts, controls, pause/resume/reset/destroy, late scene, WebGL fallback; ${resources.size} Three.js resources disposed exactly once.`,
);
window.close();
