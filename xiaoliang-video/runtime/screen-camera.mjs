import {classifyActions,compactFollow} from './screen-intent.mjs';
import {speechIntent} from './screen-speech.mjs';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const median=a=>a.sort((a,b)=>a-b)[a.length>>1];
const smooth=u=>u*u*u*(10+u*(-15+6*u));
const mix=(a,b,u)=>a+(b-a)*u;
export function geometry(width,height){
  if(![width,height].every(n=>Number.isInteger(n)&&n>=64)||width<height*9/16)
    throw Error('需要方形像素且不窄于 9:16 的录屏');
  return {width,height,span:height*9/16/width};
}
export function guideShots(guide,cues,duration){
  if(!Array.isArray(guide))throw Error('引导表必须是 JSON 数组');
  let end=0;
  return guide.map((g,i)=>{
    const cue=g.cue==null?null:cues.find(c=>c.cue===g.cue);
    if(g.cue!=null&&(!cue||g.start!=null||g.end!=null))throw Error('字幕序号无效或重复指定时间');
    const a=cue?cue.start/1000:g.start,b=cue?cue.end/1000:g.end;
    if(![a,b].every(Number.isFinite)||a<end||a>=b||b>duration+.001)throw Error('引导时段越界或交叠 '+i);
    end=b;
    if(!Array.isArray(g.box)||g.box.length!==4||!g.box.every(Number.isFinite))throw Error('需要归一化 box');
    const [x,y,w,h]=g.box;
    if(x<0||y<0||w<=0||h<=0||x+w>1.0000001||y+h>1.0000001)throw Error('引导区域越界');
    if(g.textPx!=null&&(!Number.isFinite(g.textPx)||g.textPx<=0))throw Error('字号无效');
    if(g.zoom!=null&&(!Number.isFinite(g.zoom)||g.zoom<1||g.zoom>1.18))throw Error('缩放范围为 1 至 1.18');
    return {start:a,end:b,box:g.box,textPx:g.textPx,zoom:g.zoom,cue:g.cue};
  });
}
export function viewAt(keys,t){
  const i=keys.findLastIndex(k=>k.start<=t);
  if(i<=0)return keys[0].view;
  const k=keys[i],p=keys[i-1].view;
  if(k.cut)return k.view;
  const u=smooth(clamp((t-k.start)/(k.end-k.start),0,1));
  return p.map((a,j)=>mix(a,k.view[j],u));
}
// Repair small edge misses in an otherwise stationary shot. Find a common
// horizontal crop first. Only if that fails, try up to two short eased moves.
function protectEdges(keys,points,duration){
  const result=[];
  for(let i=0;i<keys.length;i++){
    const k=keys[i],next=keys[i+1];
    result.push(k);
    if((i&&!k.cut)||(next&&!next.cut))continue;
    const end=next?.start??duration,ps=points.filter(p=>p.time>=k.end&&p.time<end);
    const [x,y,w,h]=k.view;
    if(ps.length<4||!ps.some(p=>p.x<x||p.x>x+w))continue;
    const intervals=ps.map(p=>[Math.max(0,p.x-w*.95),Math.min(1-w,p.x-w*.018)]);
    let lo=0,hi=1-w,prev=k.end;
    const turns=[];
    for(const [j,p] of ps.entries()){
      const a=p.x-w,b=p.x;
      if(a>hi||b<lo){
        turns.push((prev+ps[j].time)/2);
        lo=0;hi=1-w;
      }
      lo=Math.max(a,lo);hi=Math.min(b,hi);prev=p.time;
    }
    if(turns.length>2||turns.some((t,j)=>t<k.end+.45||t>end-.45||(j&&t-turns[j-1]<1.65)))continue;
    const xs=Array(turns.length+1).fill(x);
    const transitions=turns.map(t=>({start:t-.44,end:t+.44}));
    // Project the few unknown centres onto each observation's visible interval.
    for(let pass=0;pass<24;pass++)ps.forEach((p,n)=>{
      const j=transitions.filter(m=>p.time>=m.end).length;
      const u=j===turns.length?0:smooth(clamp((p.time-transitions[j].start)/.88,0,1));
      const left=mix(xs[j],xs[j+1]??xs[j],u);
      const delta=(clamp(left,...intervals[n])-left)/((1-u)**2+u*u);
      xs[j]=clamp(xs[j]+delta*(1-u),0,1-w);
      if(u)xs[j+1]=clamp(xs[j+1]+delta*u,0,1-w);
    });
    if(xs.some((v,j)=>Math.abs(v-x)>w*.29||(j&&Math.abs(v-xs[j-1])>w*.28)))continue;
    const fixes=xs.map((v,j)=>j?{...transitions[j-1],view:[v,y,w,h],reason:'edge'}:{...k,view:[v,y,w,h]});
    if(ps.every(p=>{const l=viewAt(fixes,p.time)[0];return p.x>=l&&p.x<=l+w})){
      result.pop();result.push(...fixes);
    }
  }
  return result;
}
function observations(samples,span){
  const out=[];
  for(let i=0;i<samples.length;i+=4){
    const group=samples.slice(i,i+4);
    for(const kind of ['highlight','arrow','change']){
      const a=group.filter(s=>s.kind===kind);
      if(a.length<(kind==='change'?3:2))continue;
      const x=median(a.map(s=>s.x)),y=median(a.map(s=>s.y));
      if(a.filter(p=>Math.abs(p.x-x)<span*.35&&Math.abs(p.y-y)<.23).length<2)continue;
      const observed=a.reduce((best,p)=>Math.abs(p.x-x)+Math.abs(p.y-y)<Math.abs(best.x-x)+Math.abs(best.y-y)?p:best);
      out.push({time:(i+group.indexOf(observed)+.5)/10,x:observed.x,y:observed.y,kind});break;
    }
  }
  // Suppress single-block distractions. Keep stops and paths with local support.
  return out.filter((p,i)=>[out[i-1],out[i+1]].some(q=>q&&Math.abs(q.time-p.time)<.81&&
    Math.abs(q.x-p.x)<span*(p.kind==='change'?.19:.43)));
}
// Turn a long continuous drag into a single glide instead of chasing the
// pointer in short hops. Evaluate candidates on the actual highlighted path.
function joinDrags(keys,points,span,duration){
  for(let i=1;i<keys.length-1;){
    const a=keys[i-1],b=keys[i],c=keys[i+1];
    const left=a.view[0],right=c.view[0],dir=Math.sign(right-left);
    if(b.cut||c.cut||!['highlight','arrow'].includes(b.reason)||b.reason!==c.reason||
      c.start-b.end>2.4||Math.abs(right-left)<1.2*span||
      (b.view[0]-left)*dir<=0||(right-b.view[0])*dir<=0){i++;continue}
    const track=points.filter(p=>p.time>=b.start&&p.time<=c.end);
    if(track.length<12||track.some((p,j)=>j&&(p.time-track[j-1].time>.55||
      (p.x-track[j-1].x)*dir<-.09*span||Math.abs(p.x-track[j-1].x)>.26*span))){i++;continue}
    const low=Math.max(a.end,b.start-3),high=Math.min(keys[i+2]?.start??duration,c.end+3);
    const samples=points.filter(p=>p.time>=low&&p.time<=high);
    function cost(path){
      return samples.reduce((total,p)=>{
        const [x,,w]=viewAt(path,p.time),d=Math.abs((p.x-x)/w-.5);
        return total+d*d+(d>.5?100:0);
      },0);
    }
    let best=cost([a,b,c]),replacement;
    for(let start=low;start<=b.start+.01;start+=.2){
      for(let end=c.end;end<=high+.01;end+=.2){
        const candidate={start,end,view:c.view,reason:'drag'};
        const score=cost([a,candidate]);
        if(score<best){best=score;replacement=candidate}
      }
    }
    if(replacement)keys.splice(i,2,replacement);else i++;
  }
}
function frame(cx,cy,width,span){
  const height=width/span;
  return [clamp(cx-width/2,0,1-width),clamp(cy-height/2,0,1-height),width,height];
}
export function planCamera({width,height,duration,samples,cues=[],guide=[],fps=60}){
  const {span}=geometry(width,height);
  if(!Number.isFinite(duration)||duration<=0||![30,60].includes(fps))throw Error('时长或帧率无效');
  const locks=guideShots(guide,cues,duration);
  const actions=classifyActions(samples,span,duration);
  const speech=cues.map(speechIntent);
  const actionAt=t=>actions.find(a=>a.start<=t&&a.end>t)?.role;
  const events=observations(samples,span).filter(p=>p.kind!=='change'||actionAt(p.time)!=='viewport-motion');
  const pointers=[];
  for(let i=0;i<samples.length;i++){
    const s=samples[i];
    if(s.kind==='highlight'||s.kind==='arrow'&&s.outline)
      pointers.push({time:(i+.5)/10,x:s.x,y:s.y,right:s.kind==='arrow'?s.right:undefined,kind:s.kind});
  }
  // Look ahead within a continuous action. A return trip inside one crop
  // should not launch two opposing pans. Preserve the whole group when it fits.
  function band(index,until){
    const first=events[index];
    let a=first.x,b=first.x,last=first;
    for(let j=index+1;j<events.length;j++){
      const p=events[j];
      if(p.time>=until||p.time-last.time>1.61||p.time-first.time>6)break;
      if(Math.max(b,p.x)-Math.min(a,p.x)>span*.96)break;
      a=Math.min(a,p.x);b=Math.max(b,p.x);last=p;
    }
    return {x:(a+b)/2,width:b-a,dwell:last.time-first.time};
  }
  const flags=[];
  const warn=(code,time,detail)=>flags.push({code,time:+time.toFixed(3),detail});
  if(!events.length&&!locks.length)warn('no_reliable_target',0,'保持中心，需人工定位');
  for(const c of speech)if(c.role==='uncertain')warn('uncertain_term',c.anchor,'关键词置信度低，保持原取景');
  let keys=[];
  function add(view,time,reason,lead=0){
    const prev=keys.at(-1);
    if(!prev){keys.push({start:0,end:0,view,reason});return}
    const travel=Math.max(...[0,1].map(j=>Math.abs((view[j]+view[j+2]/2)-(prev.view[j]+prev.view[j+2]/2))/view[j+2]));
    if(travel<.002&&Math.abs(view[2]-prev.view[2])<.0001)return;
    const seconds=clamp(.58+travel*1.04,.72,2.7);
    const start=Math.max(prev.end+.08,time-lead);
    const end=Math.min(duration,start+seconds);
    if(end-start<.38){warn('insufficient_time',time,reason);return}
    keys.push({start,end,view,reason});
  }
  const first=events.find(p=>p.time<=1.2);
  if(!locks.length||locks[0].start>1.1)add(frame(first?band(0,locks[0]?.start??duration).x:.5,.5,span,span),0,first?.kind??'center');
  let lockEnd=0;
  function follow(until){
    for(const [i,p] of events.entries()){
      if(p.time<lockEnd||p.time>=until-.45)continue;
      const prev=keys.at(-1);
      if(!prev||p.time<prev.end+.21)continue;
      const [l,top,w,h]=prev.view;
      const nearby=events.slice(i,i+3).filter(q=>q.time<until&&q.time-p.time<=.81);
      const safe=p.x>=l+w*.018&&p.x<=l+w*.982&&p.y>=top&&p.y<=top+h;
      const zoomed=w<span*.995;
      const cue=speech.find(c=>c.start<=p.time&&c.end>p.time);
      const action=actionAt(p.time);
      const group=band(i,until);
      const moving=action==='viewport-motion'||action==='drag-like'||['drag','scroll'].includes(cue?.role);
      const detail=cue?.role==='detail'&&p.time>=cue.anchor-.24&&!moving&&
        p.kind!=='change'&&group.width<span*.73&&group.dwell>=.36;
      const pause=cues.some(c=>c.end/1000<=p.time&&p.time-c.end/1000<.55)&&!cue;
      // A settled cluster after crossing to another panel deserves a modest
      // push-in. Single points, flicker, and slow scrolling do not.
      const settle=!safe&&!cue&&action==='dwell'&&p.kind==='highlight'&&group.dwell>=1.6&&group.width<span*.44;
      const widen=zoomed&&!detail&&(pause||group.width>span*.84||cue?.role==='overview');
      // Ignore brief excursions while a menu, feedback or input is being read.
      if(!safe&&!detail&&(action==='local-feedback'||['input','select','result','hold'].includes(cue?.role))&&
        nearby.slice(1).some(q=>q.x>=l&&q.x<=l+w)&&Math.abs(p.x-l-w/2)<w*.71)continue;
      if(safe&&!(detail&&!zoomed)&&!widen)continue;
      if(safe&&p.kind==='change')continue;
      const target=frame(group.x,p.y,detail?span/1.09:settle?span/1.055:span,span);
      const centre=target[0]+target[2]/2;
      if(insignificant(prev.view,target))continue;
      // A quick return to the current safe area is usually a fly-by.
      if(!detail&&nearby.length<2&&Math.abs(centre-l-w/2)<span*.65)continue;
      const before=keys.length;
      const anchor=detail?cue:speech.find(c=>!['hold','uncertain','narration','scroll','drag'].includes(c.role)&&Math.abs(c.anchor-p.time)<.36);
      const at=anchor?Math.max(lockEnd,anchor.anchor,p.time-.36):p.time;
      const lead=Math.min(1.04,Math.max(.14,Math.abs(centre-l-w/2)/span*.96));
      add(target,at,detail?'speech-detail':anchor?'speech':widen?'pull-back':settle?'settle':p.kind,lead);
      if(keys.length>before){
        const k=keys.at(-1);
        k.start=Math.max(k.start,lockEnd);
        // A cursor can cross a portrait viewport between two samples. Keep the
        // departure and arrival readable instead of whipping across the desktop.
        if(p.kind!=='change'&&Math.abs(centre-l-w/2)>span*.68){
          const inside=(x,v)=>x>=v[0]&&x<=v[0]+v[2];
          const path=pointers.filter(s=>s.time>=k.start&&s.time<Math.min(k.end,until));
          const j=path.findIndex((s,n)=>n>0&&s.time-path[n-1].time<=.15&&
            Math.abs(s.x-path[n-1].x)>span*.56&&inside(path[n-1].x,prev.view)&&inside(s.x,target)&&
            !inside(s.x,prev.view)&&!inside(path[n-1].x,target));
          if(j>0&&path.slice(j,j+3).filter(s=>inside(s.x,target)).length>=2){
            k.start=k.end=(path[j-1].time+path[j].time)/2;
            k.cut=true;k.reason='fast-crossing';
            warn('review_cut',k.start,'光标快速跨屏，直接换取景，源视频连续');
            continue;
          }
        }
        if(k.end>until||k.end-k.start<.38)keys.pop();
      }
    }
  }
  function insignificant(a,b){
    return Math.abs(a[0]-b[0])<span*.06&&Math.abs(a[2]-b[2])<.01&&Math.abs(a[1]-b[1])<.05;
  }
  for(const g of locks){
    follow(g.start-1.1);
    const [x,y,w,h]=g.box;
    const cue=speech.find(c=>c.cue===g.cue);
    const desired=g.zoom??(g.textPx&&g.textPx*1920/height<30?1.14:
      cue?.role==='detail'?1.08:1);
    const zoom=Math.max(1,Math.min(desired,span/(w+span*.06),1/(h+.04)));
    if(w>span)warn('split_required',g.start,'单镜无法覆盖引导区');
    const prev=keys.at(-1)?.view;
    const fits=prev&&x>=prev[0]&&x+w<=prev[0]+prev[2]&&y>=prev[1]&&y+h<=prev[1]+prev[3];
    const view=fits&&g.zoom==null?prev:frame(x+w/2,y+h/2,span/zoom,span);
    const last=keys.at(-1);
    const distance=last?Math.abs(view[0]-last.view[0])/view[2]:0;
    const lead=Math.min(g.start-lockEnd,clamp(.6+distance*1.04,.72,2.7));
    add(view,g.start,g.cue?'cue-'+g.cue:'region',lead);
    lockEnd=g.end;
  }
  follow(duration);
  if(!locks.length&&(!cues.length||speech.every(c=>['drag','scroll','narration'].includes(c.role)))){
    joinDrags(keys,pointers,span,duration);
    const compact=pointers.every(p=>p.kind==='arrow')&&events.some(e=>e.kind==='arrow')&&
      compactFollow(pointers,span,duration,viewAt);
    if(compact){
      keys=compact;
      for(let j=flags.length-1;j>=0;j--)if(['review_cut','insufficient_time'].includes(flags[j].code))flags.splice(j,1);
    }else keys=protectEdges(keys,pointers,duration);
  }
  const tracked=events.filter(p=>p.kind==='change'||(p.kind==='arrow'&&!samples[Math.floor(p.time*10)]?.outline))
    .concat(pointers).sort((a,b)=>a.time-b.time);
  const stat=audit(keys,{duration,fps,locks,height,events:tracked},warn);
  if(samples.length&&samples.filter(s=>s.kind==='none').length>samples.length*.55)
    warn('weak_tracking',0,'多数时点没有可靠指针或局部变化，复核或指定区域');
  return {width,height,duration,fps,keys,flags,stat,events,locks,actions,speech};
}
export function audit(keys,{duration,fps,locks=[],height,events=[]},warn){
  let peak=0,travel=0,missed=0,lastSign=0,turn=-10;
  const misses=[],edges=[];
  const n=Math.round(duration*fps);
  for(let i=1;i<keys.length;i++){
    const p=keys[i-1].view,k=keys[i],v=k.view;
    if(k.cut){lastSign=0;turn=-10;continue}
    if(i>=3&&k.start-keys[i-2].start<3)warn('frequent_moves',k.start,'三秒内连续转移');
    if(i>=2&&k.start-keys[i-1].end<.35)warn('short_hold',k.start,'下一镜启动过早');
    const dx=v[0]+v[2]/2-p[0]-p[2]/2;
    if(Math.abs(dx)<v[2]*.08)continue;
    if(lastSign&&Math.sign(dx)!==lastSign&&k.start-turn<1.6)warn('quick_reverse',k.start,'短时间反向');
    lastSign=Math.sign(dx);turn=k.start;
  }
  const cuts=new Set(keys.filter(k=>k.cut).map(k=>Math.ceil(k.start*fps-1e-7)));
  let prev=viewAt(keys,0),peakTime=0;
  for(let i=0;i<n;i++){
    const v=viewAt(keys,i/fps);
    for(const j of [0,1])if(!v.every(Number.isFinite)||v[j]<-1e-7||v[j+2]<=0||v[j]+v[j+2]>1.0000001)
      throw Error('取景超出原片');
    const delta=cuts.has(i)?0:Math.max(...[0,1].map(j=>Math.max(Math.abs(prev[j]-v[j]),Math.abs(prev[j]+prev[j+2]-v[j]-v[j+2]))/v[j+2]));
    if(delta*fps>peak){peak=delta*fps;peakTime=i/fps}
    travel+=delta;prev=v;
  }
  if(peak>1.35)warn('fast_pan',peakTime,+peak.toFixed(3));
  for(const g of locks){
    let clipped=0,small=Infinity;
    for(let i=Math.ceil(g.start*fps);i<Math.min(n,Math.ceil(g.end*fps));i++){
      const v=viewAt(keys,i/fps),[x,y,w,h]=g.box;
      if(x<v[0]-1e-6||y<v[1]-1e-6||x+w>v[0]+v[2]+1e-6||y+h>v[1]+v[3]+1e-6)clipped++;
      if(g.textPx)small=Math.min(small,g.textPx*1920/(height*v[3]));
    }
    if(clipped)warn('guide_clipped',g.start,clipped);
    if(small<26)warn('small_text',g.start,Math.round(small));
    if(keys.slice(1).some(k=>k.start<g.end-1e-6&&k.end>g.start+.05))warn('reading_motion',g.start,'引导区间内有移动');
  }
  for(const p of events){
    const [x,y,w,h]=viewAt(keys,p.time);
    if(p.x<x||p.x>x+w||p.y<y||p.y>y+h){missed++;misses.push(p.time)}
    else if(p.right>x+w)edges.push(p.time);
  }
  if(missed)warn('candidate_outside',misses[0],misses);
  if(edges.length)warn('arrow_clipped',edges[0],edges);
  return {frames:n,cuts:cuts.size,peakScreensPerSecond:+peak.toFixed(4),travelScreens:+travel.toFixed(4),candidates:events.length,missed};
}
