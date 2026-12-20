// Run after the common click generator. Clear the typing interval before mixing so this step is repeatable.
import {readFile, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const asset = file => new URL(file, import.meta.url);
const html = await readFile(asset('index.html'),'utf8');
const {firstEnter,secondEnter,commands} = JSON.parse(html.match(/id="keys">([^<]+)/)[1]);
const wav = await readFile(asset('mouse-clicks.wav'));
const rate = wav.readUInt32LE(24);
assert.equal(wav.readUInt16LE(22),1);
assert.equal(wav.readUInt16LE(34),16);
const offset = t=>44+2*Math.round(t*rate);
const clicks=JSON.parse(html.match(/id="click-timing" type="application\/json">([^<]+)/)[1]);
assert.ok(Object.values(clicks).every(t=>t<12.1 || t>18.3));
wav.fill(0,offset(12.3),offset(18.2));
function stroke(time,index,kind) {
  const heavy=kind==='enter', wide=kind===' ';
  const pitch = heavy ? 315 : wide ? 419 : 570 + (index*97)%232;
  let seed=51839+index*1019, prev=0, low=0;
  const gain=(heavy?0.75:0.48)*(1-(index%4)*0.063);
  for (let i=0;i<0.067*rate;i++) {
    const t=i/rate;
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    const noise=seed/2147483648-1;
    low+=0.28*(noise-low);
    const phase=t*2*Math.PI;
    const thock=(0.24*Math.sin(phase*pitch)+0.11*Math.sin(phase*(pitch*1.79)))*Math.exp(-t/0.0062);
    const hit=(0.33*(noise-prev)+low*0.26)*Math.exp(-t/0.0033);
    const tail=Math.max(0,t-0.028-index%3*0.003);
    const up=tail>0?(0.16*(noise-low)+0.085*Math.sin(tail*8700))*Math.exp(-tail/0.0035):0;
    const sample=gain*(thock+hit+up)*(1-Math.exp(-t/0.00048));
    wav.writeInt16LE(Math.round(sample*32767),offset(time)+2*i);
    prev=noise;
  }
}
commands.forEach(([,text,times],n)=>{
  assert.equal(text.length,times.length);
  times.forEach((t,i)=>stroke(t,11*n+i,text[i]));
});
stroke(firstEnter,22,'enter');
stroke(secondEnter,23,'enter');
await writeFile(asset('mouse-clicks.wav'),wav);
console.log('已加入 22 次键入与两次回车音效。');
