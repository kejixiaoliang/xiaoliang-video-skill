import {art} from './visual-art.mjs';
import {drawScene} from './diagram-scenes.mjs';
import {inspect,hostState,layout} from './visual-plan.mjs';
import {portraitHits,portraitViews} from './portrait-safety.mjs';

// Same source clock through the full-frame / window handoff.
// Pass a decoded frame that already matches the target canvas.
export function talkFrame(canvas,plan,t,{image,focus,face=[],avoid=[],size=1,font,paint}={}){
  const {width:w,height:h}=canvas;
  if(!((w===1080&&h===1920)||(w===1920&&h===1080)))throw Error('画布需为 1080×1920 或 1920×1080');
  if(!Number.isFinite(t)||t<0||t>=plan.duration)throw Error('时间越界');
  const ctx=canvas.getContext('2d');
  const a=art(ctx,font);
  const {stage,pip,sticker,caption}=layout(w,h,{face,avoid,size});
  const frame=[0,0,w,h],boxes=[],flags=[];
  const state=hostState(plan.cuts,t,frame,pip,focus??frame);
  const visible=plan.beats.find(b=>t>=b.start&&t<b.end);
  const current=plan.beats.findLast(b=>t>=b.start)??plan.beats[0];
  const beat=state.small>0&&current.role==='host'?
    plan.beats.findLast(b=>b.start<t&&b.role!=='host')??current:current;
  const label=beat.label??beat.keyword;
  const age=t-beat.at;
  if(state.weight>0){
    if(!image||image.width!==w||image.height!==h)throw Error('需要与画布匹配的真人源帧');
    if(state.small>0&&(!focus||focus[0]<0||focus[1]<0||focus[0]+focus[2]>w||focus[1]+focus[3]>h))
      throw Error('请先标出人物头肩区域');
  }
  a.paper();
  if(state.small>0){
    const [x,y,width,height]=stage;
    const scale=Math.min(width/910,height/910);
    ctx.save();
    ctx.globalAlpha=Math.max(0,(state.small-.65)/.35);
    a.at(x+width/2,y+height/2,scale,0,()=>{
      if(beat.title)a.text(beat.title,0,-376,75,805);
      a.at(0,beat.title?62:0,1,0,()=>{
        if(age<0)return;
        if(paint)paint(ctx,beat,age);
        else if(beat.scene)drawScene(ctx,beat.scene,age,font);
        else throw Error('第 '+beat.cue+' 条缺少绑定图解，请填 scene 或传入 paint');
      });
    });
    ctx.restore();
    boxes.push({id:'diagram',box:stage});
    if(state.small===1&&state.weight===1&&pip)boxes.push({id:'presenter',box:pip});
    if(!pip&&beat.role==='inset')flags.push('noRoom');
  }
  a.presenter(image,state);
  if(!state.small&&visible===beat&&label&&beat.sticker!==false&&age>=0){
    if(!face.length||!sticker)flags.push('noSafeSticker');
    else{
      a.sticker(sticker,label,beat.icon??beat.kind,age,beat.end-t,beat.style);
      boxes.push({id:'sticker',box:sticker});
    }
  }
  if(visible&&visible.caption){
    const box=a.subtitle(visible.caption,caption);
    boxes.push({id:'subtitle',box});
  }
  // Overlap of the full-frame presenter with the stage is intentional while shrinking.
  const avoids=state.small===0?[...face,...avoid]:avoid;
  for(const [i,b] of avoids.entries()){
    for(const pair of inspect([...boxes,{id:'reserve'+i,box:b}],w,h,24))
      if(pair.includes('reserve'+i))flags.push(pair.join('/'));
  }
  flags.push(...inspect(boxes,w,h,24).map(p=>p.join('/')));
  const result={boxes,flags,small:state.small,transition:state.small>0&&state.small<1};
  if(h>w){
    const regions=boxes.map(b=>{
      if(b.id!=='presenter')return b;
      const [x,y,w,h]=b.box;
      return {...b,kind:'frame',box:[x-4,y-4,w+18,h+18]};
    });
    if(!state.small)face.forEach((box,i)=>regions.push({id:'face'+i,box}));
    result.portrait=portraitHits(portraitViews(w,h),regions);
    for(const hit of result.portrait)flags.push([hit.id,hit.view,hit.control??hit.issue].join('/'));
  }
  return result;
}
