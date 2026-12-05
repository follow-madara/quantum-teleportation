import assert from 'node:assert/strict';
import {sigma,fidelityCV,dbToR,gaussianGenerator,applyTeleportNoise} from '../dist/cv.js';
assert.equal(fidelityCV(0),.5);
for(let r=0;r<15;r+=.1) assert.ok(fidelityCV(r+.1)>fidelityCV(r));
assert.ok(fidelityCV(15)> .999999);
assert.equal(dbToR(8.686),1);
assert.equal(dbToR(0),0);
const a=gaussianGenerator(42),b=gaussianGenerator(42);
for(let i=0;i<100;i++) assert.equal(a(),b());
const g=gaussianGenerator(123),n=100000,points=Array.from({length:n},()=>({x:0,y:0})),normals=points.map(()=>({x:g(),y:g()}));
for(const r of [0,.7,1.7]) {
 const out=applyTeleportNoise(points,r,10,normals);
 for(const axis of ['x','y']) {const mean=out.reduce((s,p)=>s+p[axis]*10,0)/n;const variance=out.reduce((s,p)=>s+(p[axis]*10-mean)**2,0)/n;assert.ok(Math.abs(variance/sigma(r)**2-1)<.03);}
}
assert.deepEqual(applyTeleportNoise(points.slice(0,2),1,10,normals),applyTeleportNoise(points.slice(0,2),1,10,normals));
console.log('Passed: CV fidelity, dB, seeded noise, quadrature variances.');
