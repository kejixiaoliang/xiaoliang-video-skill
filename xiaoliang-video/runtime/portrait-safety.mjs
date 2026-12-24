// Geometry is in source pixels. Player controls are fractions of the *visible* viewport.
// These are playback simulations, not platform limits or instructions to crop the master.
const masks=[
  ['status',0,0,1,.04],
  ['back',.04,.067,.17,.036],
  ['share',.88,.067,.078,.036],
  // The translucent circle can touch a frame without the speaker glyph obscuring it.
  ['mute',.045,.816,.10,.048,[.070,.828,.048,.024]],
  ['footer',0,.88,1,.12]
];
const round=v=>Math.round(v*1000)/1000;
const validBox=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0;
const inside=([x,y,w,h])=>x>=0&&y>=0&&x+w<=1&&y+h<=1;
const named=id=>typeof id==='string'&&!!id.trim();
const epsilon=1e-6;

export function portraitViews(width,height,overlays=[]){
  if(![width,height].every(Number.isFinite)||width<=0||height<=width)throw Error('需要竖屏画幅');
  if(!Array.isArray(overlays))throw Error('overlays 需要数组');
  const extra=overlays.map(({id,box})=>{
    if(!named(id)||!validBox(box)||!inside(box))throw Error('附加控件需要名称和 0–1 视口矩形');
    return [id,...box];
  });
  const controls=[...masks,...extra];
  if(new Set(controls.map(x=>x[0])).size!==controls.length)throw Error('控件名称重复');
  return [['xhs',18.7],['long',20]].map(([id,tall])=>{
    const scale=Math.min(width/9,height/tall);
    const w=9*scale,h=tall*scale,x=(width-w)/2,y=(height-h)/2;
    const project=([l,t,a,b])=>[x+l*w,y+t*h,a*w,b*h];
    return {id,visible:[x,y,w,h],controls:controls.map(([id,l,t,a,b,core])=>
      ({id,box:project([l,t,a,b]),core:core&&project(core)}))};
  });
}

// Frames include the outline and shadow. A button inside a hollow panel need not touch its edges.
export function portraitHits(views,regions){
  const hits=[];
  for(const {id,kind='content',box,start,end} of regions){
    if(!named(id)||!['frame','content'].includes(kind)||!validBox(box))throw Error('检查元素名称、种类和矩形 '+id);
    const [x,y,w,h]=box;
    for(const view of views){
      const [l,t,a,b]=view.visible;
      const item={id,kind,start,end,view:view.id};
      const cut=[l-x,t-y,x+w-l-a,y+h-t-b].map(n=>n>epsilon?Math.ceil(n-epsilon):0);
      if(cut.some(Boolean))hits.push({...item,issue:'crop',cut});
      function contact([u,v,c,d]){
        const dx=Math.min(x+w,u+c)-Math.max(x,u),dy=Math.min(y+h,v+d)-Math.max(y,v);
        if(dx<=epsilon||dy<=epsilon)return null;
        if(kind==='frame'&&u>x&&v>y&&u+c<x+w&&v+d<y+h)return null;
        return [round(dx),round(dy)];
      }
      for(const {id:control,box,core} of view.controls){
        const overlap=contact(box);
        if(!overlap)continue;
        const soft=core&&!contact(core);
        hits.push({...item,issue:soft?'halo':'overlay',control,overlap});
      }
    }
  }
  return hits;
}

export function portraitLayout(width,height,duration,plan={}){
  if(!plan||typeof plan!=='object'||Array.isArray(plan))throw Error('portrait 需要对象');
  const {canvas=[width,height],regions=[],overlays}=plan;
  if(!Array.isArray(canvas)||canvas.length!==2||!canvas.every(n=>Number.isFinite(n)&&n>0)||
    Math.abs(canvas[0]*height-canvas[1]*width)>.001)throw Error('坐标画幅与成片不一致');
  if(!Array.isArray(regions))throw Error('regions 需要数组');
  const k=width/canvas[0];
  const boxes=regions.map(({id,kind,box,start=0,end=duration})=>{
    if(!validBox(box)||![start,end].every(Number.isFinite)||start<0||end<=start||end>duration+epsilon)
      throw Error('检查竖屏矩形和成片时间 '+id);
    return {id,kind,box:box.map(n=>n*k),start,end};
  });
  const views=portraitViews(width,height,overlays);
  const events=portraitHits(views,boxes);
  const hits=events.filter(e=>e.issue!=='halo'),halo=events.filter(e=>e.issue==='halo');
  return {canvas:[width,height],views,regions:boxes.length,frameRegions:boxes.filter(b=>b.kind==='frame').length,
    hitCount:hits.length,hits:hits.slice(0,100),haloCount:halo.length,halo:halo.slice(0,50)};
}
