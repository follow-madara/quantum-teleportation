import {dbToR,fidelityCV,gaussianGenerator,applyTeleportNoise} from './cv.js';
import {sampleSVG} from './cv-svg.js';
const qubitPanel = document.getElementById('teleportationExperiment');
const panel = document.createElement('main');
panel.hidden = true;
panel.id = 'cvPanel';
const switcher = document.createElement('nav');
switcher.className = 'lab-modebar';
switcher.setAttribute('aria-label', 'Установка');
switcher.innerHTML = '<button type="button" id="qubitMode" aria-pressed="true">Кубиты</button><button type="button" id="cvMode" aria-pressed="false">Вектор (CV)</button>';
qubitPanel.before(switcher);
qubitPanel.after(panel);
panel.innerHTML=`<section class="panel"><h1>Вектор (CV) · протокол Браунштейна — Кимбла</h1><p>Загрузите SVG и сравните исходный контур с результатом Боба.</p><input id="cvFile" type="file" accept=".svg,image/svg+xml" aria-label="Загрузить SVG"><p id="cvStatus" role="status">Смоделировано мод: 0</p><label>Сжатие <output id="cvDbValue"></output><input id="cvDb" type="range" min="0" max="15" step="0.1" value="0"></label><label>Амплитуда сигнала L (в единицах ширины вакуумного шума) <output id="cvLValue"></output><input id="cvL" type="range" min="2" max="200" value="10"></label><label><input id="cvBefore" type="checkbox"> Боб до сигнала Алисы</label><div class="legacy-cv-stations"><div><h2>Оригинал</h2><svg id="cvOriginal" viewBox="0 0 1 1"></svg></div><div><h2>Результат Боба</h2><svg id="cvBob" viewBox="0 0 1 1"></svg></div></div><p id="cvMetrics" role="status"></p><svg id="cvGraph" viewBox="0 0 360 150" style="width:360px;max-width:100%" aria-label="График fidelity от r"></svg></section>`;
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';let data=null;
function node(tag,attrs){const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;}
function showVector(vector) {
  qubitPanel.hidden = vector;
  panel.hidden = !vector;
  $('qubitMode').setAttribute('aria-pressed', String(!vector));
  $('cvMode').setAttribute('aria-pressed', String(vector));
  window.dispatchEvent(new Event(vector ? 'teleportation:pause' : 'teleportation:resume'));
}
$('cvMode').onclick = () => showVector(true);
$('qubitMode').onclick = () => showVector(false);
function render(){const db=+$('cvDb').value,L=+$('cvL').value,r=dbToR(db),before=$('cvBefore').checked;$('cvDbValue').textContent=`${db} дБ`;$('cvLValue').textContent=L;
 let sum=0,count=0;for(const id of ['cvOriginal','cvBob'])$(id).replaceChildren();
 if(data)for(const c of data.contours){const out=before?c.points.map((p,i)=>({x:.5+c.normals[i].x,y:.5+c.normals[i].y})):applyTeleportNoise(c.points,r,L,c.normals);out.forEach((p,i)=>{sum+=(p.x-c.points[i].x)**2+((p.y-c.points[i].y)*data.height/data.width)**2;count++;});
 const attrs={fill:c.fill,stroke:c.stroke,'stroke-width':parseFloat(c.strokeWidth)/data.width};
 $('cvOriginal').append(node('polyline',{...attrs,points:c.points.map(p=>`${p.x},${p.y}`).join(' ')}));
 if(before)out.forEach(p=>$('cvBob').append(node('circle',{cx:p.x,cy:p.y,r:.006,fill:c.stroke==='none'?c.fill:c.stroke})));
 else $('cvBob').append(node('polyline',{...attrs,points:out.map(p=>`${p.x},${p.y}`).join(' ')}));}
 $('cvStatus').textContent=`Смоделировано мод: ${count}`;
 $('cvMetrics').textContent=`F после коррекции = ${fidelityCV(r).toFixed(4)} · Классический предел: 1/2 · RMS смещения: ${count?(100*Math.sqrt(sum/count)).toFixed(2):'0'}% ширины${before?' · До сигнала: иллюстрация шума без структуры; F относится к передаче после коррекции.':''}`;
}
$('cvFile').onchange=async()=>{try{const file=$('cvFile').files[0];if(!file)return;const next=sampleSVG(await file.text()),g=gaussianGenerator(42);next.contours.forEach(c=>c.normals=c.points.map(()=>({x:g(),y:g()})));data=next;render();}catch(e){$('cvStatus').textContent=e.message;}};
for(const id of ['cvDb','cvL','cvBefore'])$(id).oninput=()=>{render();graph();};
function graph(){const svg=$('cvGraph');svg.replaceChildren();const max=dbToR(15),xy=r=>`${35+300*r/max},${125-100*(fidelityCV(r)-.5)/.5}`;svg.append(node('path',{d:'M35 15V125H340',fill:'none',stroke:'#888'}),node('path',{d:'M35 125H340',stroke:'currentColor','stroke-dasharray':'4 3'}),node('polyline',{points:Array.from({length:101},(_,i)=>xy(max*i/100)).join(' '),fill:'none',stroke:'currentColor'}));const [cx,cy]=xy(dbToR(+$('cvDb').value)).split(',');svg.append(node('circle',{cx,cy,r:4,fill:'currentColor'}));for(const [x,y,text]of [[2,20,'F=1'],[0,120,'1/2'],[35,145,'0'],[290,145,'r ≈ 1.73']]){const t=node('text',{x,y,'font-size':11,fill:'currentColor'});t.textContent=text;svg.append(t);}}
render();graph();

const note=document.createElement('p');note.textContent='Одна точка контура это одна мода света; в реальности телепортируют состояния, а не файлы. Файл SVG проще отправить по обычной сети';panel.append(note);
const assumptions=document.createElement('p');assumptions.textContent='Все операции и классические каналы идеальны, усиление единичное, бесконечная энергия идеализирована. Вакуумная дисперсия квадратуры: 1/2.';panel.append(assumptions);
