// Original mono PCM, 48 kHz. Change event times or chords for a new cut.
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const rate=48000;
const sin=(freq,t)=>Math.sin(2*Math.PI*freq*t);
export function synth(seconds,events) {
 const a=new Float32Array(Math.round(seconds*rate));
 let seed=10929;
 const noise=()=>((seed=(1664525*seed+1013904223)>>>0)/2147483648-1);
 for(const [at,type,f=680,g=1] of events) {
  const offset=Math.round(at*rate);
  if(offset<0||offset>=a.length) throw Error('时间超出音轨');
  const len=({click:.068,key:.067,bell:.7,slide:.38,pop:.16,pad:2.4,pluck:.55,bass:.46,tick:.08})[type];
  if(!len)throw Error('未知声音 '+type);
  let lp=0;
  for(let i=0;i<len*rate&&offset+i<a.length;i++){
   const t=i/rate,n=noise(),d=t/len;
   lp+=.17*(n-lp);
   let y=0;
   if(type==='click'||type==='key'){
     const heavy=type==='key',r=Math.max(0,t-.028);
     y=(.34*(n-lp)+.29*sin(f,t)+.14*sin(f*1.56,t))*Math.exp(-t/(heavy?.006:.0034))+
       (r>0?.15*(n-lp)*Math.exp(-r/.0029):0);
   } else if(type==='slide')y=lp*Math.sin(Math.PI*d)**2*.73;
   else if(type==='pop')y=.37*sin(f*(.48+.48*d),t)*Math.exp(-d*5);
   else if(type==='bell')y=(.24*sin(f,t)+.07*sin(f*2.01,t))*Math.exp(-d*6);
   else if(type==='pad')y=.056*(sin(f,t)+sin(f*1.003,t))*Math.sin(Math.PI*d)**1.6;
   else if(type==='bass')y=.28*sin(f,t)*Math.sin(Math.PI*d)**.6;
   else if(type==='pluck')y=(.16*sin(f,t)+.055*sin(2*f,t)+.017*sin(3*f,t))*Math.exp(-6*d);
   else y=.053*(n-lp)*Math.exp(-d*7);
   a[offset+i]+=y*g*Math.min(1,t/.0007,(len-t)/.006);
  }
 }
 const b=Buffer.alloc(44+2*a.length);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
 b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
 b.write('data',36);b.writeUInt32LE(2*a.length,40);
 a.forEach((v,i)=>b.writeInt16LE(Math.round(Math.tanh(v)*32767),44+2*i));
 return b;
}
export const bank={
 click:[.12,[[.006,'click',980]]],
 double:[.36,[[.008,'click',980],[.205,'click',921,.92]]],
 typing:[1.3,[0,.13,.23,.38,.47,.62,.76,.86,1.05].map((t,i)=>[t,'key',580+(i*73)%237,.58])],
 enter:[.18,[[.01,'key',309]]],
 slide:[.4,[[.005,'slide']]],
 pop:[.18,[[.005,'pop',565]]],
 success:[.92,[[.005,'bell',659],[.17,'bell',988]]],
};
const chords=[[146.83,220,277.18,329.63],[123.47,185,220,293.66],[98,146.83,185,246.94],[110,164.81,220,277.18]];
const notes=[];
chords.forEach(([b,...upper],i)=>{
 const s=i*2.5;
 for(const f of upper)notes.push([s,'pad',f]);
 for(const t of [0,1.25,1.875])notes.push([s+t,'bass',b*.5,.63]);
 for(let j=0;j<8;j++)notes.push([s+j*.3125,'tick',0,j%2?.6:.32]);
 [0,2,1,2].forEach((v,j)=>notes.push([s+[0,.625,.9375,1.875][j],'pluck',2*upper[v],j===0?.93:.58]));
});
bank.daylight=[10,notes];
if(process.argv[2]&&process.argv[1]===fileURLToPath(import.meta.url))save(process.argv[2]);
function save(root){
 mkdirSync(root,{recursive:true});
 for(const [id,args] of Object.entries(bank))writeFileSync(join(root,id+'.wav'),synth(...args),{flag:'wx'});
}
