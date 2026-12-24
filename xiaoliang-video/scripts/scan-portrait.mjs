// Stream every decoded frame at a fixed analysis width. Never store media or OCR text.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {portraitViews} from '../runtime/portrait-safety.mjs';

const W=360;
// A straight contrast edge with two inward returns is stronger evidence than a busy margin.
function border(p,w,h,limit,right){
  const sign=right?-1:1;
  const radius=Math.round(w*.05),reach=Math.round(w*.19);
  function corner(x,y,down){
    for(let row=Math.max(2,y-radius);row<Math.min(h-2,y+radius);row++){
      let run=0;
      for(let j=1;j<=reach;j++){
        const i=row*w+x+j*sign;
        if(Math.abs(p[i]-p[i-2*w*down])>60){
          if(++run>=reach*.62)return true;
        }else run=0;
      }
    }
    return false;
  }
  for(let z=2;z<limit;z++){
    const x=right?w-1-z:z;
    let start=0;
    for(let y=0;y<=h;y++){
      const i=y*w+x;
      if(y<h&&Math.abs(p[i]-p[i-2*sign])>60)continue;
      if(y-start>=h*.09&&corner(x,start,1)&&corner(x,y-1,-1))return z;
      start=y+1;
    }
  }
  return null;
}

// Several changes in both directions can indicate glyphs, but also detailed scenery.
function detail(p,[x,y,w,h]){
  let busy=0;
  for(let j=y+1;j<y+h;j++){
    let corners=0;
    for(let i=j*W+x+1;i<j*W+x+w;i++){
      if(Math.abs(p[i]-p[i-1])>48&&Math.abs(p[i]-p[i-W])>36)corners++;
    }
    if(corners>=2)busy++;
  }
  return busy;
}

export function detector(width,height,overlays){
  const H=Math.round(W*height/width);
  if(H>4096)throw Error('分析画幅过长，请核对竖屏尺寸');
  const views=portraitViews(W,H,overlays);
  const limit=Math.max(...views.map(v=>v.visible[0]));
  const zones=views.flatMap(v=>{
    const [x,y,w,h]=v.visible;
    const areas=x>.01?[['left',0,0,x,H],['right',x+w,0,x,H]]:
      [['top',0,0,W,y],['bottom',0,y+h,W,y]];
    return [...areas,...v.controls.map(c=>[c.id,...c.box])].map(([key,l,t,a,b],i)=>({
      view:v.id,issue:i<2?'crop-detail':'overlay-detail',key,
      box:[Math.floor(l),Math.floor(t),Math.min(W,Math.ceil(l+a))-Math.floor(l),Math.min(H,Math.ceil(t+b))-Math.floor(t)]
    }));
  });
  const stats=new Map();
  let count=0,both=0,streak=0;
  function hit(issue,view,key,value){
    const code=JSON.stringify([issue,view,key]);
    const stat=stats.get(code)??{issue,view,key,frames:0,first:count,peak:count,max:0};
    stat.frames++;stat.last=count;
    if(value>stat.max){stat.peak=count;stat.max=value}
    stats.set(code,stat);
  }
  function push(p){
    if(p.length!==W*H)throw Error('竖屏分析帧不完整');
    const left=border(p,W,H,limit,false),right=border(p,W,H,limit,true);
    streak=left!==null&&right!==null?streak+1:0;
    both=Math.max(both,streak);
    for(const {id,visible:[margin]} of views){
      for(const [key,z] of [['left',left],['right',right]]){
        if(z!==null&&z<margin)hit('border-crop',id,key,Math.ceil((margin-z)*width/W));
      }
    }
    for(const {key,issue,view,box} of zones){
      const score=detail(p,box);
      if(score>=3)hit(issue,view,key,score);
    }
    count++;
  }
  return {width:W,height:H,push,result:()=>({frames:count,analysis:[W,H],pairedRun:both,signals:[...stats.values()]})};
}

export async function scanPortrait(ffmpeg,file,stream,overlays){
  const {width,height,frames,fps}=stream;
  const scan=detector(width,height,overlays);
  const buf=Buffer.alloc(scan.width*scan.height);
  const child=spawn(ffmpeg,['-v','error','-nostdin','-xerror','-threads','4','-i',file,'-map','0:v:0','-an','-filter_threads','2',
    '-vf','scale='+scan.width+':'+scan.height+':flags=area,format=gray','-fps_mode','passthrough',
    '-f','rawvideo','pipe:1'],{windowsHide:true,stdio:['ignore','pipe','inherit']});
  const done=once(child,'close');
  let pos=0;
  for await(const chunk of child.stdout){
    for(let i=0;i<chunk.length;){
      const n=chunk.copy(buf,pos,i,i+buf.length-pos);
      pos+=n;i+=n;
      if(pos===buf.length){scan.push(buf);pos=0}
    }
  }
  const result=scan.result();
  if((await done)[0]!==0||pos||result.frames!==frames)throw Error('竖屏扫描与解码帧数不一致');
  for(const s of result.signals)s.approxSeconds=+(s.peak/fps).toFixed(3);
  return {...result,pairedRisk:result.pairedRun>=Math.max(2,Math.ceil(fps*.2))};
}
