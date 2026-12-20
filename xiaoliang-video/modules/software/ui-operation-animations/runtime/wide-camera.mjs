// Crop coordinates refer to a 1920 x 1080 editable desktop. The original
// wallpaper may continue above and below it. Never invent pixels for recordings.
export function fitGroup(spans, previous, {margin=24, minWidth=806, maxWidth=1050}={}){
  if(!Array.isArray(spans)||!spans.length||![margin,minWidth,maxWidth].every(Number.isFinite)
    ||margin<0||minWidth<=0||maxWidth<minWidth||maxWidth>1066.5) throw Error('取景参数无效');
  let left=1920,right=0;
  for(const span of spans){
    if(!Array.isArray(span)||span.length!==2||!span.every(Number.isFinite)
      ||span[0]<0||span[0]>=span[1]||span[1]>1920) throw Error('控件范围无效');
    left=Math.min(left,span[0]);
    right=Math.max(right,span[1]);
  }
  left=Math.max(0,left-margin);
  right=Math.min(1920,right+margin);
  if(right-left>maxWidth)throw Error('同一构图无法兼顾文字可读性，请在操作交接处拆组');
  if(previous&&(!Number.isFinite(previous.x)||!Number.isFinite(previous.width)||previous.width<=0))
    throw Error('上一构图无效');
  const width=Math.max(minWidth,right-left,Math.min(maxWidth,previous?.width??0));
  // Project the previous centre onto the interval of valid centres.
  const first=Math.max(width/2,right-width/2);
  const last=Math.min(1920-width/2,left+width/2);
  return {x:Math.min(last,Math.max(first,previous?.x??(left+right)/2)),width};
}

// Self-contained so the browser and frame-by-frame tests use identical math.
export function createWideCamera(keys){
  if(!Array.isArray(keys)||!keys.length)throw Error('缺少构图');
  const shots=keys.map(({x,width,at,end},i)=>{
    if(![x,width,at,end].every(Number.isFinite)||width<=0||width*16/9>1896
      ||x-width/2<0||x+width/2>1920)throw Error('构图越界 '+i);
    if(i===0 ? at!==0||end!==0 : at<keys[i-1].end||end<=at)
      throw Error('构图时间重叠或顺序错误 '+i);
    return {x,width,at,end};
  });
  function glide(u){
    u=Math.min(1,Math.max(0,u));
    const a=.36;
    const s=v=>(v/2-a*Math.sin(Math.PI*v/a)/(2*Math.PI))/(1-a);
    return u<a?s(u):u>1-a?1-s(1-u):(u-a/2)/(1-a);
  }
  function at(t){
    if(!Number.isFinite(t)||t<0)throw Error('取景时间无效');
    const j=shots.findLastIndex(k=>k.at<=t);
    const next=shots[j],prev=shots[Math.max(0,j-1)];
    const h=j?glide((t-next.at)/(next.end-next.at)):0;
    const x=prev.x+(next.x-prev.x)*h;
    const width=prev.width+(next.width-prev.width)*h;
    return {x,y:540,z:607.5/width};
  }
  return {at,glide};
}
