import {design} from './foley.mjs';
const R=48000;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const db=x=>Math.round(200*Math.log10(Math.max(1e-6,x)))/10;
const amp=x=>10**(x/20);
const kinds=['click','key','drop','select','card','paper','transition','chapter','reveal','success','accent'];
const actions=new Set(['click','key','select','drop','success']);
const steps=[0,4,7,12,9,7,4,2];

// Frame changes are evidence for review, never proof that a control fired.
export function scan(frames,duration,cues=[]){
  const size=96*54,count=frames.length/size;
  if(!Number.isInteger(count)||Math.abs(count/30-duration)>.12)throw Error('画面和配音长度不一致');
  const diffs=[0];
  for(let i=1;i<count;i++){
    let sum=0;
    for(let j=i*size+96*3;j<(i+1)*size-96*7;j++){
      const d=Math.abs(frames[j]-frames[j-size]);
      if(d>18)sum+=Math.min(120,d);
    }
    diffs.push(sum/(96*44));
  }
  const result=[];
  for(let i=1;i<count;i++){
    const value=diffs[i],near=diffs.slice(Math.max(0,i-6),i+7);
    if(value<2||value<Math.max(...near)||value<=diffs[i-1])continue;
    const baseline=near.reduce((sum,n)=>sum+n,0)/near.length;
    if(value<baseline*2.1)continue;
    const at=i/30,word=cues.find(c=>Math.abs(c.start/1000-at)<.22);
    result.push({at,change:Math.round(value*10)/10,cue:word?.cue,
      kind:value>24?'transition':'paper',strong:value>24||!!word&&value>8});
  }
  // A run of similarly spaced changes can carry a short melodic phrase.
  let group=0;
  for(let i=0;i+2<result.length;){
    const gap=result[i+1].at-result[i].at;
    if(gap<.34||gap>1.1){i++;continue}
    let j=i+1;
    while(j+1<result.length&&j-i<4&&Math.abs(result[j+1].at-result[j].at-gap)<.14)j++;
    const series=result.slice(i,j+1);
    if(series.length<3||series.some(m=>m.change<7)||!series.some(m=>m.cue)){i++;continue}
    group++;
    for(const m of series)Object.assign(m,{strong:true,group:'phrase'+group,kind:'card'});
    i=j+1;
  }
  for(const m of result){
    const text=cues.find(c=>c.cue===m.cue)?.text??'';
    if(m.strong&&!m.group&&m.change>30){
      if(/首先|接下来|这样|最后|第一步|其实|然后/.test(text))m.kind='chapter';
      else if(/效果|展示|成品|对比|看一下/.test(text))m.kind='reveal';
    }
  }
  return result;
}

