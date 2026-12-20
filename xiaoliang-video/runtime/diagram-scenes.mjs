import {art,colors} from './visual-art.mjs';
import {impact,ease} from './visual-plan.mjs';

// Draw inside an 860 x 640 stage centered on the current origin.
export function drawScene(c,scene,t,font){
  if(!(t>=0))return;
  const {ink,mint,lilac,pink,sky,gold,white,cream,blue,green}=colors;
  const {at,box,dot,line,text,check,spark,glass,bot,folder,pointer,wheel,ratio,bolt}=art(c,font);
  const motion=Math.sin(t*3.3);
  function window(x,y,w,h,color=white){
    box(x,y,w,h,38,color,7,13);
    line([[x+3,y+68],[x+w-3,y+68]],6);
    [pink,gold,mint].forEach((a,i)=>dot(x+35+35*i,y+34,10,a,4));
    line([[x+w-80,y+34],[x+w-36,y+34]],6);
  }
  function card(x,y,col,icon,s=1){
    at(x,y,s,0,()=>{
      box(-88,-92,176,184,26,col,6,7);
      if(icon===0){
        box(-52,-49,104,100,11,white,5);
        dot(-20,-20,12,gold,4);
        line([[-49,37],[0,2],[13,16],[48,-18]],6);
      }
      if(icon===1){
        for(const j of [-1,0,1]){
          line([[-53,j*34],[53,j*34]],7);dot(j*27,j*34,13,white,5);
        }
      }
      if(icon===2)for(let i=0;i<3;i++)box(-52+i*40,20-i*31,25,34+i*31,6,[pink,white,gold][i],5);
      if(icon===3)bolt(0,0,.72);
    });
  }
  switch(scene.kind){
    case 'symbol':{
      const {icon,label}=scene;
      if(!label||!['remove','add','search','check','read','result'].includes(icon))throw Error('请绑定图标和关键字');
      const fill=icon==='remove'?pink:icon==='search'?sky:mint;
      art(c,font).sticker([-428,-210,856,420],label,icon,t,1,{fill});
      break;
    }
    case 'ratio':return ratio(scene.value,t);
    case 'read':{
      const feed=ease(t,.65,.65),scan=ease(t,1.35,.85);
      at(0,49,impact(t),0,()=>{
        box(-319,-130,638,327,55,mint,8,15);
        box(-276,-90,552,80,28,ink,0);
        box(-275,19,550,140,22,white,6);
        for(let i=0;i<10;i++)box(-246+50*i,53,30,72,8,scan*10>i?blue:cream,4);
        bot(0,-209,.96,t);
      });
      at(-230+230*feed,-183+193*feed,impact(t-.12)*(1-.96*feed),-.16+feed*.16,()=>folder(0,0,1.23));
      if(feed===1)line([[-229,-1],[229,-1]],10,green);
      if(scan>.8)spark(282,-141,impact(t-2.07),gold);
      break;
    }
    case 'modules':{
      const {remove,add,finish}=scene;
      if(![remove,add,finish].every(Number.isFinite)||remove<0||add<=remove||finish<=add)throw Error('需要依次发生的移除、装入和完成时点');
      const out=ease(t,remove,.43),enter=ease(t,add,.48),ready=ease(t,finish,.52);
      const swap=scene.replace===true;
      at(0,15,impact(t),0,()=>{
        window(-380,-249,760,478,white);
        box(-341,-150,682,338,28,ready>.5?mint:cream,5);
        for(let i=0;i<3;i++){
          const x=(i-1)*217;
          c.save();c.setLineDash([14,12]);box(x-88,-81,176,184,26,null,4,0,'#817D75');c.restore();
          if(i!==1)card(x,11,[sky,pink,lilac][i],i,impact(t-.1*i));
        }
        if(out<1)at(-30*out,11+216*out,1-out,.55*out,()=>card(0,0,pink,1));
        if(enter>0)at(30*(1-enter),11-232*(1-enter),impact(t-add),-.13*(1-enter),()=>card(0,0,gold,swap?3:1));
        const press=ease(t,remove-.53,.38);
        if(t<remove+.25)pointer(184-156*press,170-133*press,impact(t-.04)*(1-ease(t,remove,.25)));
        if(enter>.95)spark(99,-87,1.02*impact(t-add-.45)*(1-ease(t,add+.9,.3)),gold);
        if(ready>0)at(300,-200,impact(t-finish),.09,()=>{dot(0,0,76,mint,7);check(0,0,1.05)});
      });
      break;
    }
    case 'search':{
      const choose=ease(t,scene.choose??1.35,.42);
      at(0,0,impact(t),0,()=>{
        window(-354,-282,708,559);
        for(let i=0;i<3;i++){
          const y=-130+i*143;
          at(0,y,impact(t-.09*i),0,()=>{
            box(-309,-55,618,110,21,i===1&&choose>.45?mint:cream,5);
            folder(-235,3,.48,[sky,gold,pink][i]);
            line([[-145,-14],[30+55*i,-14]],12);
            line([[-145,14],[-37+i*37,14]],8,'#9A9388');
            if(i===1&&choose>.45)check(221,0,.83);
          });
        }
      });
      const slide=ease(t,.26,.55);
      glass(87+100*slide,-140+154*slide,1.36*impact(t)*(1-choose),-.17+slide*.1);
      if(choose>.8)spark(311,-83,1.1*choose,gold,0);
      break;
    }
    case 'attach':{
      const lock=ease(t,scene.lock??.85,.52);
      at(0,129,impact(t),0,()=>{
        box(-361,-87,722,224,35,mint,8,12);
        box(-155,-110,310,76,18,white,6,6);
        box(-132,-90,264,33,12,ink,0);
        for(let i=0;i<9;i++)line([[-293+i*36,42],[-309+i*36,78]],8);
        dot(246,48,38,lock>.96?gold:white,7);
        if(lock>.96)check(246,48,.6);
      });
      at(0,-175+145*lock,impact(t-.08),-.06*(1-lock),()=>{
        box(-100,54,200,36,9,gold,6);box(-137,-88,274,153,24,lilac,7,9);
        bolt(0,-7,.62);
      });
      if(lock>.95)for(const x of [-1,1])spark(x*215,-43,1.05*impact(t-(scene.lock??.85)-.46),gold,.22*x);
      break;
    }
    case 'wheel':{
      const turn=ease(t,.1,1.18),finish=ease(t,scene.finish??1.7,.45);
      const x=-180+180*turn;
      line([[-356,215],[357,215]],8);
      wheel(x,10,2.03*impact(t),turn*1.8+finish*.58);
      if(finish>0)at(175,-126,impact(t-(scene.finish??1.7)),.14,()=>{
        dot(0,0,85,mint,7);check(0,0,1.25);
      });
      if(turn>.95)spark(-227,-158,.96+.12*motion,gold,.15);
      break;
    }
    case 'flow':
    case 'compare':{
      const {items}=scene;
      if(!Array.isArray(items)||items.length<2||items.length>3)throw Error('需要两到三个带标签的步骤');
      for(const [i,{at:start,label}] of items.entries()){
        if(!label||!Number.isFinite(start)||start<0||(i&&start<=items[i-1].at))throw Error('步骤顺序错误');
        const y=(i-(items.length-1)/2)*183;
        at(0,y,impact(t-start),0,()=>{
          box(-340,-70,680,140,34,[sky,gold,mint][i],7,10);
          dot(-257,0,43,white,6);text(String(i+1),-257,0,52,67);
          text(label,54,0,58,488);
        });
      }
      break;
    }
    default:throw Error('未指定可用图解 '+scene.kind);
  }
}
