import assert from "node:assert/strict";
import { createController } from "../dist/controller.js";
import { simulate, bloch, reduced } from "../dist/physics.js";
const c = createController({ random: () => 0.6 });
let updates = 0;
const unsubscribe = c.subscribe(() => updates++);
c.setMode("lab");
c.configure({ theta: 1.2, phi: 0.7, noise: "phase", strength: 0.4 });
c.setStep(3);
assert.equal(c.getState().outcome, 2);
assert.equal(
  c.getState().result.fidelity,
  simulate(c.getState().settings).fidelity,
);
c.selectOutcome(1);
c.setStep(5);
assert.deepEqual(
  c.getFrame()[0][2],
  bloch(reduced(simulate(c.getState().settings).branches[1].corrected, 2)),
);
const snapshot = c.getState();
snapshot.settings.theta = 999;
snapshot.result.branches[0].p = 99;
assert.equal(c.getState().settings.theta, 1.2);
assert.ok(Math.abs(c.getState().result.branches[0].p - 0.25) < 1e-12);
c.setSweep("quality");
const sweep = c.getSweep();
assert.equal(sweep.length, 51);
assert.ok(Math.abs(sweep[0][1] - 0.5) < 1e-12);
assert.equal(c.getState().sweep, "quality");
c.toggleAuto();
c.advance(2.4);
assert.equal(c.getState().step, 1);
c.pause();
c.advance(10);
assert.equal(c.getState().step, 1);
c.resume();
c.advance(2.4);
assert.equal(c.getState().step, 2);
c.setMode("learn");
c.filmSeek(36);
assert.equal(c.getState().step, 4);
assert.equal(c.getFrame()[2].packetProgress, 0);
c.filmPlay();
c.advance(0.1);
assert.ok(c.getState().film.time > 36);
c.pause();
const time = c.getState().film.time;
c.advance(1);
assert.equal(c.getState().film.time, time);
c.reset();
assert.equal(c.getState().film.time, 0);
assert.equal(c.getState().paused, true);
assert.ok(Math.abs(c.getState().result.fidelity - 1) < 1e-12);
c.resume();
c.filmSeek(52);
c.filmPlay();
assert.equal(c.getState().film.time, 0);
unsubscribe();
const count = updates;
c.configure({ quality: 0.4 });
assert.equal(updates, count);
c.destroy();
const final = c.getState();
c.reset();
c.resume();
c.advance(1);
c.configure({ quality: 1 });
assert.deepEqual(c.getState(), final);
console.log(
  "Passed: controller physics, branch selection, immutable snapshots, playback, pause/resume/reset/destroy.",
);
