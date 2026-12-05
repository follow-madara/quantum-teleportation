import assert from 'node:assert/strict';
import * as m from '../dist/network.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
near(m.tomographyError(100)/m.tomographyError(1),.1);
assert.deepEqual(m.tomography([.2,.5,.8],100),m.tomography([.2,.5,.8],100));
near(m.memory(200).delay,.001);near(m.memory(m.criticalDistance()).fidelity,2/3);
assert.ok(m.memory(1200).fidelity<2/3);assert.ok(m.memory(1200,.01).fidelity>2/3);
near(m.repetitionError(.5),.5);assert.ok(m.repetitionError(.1)<.1);assert.ok(m.repetitionError(.7)>.7);
near(m.chshWin(0),(2+Math.sqrt(2))/4);near(m.chshWin(m.chshThreshold),.75);near(m.chshWin(1),.5);
near(m.bb84Qber(1),.25);near(m.bb84SecretFraction(0),1);near(m.bb84SecretFraction(.25),0);
near(m.repeaterRate(100).rate,.01);assert.ok(m.repeaterRate(100,[.5]).rate>.01);near(m.repeaterRate(0,[.3,.7]).rate,1);
for(const input of [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1],[Math.SQRT1_2,0,Math.SQRT1_2,0],[.5,.5,.5,-.5]]){
 const expected=[input[0],input[1],input[3],input[2]];
 for(const branch of m.remoteCNOT(input)){near(branch.probability,.25);branch.output.forEach((v,i)=>near(v,expected[i]));}
}
for(const p of [0,.2,1]){let f=0;for(let error=0;error<4;error++){const weight=error===0?1-3*p/4:p/4;for(const b of m.remoteCNOT([Math.SQRT1_2,0,Math.SQRT1_2,0],error)) f+=weight*b.probability*((b.output[0]+b.output[3])*Math.SQRT1_2)**2;}near(f,m.remoteGateFidelity(p));}
console.log('Passed: tomography, memory, repeaters, correction, CHSH, BB84, remote CNOT branches and noisy resource.');
const sample=m.bb84Sample(1,100000).filter(r=>r.kept);
assert.ok(Math.abs(sample.filter(r=>r.error).length/sample.length-.25)<.01);
assert.equal(m.bb84Sample(0,1000).filter(r=>r.error).length,0);
const copies=Array.from({length:1000},()=>.5);
for(const n of [1,100,1000]){const estimated=m.tomography(copies,n),rms=Math.sqrt(estimated.reduce((s,p)=>s+(p-.5)**2,0)/estimated.length);assert.ok(Math.abs(rms/m.tomographyError(n)-1)<.1);}