function eventsFor(options,duration,analysis,rich){
  const {events=[],holds=[],auto=false}=options;
  if(!Array.isArray(events)||!Array.isArray(holds)||typeof auto!=='boolean')throw Error('检查事件和留白列表');
  for(const [a,b] of holds)if(![a,b].every(Number.isFinite)||a<0||b<=a||b>duration+.001)throw Error('留白区间无效');
  const accepted=[],skipped=[];
  const queue=events.map((e,i)=>({...e,id:i}));
  if(auto)for(const m of analysis)if(m.strong)queue.push({...m,auto:true,id:queue.length});
  for(const e of queue){
    if(!Number.isFinite(e.at)||e.at<0||e.at>=duration||!kinds.includes(e.kind)||
      ![e.gainDb??0,e.pan??0,e.step??0].every(Number.isFinite)||
      Math.abs(e.pan??0)>1||Math.abs(e.gainDb??0)>9||Math.abs(e.step??0)>18)throw Error('无效声点 '+e.id);
  }
  const priority=e=>e.auto?0:e.key?3:e.group?2:1;
  // A page flip, a swell and a slide can sound alike even with different labels.
  const sweep=new Set(['transition','paper','chapter','reveal','drop']);
  const gap=options.sweepGap??9;
  if(options.sweeps!==undefined&&typeof options.sweeps!=='boolean')throw Error('sweeps 应为布尔值');
  if(!Number.isFinite(gap)||gap<0)throw Error('检查滑动声间隔');
  const airTimes=[];
  queue.sort((a,b)=>priority(b)-priority(a)||a.at-b.at);
  for(const e of queue){
    const skip=reason=>skipped.push({id:e.id,at:e.at,reason});
    if(e.originalAudible===true){skip('native');continue}
    if(e.static||e.waiting||holds.some(([a,b])=>a<=e.at&&e.at<b)){skip('hold');continue}
    if(actions.has(e.kind)&&(e.originalAudible!==false||e.evidence!==(e.kind==='success'?'result':'action'))){
      skip('unverified');continue;
    }
    if(e.auto&&events.some(m=>Math.abs(m.at-e.at)<.65)){skip('manual');continue}
    const distance=e.auto ? (rich ? 2.1 : 3.5) : e.group?.length ? (rich ? .115 : .19) : rich ? .28 : .55;
    if(!rich&&!e.key&&e.kind==='paper'){skip('light');continue}
    if(accepted.some(m=>Math.abs(m.at-e.at)<(e.auto&&e.group&&e.group===m.group ? .3 : distance))){skip('spacing');continue}
    if(!e.key&&accepted.filter(m=>Math.abs(m.at-e.at)<1.25).length>=(rich?5:3)){skip('density');continue}
    if(sweep.has(e.kind)){
      const quiet=options.sweeps===false||airTimes.some(t=>Math.abs(e.at-t)<gap);
      if(quiet){
        if(['transition','paper'].includes(e.kind)){skip('quietCut');continue}
        accepted.push({...e,dryContact:true});
        continue;
      }
      airTimes.push(e.at);
    }
    accepted.push(e);
  }
  return {accepted:accepted.sort((a,b)=>a.at-b.at),skipped};
}
function reference(pcm,at){
  const block=R*.04,levels=[];
  for(let i=at-10*block;i<at+10*block;i+=block){
    if(i<0||2*(i+block)>pcm.length)continue;
    let sum=0;
    for(let j=i*2;j<(i+block)*2;j++)sum+=pcm[j]**2;
    levels.push(Math.sqrt(sum/(block*2)));
  }
  levels.sort((a,b)=>a-b);
  return db(levels[Math.floor(levels.length*.7)]||0);
}
function stats(data){
  let peak=0,maxRms=0;
  const size=R*.04;
  for(let i=0;i<data.length;i+=size){
    let sum=0;
    for(let j=i;j<Math.min(data.length,i+size);j++){
      peak=Math.max(peak,Math.abs(data[j]));sum+=data[j]**2;
    }
    maxRms=Math.max(maxRms,Math.sqrt(sum/size));
  }
  return {peak,maxRms};
}
export function mix(pcm,options,analysis=[]){
  const duration=pcm.length/(R*2),rich=options.mode==='rich';
  const {softContacts=false}=options;
  if(typeof softContacts!=='boolean')throw Error('softContacts 应为布尔值');
  if(!['rich','light'].includes(options.mode)||!duration||pcm.length%2)throw Error('需要立体声和 light 或 rich 模式');
  const {accepted,skipped}=eventsFor(options,duration,analysis,rich);
  const stem=new Float32Array(pcm.length),events=[],groups=new Map();
  for(const [i,e] of accepted.entries()){
    const n=e.group?groups.get(e.group)??0:i;
    if(e.group)groups.set(e.group,n+1);
    const step=e.step??steps[n%steps.length];
    const {data,anchor}=design(e.kind,step,rich,913+i*727,!e.dryContact,softContacts);
    const pos=Math.round(e.at*R),start=pos-anchor;
    const local=reference(pcm,pos);
    const {peak,maxRms}=stats(data);
    // Give transients more headroom than long tails. Avoid chasing syllable peaks.
    const weight=(e.key?3:0)+(rich?2:-1)+(e.auto?-3:0)+(e.gainDb??0);
    const target=clamp(local,-31,-18)-10+weight;
    const scale=Math.min(amp(target)/maxRms,amp(Math.min(-10,-16+weight))/peak);
    const pan=e.pan??(e.group ? (n%2 ? .16 : -.16) : 0);
    let first=null,last=null,actualPeak=0;
    for(let j=0;j<data.length;j++){
      const k=start+j;
      if(k<0||k>=pcm.length/2)continue;
      const edge=Math.min(1,k/240,(pcm.length/2-1-k)/480);
      const v=data[j]*scale*edge;
      if(Math.abs(v)>.0001){first??=k;last=k}
      actualPeak=Math.max(actualPeak,Math.abs(v));
      stem[k*2]+=v*Math.sqrt(1-pan);
      stem[k*2+1]+=v*Math.sqrt(1+pan);
    }
    events.push({id:e.id,at:e.at,kind:e.kind,auto:!!e.auto,step,pan,referenceDb:local,
      sweep:anchor>0||e.kind==='paper',
      contactSample:pos,firstSample:first,lastSample:last,peakDb:db(actualPeak),tailTrimmed:start+data.length>pcm.length/2});
  }
  // Preserve silence across holds even when a designed swell or tail crosses one.
  for(const [a,b] of options.holds??[]){
    const start=Math.round(a*R),end=Math.round(b*R);
    for(let k=Math.max(0,start-480);k<Math.min(pcm.length/2,end+480);k++){
      const envelope=Math.max(0,start-k,k-end)/480;
      stem[2*k]*=envelope;stem[2*k+1]*=envelope;
    }
  }
  // Keep the voice bit-stable. A single safety trim on the stem avoids pumping.
  let trim=1,voicePeak=0;
  const ceiling=amp(-1);
  for(let i=0;i<pcm.length;i++){
    const v=pcm[i],s=stem[i];
    if(!Number.isFinite(v))throw Error('原声含非有限采样');
    voicePeak=Math.max(voicePeak,Math.abs(v));
    if(Math.abs(v+s)>ceiling&&s!==0)trim=Math.min(trim,(ceiling*Math.sign(s)-v)/s);
  }
  if(voicePeak>ceiling)throw Error('原声峰值超过 -1 dBFS，请先留出混音余量');
  const audio=new Float32Array(pcm.length);
  let peak=0;
  for(let i=0;i<pcm.length;i++){
    stem[i]*=trim;
    audio[i]=pcm[i]+stem[i];
    peak=Math.max(peak,Math.abs(audio[i]));
  }
  return {audio,stem,events,skipped,softContacts,mode:options.mode,trimDb:db(trim),peakDb:db(peak),
    review:['声点与操作证据','口播清晰度与双响','手机外放与编码后真峰值']};
}
