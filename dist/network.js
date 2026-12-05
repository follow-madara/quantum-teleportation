// Independent educational network models. Distances km, times seconds.
export const tomographyError = n => .5 / Math.sqrt(n); // Worst-case Bernoulli standard error.
export function memory(distance,t2=.001,visibility=.9) {
 const delay=distance/200000,coherence=Math.exp(-delay/t2);
 return {delay,coherence,fidelity:.5+visibility*(1+2*coherence)/6};
}
export function criticalDistance(t2=.001,visibility=.9) {
 const eta=(1/visibility-1)/2;
 return eta>0&&eta<1?-200000*t2*Math.log(eta):Infinity;
}
export const repetitionError=p=>3*p*p-2*p*p*p;
export const chshWin=noise=>.5+(1-noise)/(2*Math.sqrt(2));
export const chshThreshold=1-1/Math.sqrt(2);
export const bb84Qber=fraction=>fraction/4;
export function binaryEntropy(p){return p<=0||p>=1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);}
export const bb84SecretFraction=q=>Math.max(0,1-2*binaryEntropy(q));
export function repeaterRate(distance,stations=[]) {
 const positions=[0,...stations.slice().sort((a,b)=>a-b),1];
 const probabilities=positions.slice(1).map((x,i)=>10**(-.2*distance*(x-positions[i])/10));
 // E[max(T_i)] for independent geometric attempts, with perfect storage.
 let expected=0;
 for(let mask=1;mask<1<<probabilities.length;mask++) {let failure=1,bits=0;for(let i=0;i<probabilities.length;i++)if(mask&(1<<i)){failure*=1-probabilities[i];bits++;}expected+=(bits%2?1:-1)/(1-failure);}
 return {rate:1/expected,probabilities};
}
export function seededRandom(seed=42){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
export function tomography(probabilities,n,seed=42){const random=seededRandom(seed);return probabilities.map(p=>{let count=0;for(let j=0;j<n;j++)if(random()<p)count++;return count/n;});}
export function bb84Sample(fraction,n=160){const random=seededRandom(84),rows=[];for(let i=0;i<n;i++){const bit=+(random()<.5),a=+(random()<.5),b=+(random()<.5),intercept=random()<fraction,e=+(random()<.5);const resent=intercept&&e!==a?+(random()<.5):bit;const bob=b===(intercept?e:a)?resent:+(random()<.5);rows.push({bit,a,b,intercept,bob,kept:a===b,error:a===b&&bit!==bob});}return rows;}
// Real-amplitude state-vector implementation of a remote CNOT, all four branches.
export function remoteCNOT(input,bellError=0){
 const state=Array(16).fill(0);
 for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++){
 const d=c^ (bellError&1),sign=(bellError&2)&&c?-1:1;
 state[(a<<3)|(c<<2)|(d<<1)|b]=input[a*2+b]*sign/Math.sqrt(2);
 }
 const x=(s,q)=>{const out=Array(16).fill(0);s.forEach((v,i)=>out[i^(1<<(3-q))]=v);return out;};
 const z=(s,q)=>s.map((v,i)=>i&(1<<(3-q))?-v:v);
 const cx=(s,c,t)=>{const out=Array(16).fill(0);s.forEach((v,i)=>out[i&(1<<(3-c))?i^(1<<(3-t)):i]=v);return out;};
 const h=(s,q)=>s.map((v,i)=>((i&(1<<(3-q))?-v:v)+s[i^(1<<(3-q))])/Math.sqrt(2));
 const branches=[];const initial=cx(state,0,1);
 for(let m=0;m<2;m++){let branch=initial.map((v,i)=>((i>>2)&1)===m?v:0);if(m)branch=x(branch,2);branch=h(cx(branch,2,3),2);
 for(let n=0;n<2;n++){let v=branch.map((v,i)=>((i>>1)&1)===n?v:0);if(n)v=z(v,0);const probability=v.reduce((s,a)=>s+a*a,0);const output=[];for(let a=0;a<2;a++)for(let b=0;b<2;b++)output.push(v[(a<<3)|(m<<2)|(n<<1)|b]/Math.sqrt(probability));branches.push({m,n,probability,output});}}
 return branches;
}
export const remoteGateFidelity=noise=>1-3*noise/4;
