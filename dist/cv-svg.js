const NS='http://www.w3.org/2000/svg';
export function sampleSVG(text) {
 const doc=new DOMParser().parseFromString(text,'image/svg+xml');
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg') throw Error('Некорректный SVG');
 // Only inert geometry and presentation attributes enter the live document.
 const root=document.createElementNS(NS,'svg');
 for(const name of ['viewBox','width','height']) if(doc.documentElement.hasAttribute(name)) root.setAttribute(name,doc.documentElement.getAttribute(name));
 const allowed=['d','points','x','y','x1','x2','y1','y2','width','height','rx','ry','cx','cy','r','transform','fill','stroke','stroke-width','fill-rule','opacity','fill-opacity','stroke-opacity'];
 function copy(source,parent){for(const child of source.children){if(!['g','path','polyline','polygon','line','rect','circle','ellipse'].includes(child.localName))continue;const node=document.createElementNS(NS,child.localName);for(const key of allowed)if(child.hasAttribute(key))node.setAttribute(key,child.getAttribute(key));parent.append(node);copy(child,node);}}
 copy(doc.documentElement,root);
 root.style.cssText='position:absolute;visibility:hidden;width:500px;height:500px';document.body.append(root);
 try {
 const vb=root.viewBox.baseVal;const width=vb.width||parseFloat(root.getAttribute('width'))||300,height=vb.height||parseFloat(root.getAttribute('height'))||150,x=vb.width?vb.x:0,y=vb.height?vb.y:0;
 const elements=[...root.querySelectorAll('path,polyline,polygon,line,rect,circle,ellipse')].slice(0,1000);
 const lengths=elements.map(e=>{try{return e.getTotalLength();}catch{return 0;}}),total=lengths.reduce((a,b)=>a+b,0);
 let budget=2000;
 const contours=elements.map((e,i)=>{const remaining=elements.length-i-1;const count=Math.min(budget-remaining,Math.max(1,Math.floor(2000*lengths[i]/(total||1))));budget-=count;const matrix=root.getCTM().inverse().multiply(e.getCTM()),style=getComputedStyle(e);const points=Array.from({length:count},(_,j)=>{const p=e.getPointAtLength(lengths[i]*j/Math.max(1,count-1));const q=new DOMPoint(p.x,p.y).matrixTransform(matrix);return {x:(q.x-x)/width,y:(q.y-y)/height};});return {points,fill:style.fill,stroke:style.stroke,strokeWidth:style.strokeWidth};});
 return {contours,width,height};
 } finally {root.remove();}
}
