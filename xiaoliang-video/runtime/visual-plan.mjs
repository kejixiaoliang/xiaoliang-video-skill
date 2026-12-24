// Public geometry uses a 1080-unit short edge. Time is in seconds.
const clamp=x=>Math.max(0,Math.min(x,1));
export function ease(t,start,len=.38){
  const u=clamp((t-start)/len);
  return u*u*u*(10+u*(-15+6*u));
}
export function impact(age){
  if(age<=0)return 0;
  if(age>.38)return 1;
  return ease(age,0,.19)*1.075-.095*ease(age,.19,.095)+.02*ease(age,.285,.095);
}
export function interpolate(a,b,k){
  return a.map((v,i)=>v+(b[i]-v)*k);
}
export function overlaps(a,b,gap=0){
  return a[0]+a[2]+gap>b[0]&&b[0]+b[2]+gap>a[0]&&
    a[1]+a[3]+gap>b[1]&&b[1]+b[3]+gap>a[1];
}
function rect(r){
  if(!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||r[2]<=0||r[3]<=0)throw Error('矩形应为 x,y,宽,高');
}
export function inspect(boxes,w,h,gap=24){
  const hits=[];
  for(const [i,a] of boxes.entries()){
    rect(a.box);
    const [x,y,b,d]=a.box;
    if(x<-.01||y<-.01||x+b>w+.01||y+d>h+.01)hits.push([a.id,'edge']);
    for(const b of boxes.slice(0,i))if(overlaps(a.box,b.box,gap))hits.push([b.id,a.id]);
  }
  return hits;
}
// Reserve the complete union of all time-sampled obstacles for one shot.
export function place(w,h,sizes,anchors,avoid=[],gap=28){
  for(const box of avoid)rect(box);
  for(const [width,height] of sizes){
    for(const [ax,ay] of anchors){
      const b=[ax-width/2,ay-height/2,width,height];
      rect(b);
      if(b[0]>=gap&&b[1]>=gap&&b[0]+width<=w-gap&&b[1]+height<=h-gap&&
        avoid.every(a=>!overlaps(a,b,gap)))return b;
    }
  }
  return null;
}
export function layout(w,h,{avoid=[],face=[],size=1}={}){
  if(![w,h,size].every(Number.isFinite)||w<1080||h<1080||size<.65||size>1.25)throw Error('检查画幅或人物尺寸');
  const tall=h>w;
  // Leave the desktop/full-frame host alone. Reserve the long-screen margins for overlays.
  const caption=tall?[120,Math.round(h*.782)-55,w-240,110]:[48,Math.round(h*.884)-55,w-96,110];
  const stage=tall?[114,210,w-228,812]:[66,50,w*.65,h-280];
  const side=tall?306:344;
  const centers=tall?[[w-288,1234],[288,1234],[w/2,1234]]:[[w*.833,450],[w*.833,660],[w*.833,242]];
  const pip=place(w,h,[size,.85,.72].map(n=>[n*side,n*side]),centers,[caption,stage,...avoid],44);
  const sticker=place(w,h,tall?[[800,330],[690,300],[470,242]]:[[590,320],[484,260],[350,210]],
    tall?[[w/2,385],[w/2,1225],[w/2,995]]:[[w*.205,320],[w*.795,320],[w*.205,650],[w*.795,650]],
    [...face,...avoid,caption],45);
  return {caption,stage,pip,sticker};
}
const rules=[
  ['ratio',/(\d+(?:\.\d+)?\s*[%％])/],
  ['remove',/删除|删掉|移除|去掉/],['add',/添加|加入|接入|装上|装进/],
  ['read',/读取|扫描|解析/],['search',/搜索|搜一下|查找/],
  ['check',/判断|筛选|验证|选出/],['compare',/对比|差距|对照/],
  ['flow',/步骤|流程|然后|接下来/],['result',/完成|搞定|成功|结果/]
];
export function classify(text){
  for(const [type,re] of rules){
    const m=re.exec(text);
    if(!m)continue;
    if(/不要|别再|不能|不用|无需|不必|不想|别|没有|禁止|不应|不可|不支持|暂不|尚未/.test(text.slice(Math.max(0,m.index-6),m.index)))return {kind:'host',review:true};
    if(type==='ratio'&&parseFloat(m[0])>100)return {kind:'host',review:true};
    return {kind:type,keyword:m[0],review:/可能|大约|如果|假如/.test(text)};
  }
  return {kind:'host'};
}
export function direct(cues,{mode='C',duration,overrides={}}){
  if(!['A','B','C'].includes(mode)||!Number.isFinite(duration)||duration<=0||!cues.length)throw Error('检查剪辑模式和片长');
  let last=0;
  const beats=cues.map(c=>{
    const start=c.start/1000,end=c.end/1000;
    if(![start,end].every(Number.isFinite)||start<last||end<=start||end>duration+.001)throw Error('时间不连续或越界');
    last=end;
    const given=overrides[c.cue]??{};
    const item={...classify(c.text),...given};
    const {kind,at=start}=item;
    if(!Number.isFinite(at)||at<start||at>=end||!kind)throw Error('关键词时点越界');
    const role=given.role??(mode==='B'?'diagram':mode==='A'||(kind==='host'&&!given.scene)?'host':'inset');
    if(!['host','inset','diagram'].includes(role))throw Error('未知构图');
    let scene=given.scene;
    if(!scene&&!item.review&&item.keyword){
      if(kind==='ratio')scene={kind,value:parseFloat(item.keyword)};
      if(['remove','add','search','check','read','result'].includes(kind))
        scene={kind:'symbol',icon:kind,label:item.keyword};
    }
    return {...item,cue:c.cue,caption:c.text,start,end,at,role,scene};
  });
  // Don't open and close a window for every short cue in a cluster.
  for(let i=1;i<beats.length-1;i++){
    const m=beats[i];
    if(!overrides[m.cue]?.role&&beats[i+1].start-m.start<1.2&&beats[i-1].role===beats[i+1].role)
      m.role=beats[i-1].role;
  }
  const cuts=[];
  for(const b of beats){
    if(cuts.at(-1)?.role===b.role)continue;
    cuts.push({at:b.start,role:b.role});
  }
  const events=[];
  for(const b of beats){
    if(b.kind==='host'||b.review||b.silent||b.at-(events.at(-1)?.at??-2)<.65)continue;
    if(b.role==='host'&&b.sticker===false||b.role!=='host'&&!b.scene)continue;
    events.push({at:b.at,kind:b.kind==='result'?'reveal':b.kind==='ratio'?'accent':'card',gainDb:-2});
  }
  return {mode,duration,beats,cuts,sound:{mode:'rich',sweeps:false,events}};
}
export function hostState(cuts,t,frame,pip,focus){
  rect(frame);rect(focus);
  const state=role=>role==='host'?{box:frame,crop:frame,weight:1,small:0}:
    {box:pip??frame,crop:focus,weight:role==='inset'&&pip?1:0,small:1};
  let i=cuts.findLastIndex(c=>c.at<=t);
  if(i<=0)return state(cuts[0]?.role??'host');
  const prev=state(cuts[i-1].role),next=state(cuts[i].role);
  const k=ease(t,cuts[i].at,Math.min(.42,(cuts[i+1]?.at??Infinity)-cuts[i].at));
  return {box:interpolate(prev.box,next.box,k),crop:interpolate(prev.crop,next.crop,k),
    weight:prev.weight+(next.weight-prev.weight)*k,small:prev.small+(next.small-prev.small)*k};
}
