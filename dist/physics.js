// Basis order: |A1 A2 B>. Complex matrices use interleaved real/imaginary values.
export const dim=8;
const matrix=()=>new Float64Array(128);
// Real gates acting on interleaved complex density matrices. Dimension is inferred.
export function apply(r,op){const n=Math.sqrt(op.length);if(!Number.isInteger(n)||r.length!==2*n*n)throw new RangeError('Gate and density dimensions differ');const t=new Float64Array(r.length),o=new Float64Array(r.length);for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){const a=op[i*n+k],b=2*(k*n+j),c=2*(i*n+j);t[c]+=a*r[b];t[c+1]+=a*r[b+1];}for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){const a=op[j*n+k],b=2*(i*n+k),c=2*(i*n+j);o[c]+=a*t[b];o[c+1]+=a*t[b+1];}return o;}
export function local(g,q,qubits=3){const n=2**qubits,o=new Float64Array(n*n),bit=1<<(qubits-1-q);for(let j=0;j<n;j++)for(let b=0;b<2;b++){const i=(j&~bit)|(b?bit:0);o[i*n+j]=g[b*2+((j&bit)?1:0)];}return o;}
const H=local([1/Math.sqrt(2),1/Math.sqrt(2),1/Math.sqrt(2),-1/Math.sqrt(2)],0),X=local([0,1,1,0],2),Z=local([1,0,0,-1],2);
const C=new Float64Array(64);for(let j=0;j<8;j++)C[(j&4?j^2:j)*8+j]=1;
function channel(r,ops){const out=matrix();for(const op of ops){const a=apply(r,local(op,2));for(let k=0;k<128;k++)out[k]+=a[k];}return out;}
export function reduced(r,q=2){const s=new Float64Array(8),bit=1<<(2-q);for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i&~bit)===(j&~bit)){const a=2*(((i&bit)?1:0)*2+((j&bit)?1:0)),b=2*(i*8+j);s[a]+=r[b];s[a+1]+=r[b+1];}return s;}
export function bloch(s){return [2*s[2],-2*s[3],s[0]-s[6]];}
export function input(theta,phi){return [Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta)];}
// Manual gates on Bob: X first, then Z, independently of any measurement record.
export function correctBob(r,{x=false,z=false}={}){let out=r;if(x)out=apply(out,X);if(z)out=apply(out,Z);return out;}
export function simulate({theta=Math.PI/3,phi=Math.PI/4,quality=1,noise='none',strength=0,correct=true,resource='bell'}={}){
 if(!['bell','mixed','classical','product'].includes(resource))throw new RangeError('Unknown pair resource');
 const a=[Math.cos(theta/2),0,Math.sin(theta/2)*Math.cos(phi),Math.sin(theta/2)*Math.sin(phi)],r=matrix();
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){const u=i>>2,v=j>>2,k=i&3,l=j&3;const bell=((k===0||k===3)&&(l===0||l===3))?0.5:0;const weight=resource==='mixed'?(k===l?0.25:0):resource==='classical'?(k===l&&(k===0||k===3)?0.5:0):resource==='product'?(k===0&&l===0?1:0):quality*bell+(k===l?(1-quality)/4:0);const at=2*(i*8+j);r[at]=weight*(a[2*u]*a[2*v]+a[2*u+1]*a[2*v+1]);r[at+1]=weight*(a[2*u+1]*a[2*v]-a[2*u]*a[2*v+1]);}
 let prepared=r;
 if(noise==='phase')prepared=channel(r,[[Math.sqrt(1-strength/2),0,0,Math.sqrt(1-strength/2)],[Math.sqrt(strength/2),0,0,-Math.sqrt(strength/2)]]);
 if(noise==='damping')prepared=channel(r,[[1,0,0,Math.sqrt(1-strength)],[0,Math.sqrt(strength),0,0]]);
 if(noise==='depolarizing'){const same=channel(r,[[0,1,1,0],[1,0,0,-1]]);const Y=new Float64Array(64);/* YρY equals JρJᵀ for real J=iY */ const jy=apply(r,local([0,-1,1,0],2));prepared=matrix();for(let k=0;k<128;k++)prepared[k]=(1-3*strength/4)*r[k]+strength/4*(same[k]+jy[k]);}
 const afterC=apply(prepared,C),afterH=apply(afterC,H),branches=[],ensemble=matrix();
 for(let outcome=0;outcome<4;outcome++){let b=matrix(),p=0;for(let i=0;i<8;i++)if((i>>1)===outcome){p+=afterH[2*(i*8+i)];for(let j=0;j<8;j++)if((j>>1)===outcome){b[2*(i*8+j)]=afterH[2*(i*8+j)];b[2*(i*8+j)+1]=afterH[2*(i*8+j)+1];}}if(p>1e-14)for(let k=0;k<128;k++)b[k]/=p;const before=b;let corrected=b;if(correct)corrected=correctBob(b,{x:!!(outcome&1),z:!!(outcome&2)});for(let k=0;k<128;k++)ensemble[k]+=p*corrected[k];branches.push({p,before,corrected});}
 const target=input(theta,phi),score=s=>(1+target.reduce((v,x,i)=>v+x*bloch(s)[i],0))/2;
 return {stages:[prepared,afterC,afterH],branches,ensemble,fidelity:score(reduced(ensemble)),score,target};
}
