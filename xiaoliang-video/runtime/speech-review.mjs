import {checkCuts} from '../scripts/review-delivery.mjs';

const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu,'');
const number=/\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千万亿]+/u;
const restart=/^(?:不对|说错了|应该是|更正一下|重新来|重来|重说)/;
const round=t=>Math.round(t*1000)/1000;
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
export function checkSegments(rows,duration){
  let last=-1;
  if(!Array.isArray(rows)||!rows.length)throw Error('需要带秒点的转录');
  for(const r of rows){
    if(![r.start,r.end].every(Number.isFinite)||r.start<0||r.start<last||
       r.end<=r.start||r.end>duration+.05||typeof r.text!=='string')throw Error('转录时间或文字无效');
    last=r.start;
  }
  return rows;
}

// 10 ms energy frames. Only refine boundaries near a transcript anchor.
function levels(pcm,rate){
  const step=Math.round(rate*.01),out=[];
  for(let i=0;i<pcm.length;i+=step){
    let sum=0;
    for(let j=i;j<Math.min(i+step,pcm.length);j++)sum+=pcm[j]**2;
    out.push(Math.sqrt(sum/step));
  }
  return out;
}
function quiet(energy,t,lo,hi){
  let best=t,score=Infinity;
  for(let i=Math.ceil(Math.max(lo,t-.12)*100);i<=Math.floor(Math.min(hi,t+.28)*100);i++){
    if(i<1||i>=energy.length-1)continue;
    const cost=(energy[i-1]+energy[i]+energy[i+1])/3+.02*Math.abs(i/100-t);
    if(cost<score){score=cost;best=i/100}
  }
  return best;
}
function conflict(a,b){
  return /不要|不需要|禁止|没有|别|不能|无需|不行|不是/.test(a+b)||
    (number.test(a)&&number.test(b)&&a.match(number)[0]!==b.match(number)[0]);
}
export function speechPlan(rows,pcm,rate,options={}){
  const duration=pcm.length/rate,{from=0,to=duration,protect=[]}=options;
  if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||from>=to||to>duration)throw Error('检查试听区间');
  for(const p of protect)if(![p.start,p.end].every(Number.isFinite)||p.start<0||p.end<=p.start||p.end>duration)throw Error('保护区间无效');
  const energy=levels(pcm,rate),candidates=[];
  function suggest(start,end,reason,risk=false,detail={}){
    if(start<from||end>to||end-start<.05)return;
    const protectedHit=protect.some(p=>overlap(p,{start,end}));
    const decision=protectedHit?'protected':risk?'listen':'preview';
    candidates.push({start:round(start),end:round(end),reason,decision,...detail});
  }
  const lines=checkSegments(rows,duration).filter(r=>clean(r.text));
  for(let i=0;i<lines.length-1;i++){
    const a=lines[i],b=lines[i+1],c=lines[i+2];
    if(a.start<from||b.start>to||b.start-a.end>2.8)continue;
    const x=clean(a.text),y=clean(b.text);
    const next=y+(c&&c.start-b.end<.38?clean(c.text):'');
    const prefix=x.replace(/[嗯呃啊]+$/u,'');
    const exact=x===y,expanded=prefix.length>=3&&next.startsWith(prefix)&&next.length>prefix.length;
    const numeric=x.match(/^(.{1,8}?)(\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千万亿]+)$/u);
    const revised=numeric&&y.includes(numeric[1])&&number.test(y)&&!y.includes(x);
    let common=0;
    while(common<Math.min(x.length,y.length)&&x[common]===y[common])common++;
    if(exact||expanded||revised||restart.test(y)||common>=4){
      const risk=exact||!expanded||conflict(x,y)||a.end>b.start||a.role||b.role||
        a.words?.some(w=>(w.p??1)<.25)||b.words?.some(w=>(w.p??1)<.25);
      const left=quiet(energy,a.start,from,b.start-.08);
      const right=quiet(energy,b.start,left+.06,to);
      suggest(left,right,exact?'repeat':revised||restart.test(y)?'correction':expanded?'restart':'similar',
        risk,{before:a.text,after:b.text,anchors:[a.start,b.start]});
    }else if(b.start-a.end>.48){
      suggest(a.end+.14,b.start-.16,'pause',true);
    }
  }
  // Untranscribed pauses, including breaths, are listening prompts only.
  const sorted=energy.slice().sort((a,b)=>a-b);
  const floor=Math.max(.001,Math.min(.012,sorted[Math.floor(sorted.length*.8)]*.065));
  let begin=null;
  for(let i=Math.floor(from*100);i<=Math.ceil(to*100);i++){
    if(energy[i]<floor&&i/100<to){begin??=i;continue}
    if(begin===null)continue;
    const gap={start:begin/100,end:Math.min(to,i/100)};
    if(i-begin>=32&&gap.start>from+.12&&gap.end<to-.12&&!candidates.some(r=>overlap(r,gap)))suggest(gap.start+.09,gap.end-.11,'quiet',true);
    begin=null;
  }
  candidates.sort((a,b)=>a.start-b.start);
  return {from,to,duration,candidates,protect};
}

export function splice(plan,pcm,rate,indices){
  const chosen=indices.map(i=>{
    const r=Number.isInteger(i)&&plan.candidates[i];
    if(!r||r.decision==='protected')throw Error('无效或受保护的删点');
    return r;
  }).sort((a,b)=>a.start-b.start);
  const cuts=[],parts=[];
  let cursor=plan.from;
  function keep(end){
    if(end<cursor)throw Error('删点重叠或越界');
    if(end===cursor)return;
    const part=pcm.slice(Math.round(cursor*rate),Math.round(end*rate));
    const fade=Math.min(Math.round(.005*rate),Math.floor(part.length/2));
    for(let i=0;i<fade;i++){
      const gain=.5-.5*Math.cos(Math.PI*i/fade);
      part[i]*=gain;part[part.length-1-i]*=gain;
    }
    parts.push(part);
    cuts.push({start:cursor,end,keep:true,reason:'保留原声'});
  }
  for(const r of chosen){
    if(r.start<plan.from||r.end>plan.to||r.end<=r.start||plan.protect.some(p=>overlap(p,r)))throw Error('删点越界或触及保护区间');
    keep(r.start);
    cuts.push({start:r.start,end:r.end,keep:false,reason:r.reason});
    cursor=r.end;
  }
  keep(plan.to);
  const audio=new Float32Array(parts.reduce((n,p)=>n+p.length,0));
  let offset=0;
  for(const part of parts){audio.set(part,offset);offset+=part.length}
  const duration=audio.length/rate;
  return {audio,cuts,duration,map:checkCuts(cuts,plan.duration,duration)};
}
