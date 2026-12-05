// DOM_TEST_MODULE=/absolute/path/to/jsdom/lib/api.js node tests/journey-dom.test.js
import assert from "node:assert/strict";
const { JSDOM } = await import(process.env.DOM_TEST_MODULE || "jsdom");
const { window } = new JSDOM(
  '<div id="outside">Keep</div><div id="one"></div><div id="two"></div>',
  { pretendToBeVisual: true },
);
const frames = new Map();
let sequence = 0;
window.requestAnimationFrame = (fn) => {
  frames.set(++sequence, fn);
  return sequence;
};
window.cancelAnimationFrame = (id) => frames.delete(id);
function frame(ts) {
  const pending = [...frames.values()];
  frames.clear();
  for (const fn of pending) fn(ts);
}
// Managed child views must never schedule their own global animation loop.
globalThis.requestAnimationFrame = () => {
  throw new Error("Unmanaged RAF");
};
globalThis.cancelAnimationFrame = () => {
  throw new Error("Unmanaged cancel");
};
const { createQuantumStateTransfer } =
  await import("../dist/quantum-state-transfer.js");
const one = window.document.querySelector("#one"),
  two = window.document.querySelector("#two");
const shell = (role, root = one) => root.querySelector(`[data-qst="${role}"]`);
const lab = (role, root = one) =>
  root.querySelector(`[data-lab="classical"] [data-role="${role}"]`);
const a = createQuantumStateTransfer(),
  b = createQuantumStateTransfer();
a.mount(one);
b.mount(two);
assert.equal(frames.size, 0);
assert.equal(window.document.querySelector("#outside").textContent, "Keep");
assert.throws(() => a.mount(two));
assert.throws(() => createQuantumStateTransfer().mount(one));
a.goTo("classical");
lab("play").click();
assert.equal(frames.size, 1);
frame(0);
frame(200);
a.pause();
assert.equal(frames.size, 0);
const frozen = a.getState();
frame(500);
assert.deepEqual(a.getState(), frozen);
assert.equal(one.querySelector('[data-lab="classical"]').disabled, true);
a.resume();
a.resume();
assert.equal(frames.size, 1);
a.goTo("networks");
assert.equal(frames.size, 0);
a.goTo("classical");
assert.equal(frames.size, 1);
const oldNext = lab("next");
a.destroy();
a.destroy();
assert.equal(frames.size, 0);
assert.equal(one.children.length, 0);
const after = a.getState();
oldNext.click();
assert.deepEqual(a.getState(), after);
b.destroy();
a.mount(two);
assert.equal(a.getState().step, "task");
assert.equal(two.querySelectorAll("[data-qst=navigation] button").length, 10);
a.goTo("classical");
lab("play", two).click();
assert.equal(frames.size, 1);
a.reset();
assert.equal(frames.size, 0);
a.restart();
assert.equal(a.getState().index, 0);
let hidden = true;
Object.defineProperty(window.document, "hidden", {
  configurable: true,
  get: () => hidden,
});
window.document.dispatchEvent(new window.Event("visibilitychange"));
assert.equal(a.getState().paused, true);
hidden = false;
window.document.dispatchEvent(new window.Event("visibilitychange"));
assert.equal(a.getState().paused, false);
a.pause();
hidden = true;
window.document.dispatchEvent(new window.Event("visibilitychange"));
hidden = false;
window.document.dispatchEvent(new window.Event("visibilitychange"));
assert.equal(a.getState().paused, true);
a.destroy();
const broken = createQuantumStateTransfer({
  viewFactory: () => {
    throw new Error("Renderer failure");
  },
});
assert.throws(() => broken.mount(one));
assert.equal(broken.getState().mounted, false);
assert.equal(frames.size, 0);
const replacement = createQuantumStateTransfer({
  viewFactory: ({ container }) => {
    container.textContent = "Replacement view";
    return {
      destroy() {
        container.replaceChildren();
      },
    };
  },
});
replacement.mount(one);
assert.equal(one.textContent, "Replacement view");
replacement.destroy();
window.close();
console.log(
  "Passed: isolated shells, one RAF, pause/navigation, stale listeners, reset/restart, destroy/remount, visibility and replaceable renderer.",
);
