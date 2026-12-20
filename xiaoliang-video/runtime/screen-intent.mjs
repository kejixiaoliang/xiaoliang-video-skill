// Evidence from short windows, never labels a hover as an actual click.
export function classifyActions(samples,span,duration){
  const actions=[];
  for(let i=0;i<samples.length;i+=4){
    const window=samples.slice(Math.max(0,i-2),i+6);
    const points=window.filter(p=>p.kind==='highlight'||p.kind==='arrow');
    const broad=window.filter(p=>p.active>.095).length>=Math.ceil(window.length*.46);
    const start=i/10,end=Math.min(duration,(i+4)/10);
    let role=broad?'viewport-motion':'uncertain';
    if(!broad&&points.length>=3){
      const dx=points.at(-1).x-points[0].x,dy=points.at(-1).y-points[0].y;
      const travel=Math.hypot(dx/span,dy);
      let length=0;
      for(let j=1;j<points.length;j++)
        length+=Math.hypot((points[j].x-points[j-1].x)/span,points[j].y-points[j-1].y);
      const feedback=window.some(p=>p.active>.002&&p.active<.065&&p.local&&
        Math.abs(p.local[0]-points[0].x)<span*.43&&Math.abs(p.local[1]-points[0].y)<.26);
      if(length<.15)role=feedback?'local-feedback':'dwell';
      else if(points.length>=5&&travel>.12&&length<travel*1.28&&
        points.filter((p,j)=>j&&Math.abs(p.x-points[j-1].x)+Math.abs(p.y-points[j-1].y)>.003).length>=4)
        role='drag-like';
      else role='travel';
    }else if(!broad&&window.filter(p=>p.kind==='change').length>=3)role='local-change';
    if(actions.at(-1)?.role===role)actions.at(-1).end=end;
    else actions.push({start,end,role});
  }
  return actions;
}

// Keep an ordinary pointer inside the same full-height shot if possible.
// For one short excursion, try a minimal eased shift with margin on both ends.
// Never use the fit when a sampled point would leave the frame.
export function compactFollow(points,span,duration,viewAt){
  if(points.length<8||points.length<duration*5)return;
  let lo=1,hi=0,tip=0;
  for(const p of points){lo=Math.min(lo,p.x);hi=Math.max(hi,p.right??p.x);tip=Math.max(tip,p.x)}
  const clamp=x=>Math.max(0,Math.min(1-span,x));
  const key=(x,start=0,end=0)=>({start,end,view:[clamp(x),0,span,1],reason:end?'follow':'arrow'});
  if(hi-lo<=span*.96)return [key((lo+hi-span)/2)];
  // If a single longer traverse starts and ends at rest, fit the move to
  // the observed departure and arrival. Do not drift through the final hold.
  if(hi-lo>span*1.4){
    const first=points[0],last=points.at(-1),dir=Math.sign(last.x-first.x);
    if(Math.abs(last.x-first.x)<hi-lo-span*.13||points.some((p,i)=>i&&
       (p.time-points[i-1].time>.25||(p.x-points[i-1].x)*dir<-.02*span)))return;
    const start=points.find(p=>Math.abs(p.x-first.x)>span*.01).time-.05;
    const end=points.findLast(p=>Math.abs(p.x-last.x)>span*.01).time+.05;
    if(start<.25||end>duration-.25||end-start<.7)return;
    for(const margin of [.24,.20,.16,.12]){
      const a=lo-span*margin,b=hi-span*(1-margin);
      const path=[key(dir>0?a:b),key(dir>0?b:a,start,end)];
      if(1.875*(b-a)/span/(end-start)>1.33)continue;
      if(points.every(p=>{
        const x=viewAt(path,p.time)[0];
        return p.x>=x+.035*span&&(p.right??p.x)<=x+.965*span;
      }))return path;
    }
    return;
  }
  const dir=points.find(p=>p.x===lo).time<points.find(p=>p.x===tip).time?1:-1;
  const a=dir>0?lo:tip,b=dir>0?tip:lo;
  const arrival=points.find(p=>Math.abs(p.x-b)<span*.055);
  const departure=points.findLast(p=>p.time<arrival.time&&Math.abs(p.x-a)<span*.09);
  if(!departure||arrival.time-departure.time>3)return;
  const middle=(departure.time+arrival.time)/2;
  for(const margin of [.072,.045,.02]){
    const left=lo-span*margin,right=hi-span*(1-margin);
    if(right<=left)continue;
    for(const d of [1.38,1.14,.96,.8]){
      const t=middle-d/2;
      if(t<0||t+d>duration||1.875*(right-left)/span/d>1.3)continue;
      const path=[key(dir>0?left:right),key(dir>0?right:left,t,t+d)];
      if(points.every(p=>{
        const x=viewAt(path,p.time)[0];
        return p.x>=x+.018*span&&(p.right??p.x)<=x+.982*span;
      }))return path;
    }
  }
}
