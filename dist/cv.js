export const addedVariance = (r, extraVariance = 0) => Math.exp(-2 * r) + extraVariance;
export const sigma = (r, extraVariance) => Math.sqrt(addedVariance(r, extraVariance));
export const fidelityCV = (r, extraVariance) => 1 / (1 + addedVariance(r, extraVariance));
export const dbToR = db => db / 8.686;
export function gaussianGenerator(seed=1) {
 let state=seed>>>0;
 const uniform=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 return ()=>Math.sqrt(-2*Math.log(1-uniform()))*Math.cos(2*Math.PI*uniform());
}
export function applyTeleportNoise(points,r,L,normals,extraVariance) {
 const s=sigma(r, extraVariance)/L;
 return points.map((p,i)=>({x:p.x+s*normals[i].x,y:p.y+s*normals[i].y}));
}
