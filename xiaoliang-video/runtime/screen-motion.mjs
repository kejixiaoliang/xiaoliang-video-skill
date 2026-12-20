// Local, reduced-resolution RGB analysis. A pointer is not evidence of a click.
export function motionDetector(w,h){
  const size=w*h, mask=new Uint8Array(size),queue=new Int32Array(size);
  const diff=new Uint8Array(size);
  let previous, last;
  function components(type){
    const list=[];
    for(let i=0;i<size;i++){
      if(mask[i]!==type)continue;
      let n=1,l=w,r=0,t=h,b=0,changed=0,top=0,sx=0,sy=0;
      queue[0]=i; mask[i]=0;
      for(let k=0;k<n;k++){
        const j=queue[k],x=j%w,y=(j/w)|0;
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
        sx+=x;sy+=y;changed+=diff[j];
        if(y===t)top++;
        for(const a of [j-w,j+w,x?j-1:-1,x<w-1?j+1:-1]){
          if(mask[a]===type){mask[a]=0;queue[n++]=a}
        }
      }
      const dx=r-l+1,dy=b-t+1,fill=n/(dx*dy);
      if(dx<4||dy<6||dy>h*.18||dx>w*.1||dy/dx<.82||dy/dx>2.35||fill<.24||fill>.84)continue;
      // A cursor tip is narrower than its centre. Reject rectangular UI, text and spinners.
      const tipX=queue[0]%w;
      const arrow=top<=Math.max(3,dx*.29)&&tipX-l<.35*dx&&sy/n-t>dy*.41&&sx/n-l<dx*.58;
      if(type!==1&&!arrow)continue;
      let border=0,good=0;
      for(let k=0;k<n;k++){
        const j=queue[k],x=j%w;
        for(const q of [j-w,j+w,x?j-1:-1,x<w-1?j+1:-1]){
          if(q<0||q>=size)continue;
          const v=frame[3*q+1];
          if(type===3?v>85:v<154){border++;if(type===3?v>146:v<100)good++}
        }
      }
      if(border<dy*.55||good<border*.38)continue;
      const near=last&&Math.hypot(last.x*w-tipX,last.y*h-t)<dy*.8;
      if(type!==1&&changed<n*.16&&!near)continue;
      const score=(type===1?5:1)+(arrow?1:0)+Math.min(1,changed/n)+Math.min(dy/18,1)+(near ? .4 : 0);
      list.push({x:tipX/w,y:t/h,score,kind:type===1?'highlight':'arrow'});
    }
    return list;
  }
  let frame;
  return function sample(rgb){
    if(rgb.length!==size*3)throw Error('分析帧长度不匹配');
    frame=rgb;
    let count=0;
    const cols=32,rows=18,cells=new Uint32Array(cols*rows);
    for(let i=0;i<size;i++){
      const k=i*3,r=rgb[k],g=rgb[k+1],b=rgb[k+2];
      mask[i]=r>188&&g>183&&b<97&&Math.abs(r-g)<48?1:
        Math.min(r,g,b)>212?2:Math.max(r,g,b)<49?3:0;
      diff[i]=previous&&Math.max(Math.abs(r-previous[k]),Math.abs(g-previous[k+1]),Math.abs(b-previous[k+2]))>34?1:0;
      if(diff[i]){
        count++;
        cells[Math.floor((i%w)*cols/w)+cols*Math.floor(Math.floor(i/w)*rows/h)]++;
      }
    }
    const candidates=[...components(1),...components(2),...components(3)].sort((a,b)=>b.score-a.score);
    previous=Buffer.from(rgb);
    const active=count/size;
    const first=candidates[0];
    if(first&&(first.kind==='highlight'||(active<.12&&first.score>=3.08))){
      last=first;
      return {kind:first.kind,x:first.x,y:first.y,active};
    }
    last=null;
    // Only consider spatially concentrated changes. A scroll or playing video
    // should not turn the entire screen into a high-confidence target.
    if(active>.00018&&active<.064){
      const peak=cells.indexOf(Math.max(...cells));
      let sx=0,sy=0,total=0;
      cells.forEach((v,i)=>{
        if(Math.abs(i%cols-peak%cols)>2||Math.abs(Math.floor(i/cols)-Math.floor(peak/cols))>2)return;
        sx+=v*(i%cols+.5);sy+=v*(Math.floor(i/cols)+.5);total+=v;
      });
      if(total>=.58*count)return {kind:'change',x:sx/total/cols,y:sy/total/rows,active};
    }
    return {kind:'none',active};
  };
}
