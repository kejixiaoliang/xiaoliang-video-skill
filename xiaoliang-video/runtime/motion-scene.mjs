import { ASPECTS, preset, templateById } from './motion-kit.mjs';

import profile from '../assets/memphis-ui-v1/style_profile.json' with { type: 'json' };
const c=profile.colors;
const palette={...c,paper:c.ivory,sheet:c.white,cyan:c.turquoise,shadow:c.ink};
const alphaLayers = new WeakMap();
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a,b,t) => a + (b-a)*t;
const ease = value => { const t = clamp(value); return t*t*(3-2*t); };
const step = (time,start,span) => ease((time-start)/Math.max(.01,span));
const box = (x,y,w,h) => ({x,y,w,h});
const inset = (r,p) => box(r.x+p,r.y+p,r.w-p*2,r.h-p*2);
const mixBox = (a,b,t) => box(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.w,b.w,t),mix(a.h,b.h,t));

function round(c,r,radius,fill,stroke=null) {
  c.beginPath(); c.roundRect(r.x,r.y,r.w,r.h,Math.min(radius,r.w/2,r.h/2));
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=1.6; c.stroke(); }
}
function stroke(c,points,color,width=2) {
  c.beginPath(); c.moveTo(...points[0]); for(const point of points.slice(1)) c.lineTo(...point);
  c.lineWidth=width; c.lineCap='round'; c.lineJoin='round'; c.strokeStyle=color; c.stroke();
}
function dot(c,x,y,r,fill) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
}
function imageSize(media) {
  return [media?.videoWidth || media?.naturalWidth || media?.width, media?.videoHeight || media?.naturalHeight || media?.height];
}
function mediaFit(c,media,r,cover,fx=.5,fy=.5,zoom=1) {
  const [w,h]=imageSize(media);
  if (!w || !h || (typeof media.readyState==='number' && media.readyState<2)) return false;
  if (cover) {
    const ratio = Math.max(r.w/w,r.h/h)*zoom;
    const sw = r.w/ratio, sh = r.h/ratio;
    c.drawImage(media,(w-sw)*fx,(h-sh)*fy,sw,sh,r.x,r.y,r.w,r.h);
  } else {
    const ratio = Math.min(r.w/w,r.h/h);
    c.drawImage(media,r.x+(r.w-w*ratio)*fx,r.y+(r.h-h*ratio)*fy,w*ratio,h*ratio);
  }
  return true;
}

function abstractScreen(c,r,p,variant=false) {
  c.save(); c.translate(r.x,r.y); c.scale(r.w/460,r.h/248);
  round(c,box(0,0,460,248),0,variant?p.sky:p.sheet);
  round(c,box(0,0,460,31),0,variant?p.blue:p.sky);
  [p.pink,p.yellow,p.cyan].forEach((color,index)=>dot(c,15+12*index,15,3.5,color));
  round(c,box(62,10,134,8),4,p.sheet);
  round(c,box(15,49,99,182),10,p.paper);
  for(let i=0;i<4;i++){
    round(c,box(26,66+i*31,73,21),5,i===0?p.sky:p.sheet);
    dot(c,35,76+i*31,3,i===0?p.blue:p.cyan);
    round(c,box(45,74+i*31,37-i*3,4),2,p.ink+'75');
  }
  round(c,box(128,49,315,127),11,variant?p.sheet:p.sky);
  const line = variant ? p.blue : p.cyan;
  for(let i=0;i<4;i++) stroke(c,[[144,69+i*24],[427,69+i*24]],p.ink+'18',1);
  stroke(c,[[146,144],[183,130],[223,137],[273,98],[314,104],[359,77],[420,90]],line,4);
  dot(c,359,77,5,p.blue);
  [p.mint,p.yellow,p.pink].forEach((color,i)=>{
    round(c,box(128+i*107,189,99,41),8,variant?color:p.paper);
    round(c,box(139+i*107,201,28,6),3,variant?p.ink:color);
    round(c,box(139+i*107,212,59,4),2,p.ink+'80');
  });
  c.restore();
}

function demoPerson(c,r,p) {
  c.save(); c.translate(r.x+r.w/2,r.y+r.h*.55);
  const scale=Math.min(r.w,r.h)/185; c.scale(scale,scale);
  c.beginPath(); c.moveTo(-73,92); c.quadraticCurveTo(-77,42,-31,23);
  c.lineTo(31,23); c.quadraticCurveTo(77,40,73,92); c.closePath(); c.fillStyle=p.blue; c.fill();
  round(c,box(-13,3,26,27),8,'#df9a72');
  dot(c,0,-22,37,'#efb889');
  c.beginPath(); c.moveTo(-39,-26); c.quadraticCurveTo(-46,-58,-20,-66); c.quadraticCurveTo(4,-82,32,-57);
  c.quadraticCurveTo(45,-52,37,-25); c.quadraticCurveTo(18,-29,14,-46); c.quadraticCurveTo(-8,-24,-39,-26);
  c.fillStyle=p.ink; c.fill();
  round(c,box(-30,-28,26,19),5,null,p.ink); round(c,box(4,-28,26,19),5,null,p.ink);
  stroke(c,[[-4,-21],[4,-21]],p.ink,2);
  dot(c,-16,-18,2.7,p.ink); dot(c,16,-18,2.7,p.ink);
  stroke(c,[[-8,2],[0,5],[9,1]],'#a96453',1.9);
  stroke(c,[[-22,43],[-16,70]],p.sky,2); stroke(c,[[23,43],[17,70]],p.sky,2);
  c.restore();
}

function stageBounds(w,h,portrait) {
  const width=w*(portrait?.86:.82), height=h*(portrait?.37:.76);
  return box((w-width)/2,(h-height)/2-h*(portrait?.055:.01),width,height);
}

function screen(c,r,p,asset,variant=false,zoom=1,fx=.5,fy=.5) {
  round(c,box(r.x+5,r.y+7,r.w,r.h),15,p.shadow);
  c.save();
  round(c,r,15,p.sheet); c.clip();
  if (asset) mediaFit(c,asset,inset(r,3),zoom>1,fx,fy,zoom) || abstractScreen(c,r,p,variant);
  else {
    c.translate(r.x + r.w*fx,r.y + r.h*fy); c.scale(zoom,zoom);
    c.translate(-r.x - r.w*fx,-r.y - r.h*fy);
    abstractScreen(c,r,p,variant);
  }
  c.restore();
  round(c,r,15,null,p.ink);
}

function anchorBox(w,h,portrait,anchor,fraction,shape) {
  const edge = Math.min(w,h)*.06, size=Math.min(w,h)*fraction;
  const width=shape==='rounded'?size*1.19:size;
  const height=shape==='arch'?size*1.13:size;
  const x=anchor.endsWith('left')?edge:w-edge-width;
  const bottom=portrait ? h*.16 : h*.105;
  const y=anchor.startsWith('bottom')?h-bottom-height:anchor.startsWith('center')?(h-height)/2:Math.max(edge,h*.09);
  return box(x,y,width,height);
}
function shapePath(c,r,shape,blend) {
  const radius = Math.min(r.w,r.h)*.50*blend;
  c.beginPath();
  if (shape==='arch') c.roundRect(r.x,r.y,r.w,r.h,[radius,radius,Math.min(radius,r.w*.16),Math.min(radius,r.w*.16)]);
  else c.roundRect(r.x,r.y,r.w,r.h,shape==='circle'?radius:Math.min(radius,r.w*.18));
}
function portraitWindow(c,r,p,asset,options,blend=1) {
  c.save(); shapePath(c,r,options.shape,blend); c.fillStyle=p.sky; c.fill(); c.clip();
  mediaFit(c,asset,r,true,options.subjectX,options.subjectY) || demoPerson(c,r,p);
  c.restore();
  if (blend>.04) {
    c.save(); c.globalAlpha=blend; shapePath(c,r,options.shape,blend);
    c.strokeStyle=p.sheet;c.lineWidth=4;c.stroke();c.strokeStyle=p.ink;c.lineWidth=1.45;c.stroke();c.restore();
  }
}
function maskedForeground(c,r,p,assets,options) {
  if (!assets.subject) { demoPerson(c,r,p); return; }
  const [sourceW,sourceH]=imageSize(assets.subject);
  if (!sourceW || !sourceH) return;
  if (!assets.matte || !imageSize(assets.matte)[0]) {
    mediaFit(c,assets.subject,r,false,options.subjectX,options.subjectY);
    return;
  }
  const fit=Math.min(Math.min(r.w,540)/sourceW,Math.min(r.h,540)/sourceH);
  const width=Math.max(1,Math.round(sourceW*fit)),height=Math.max(1,Math.round(sourceH*fit));
  let cached=alphaLayers.get(c.canvas);
  if (!cached || cached.layer.width!==width || cached.layer.height!==height) {
    const layer=new OffscreenCanvas(width,height), mask=new OffscreenCanvas(width,height);
    cached={layer,mask,foreground:layer.getContext('2d'),stencil:mask.getContext('2d',{willReadFrequently:true})};
    alphaLayers.set(c.canvas,cached);
  }
  const {layer,mask,foreground,stencil}=cached;
  foreground.globalCompositeOperation='source-over';
  foreground.clearRect(0,0,width,height);
  stencil.clearRect(0,0,width,height);
  const target=box(0,0,width,height);
  if (!mediaFit(foreground,assets.subject,target,true) || !mediaFit(stencil,assets.matte,target,true)) return;
  const pixels=stencil.getImageData(0,0,width,height);
  for(let i=0;i<pixels.data.length;i+=4) {
    const luminance=pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722;
    pixels.data[i+3]=Math.round(luminance*(pixels.data[i+3]/255));
  }
  stencil.putImageData(pixels,0,0);
  foreground.globalCompositeOperation='destination-in'; foreground.drawImage(mask,0,0);
  mediaFit(c,layer,r,false,options.subjectX,options.subjectY);
}

function personComposition(scene) {
  const {c,w,h,portrait,p,a,o,t,id}=scene;
  const stage=stageBounds(w,h,portrait);
  const shape = id==='portrait-cutout' ? 'arch' : o.shape;
  const target=anchorBox(w,h,portrait,o.anchor,o.size,shape);
  if (id==='mask-switch') {
    screen(c,stage,p,a.main);
    const progress=step(t,.39,o.transition);
    const amount=o.direction==='from-window'?1-progress:progress;
    portraitWindow(c,mixBox(box(0,0,w,h),target,amount),p,a.subject,o,amount);
    return;
  }
  screen(c,stage,p,a.main);
  const progress=step(t,.26,o.transition); if (!progress) return;
  const moved=box(target.x,target.y+(1-progress)*24,target.w,target.h);
  c.save(); c.globalAlpha=progress;
  if (id==='portrait-cutout') maskedForeground(c,moved,p,a,o);
  else portraitWindow(c,moved,p,a.subject,o);
  c.restore();
}

function splitComposition({c,w,h,portrait,p,a,o,t}) {
  const amount=step(t,.19,o.transition);
  const lead=o.layout==='lead';
  const personH=h*mix(.76,.35,amount);
  const personW=w*mix(.72,.37,amount);
  const inner=portrait
    ? box(w*.07,lead?h*.09:h*.84-personH,w*.86,personH)
    : box(lead?w*.06:w*.94-personW,h*.14,personW,h*.71);
  const main=portrait
    ? box(w*.07,lead?h*.1+personH:h*.09,w*.86,h*.39)
    : box(lead?w*.075+personW:w*.06,h*.19,w*.49,h*.62);
  if(amount>.02) { c.save(); c.globalAlpha=amount; screen(c,main,p,a.main); c.restore(); }
  portraitWindow(c,inner,p,a.subject,{...o,shape:'rounded'});
  if (amount>.95) {
    const x=portrait?w*.5:lead?inner.x+inner.w+4:inner.x-4, y=portrait?lead?main.y-5:inner.y-5:h*.50;
    dot(c,x,y,4,p.blue);
  }
}
function screenFocus({c,w,h,portrait,p,a,o,t}) {
  const r=stageBounds(w,h,portrait);
  const amount=step(t,.38,o.transition)*(1-step(t,o.duration-.63,o.transition*.63));
  screen(c,r,p,a.main,false,mix(1,o.zoom,amount),o.focusX,o.focusY);
  if (amount>.05) {
    const x=r.x+r.w*o.focusX,y=r.y+r.h*o.focusY;
    c.save(); c.globalAlpha=amount; c.beginPath(); c.rect(r.x,r.y,r.w,r.h);c.clip();
    const focus=box(x-r.w*.12,y-r.h*.14,r.w*.24,r.h*.28);
    round(c,focus,7,p.cyan+'2c',p.blue);
    dot(c,x,y,5,p.cyan);c.restore();
  }
}
function comparison({c,w,h,portrait,p,a,o,t}) {
  const r=stageBounds(w,h,portrait);
  const progress=step(t,.58,o.transition);
  const vertical=o.axis==='vertical'||(o.axis==='auto'&&portrait);
  screen(c,r,p,a.main);
  if(progress<=0) return;
  c.save(); c.beginPath(); c.rect(r.x,r.y,vertical?r.w:r.w*progress,vertical?r.h*progress:r.h); c.clip();
  screen(c,r,p,a.second,true);c.restore();
  if(progress<.999) {
    const x=r.x+r.w*(vertical?.5:progress), y=r.y+r.h*(vertical?progress:.5);
    stroke(c,vertical?[[r.x,y],[r.x+r.w,y]]:[[x,r.y],[x,r.y+r.h]],p.blue,3);
    dot(c,x,y,10,p.sheet);dot(c,x,y,4,p.blue);
  }
}

function icon(c,x,y,p,type,m=1) {
  c.save();c.translate(x,y);c.scale(m,m);
  if(type===0) {
    round(c,box(-23,-17,46,34),6,null,p.ink);
    c.beginPath();c.moveTo(-4,-8);c.lineTo(10,0);c.lineTo(-4,8);c.closePath();c.fillStyle=p.blue;c.fill();
  } else {
    for(let i=0;i<5;i++){const tall=[7,12,17,12,7][i];stroke(c,[[-16+i*8,-tall],[-16+i*8,tall]],p.ink,2.4);}
  }
  c.restore();
}
function flow({c,w,h,portrait,p,o,t}) {
  const endX=w*(portrait?.5:.67),endY=h*(portrait?.58:.49);
  const targets=[{x:w*(portrait?.26:.17),y:h*(portrait?.31:.31)},{x:w*(portrait?.74:.28),y:h*(portrait?.31:.66)}];
  const size=portrait?110:112, end=box(endX-size*1.45,endY-size*.73,size*2.9,size*1.46);
  const parts=targets.map((_,ix)=>step(t,.4+ix*.72,o.transition));
  for (const target of targets) {
    c.beginPath();c.moveTo(target.x,target.y);c.quadraticCurveTo(target.x,endY,endX,endY);
    c.strokeStyle=p.cyan;c.lineWidth=2;c.stroke();
  }
  round(c,box(end.x+7,end.y+9,end.w,end.h),15,p.shadow);round(c,end,15,p.blue,p.ink);
  round(c,inset(end,12),9,p.sheet);
  for (const [index,progress] of parts.entries()) {
    round(c,box(end.x+29,end.y+43+index*47,end.w-58,35),7,progress>.94?index?p.mint:p.sky:p.paper);
    if(progress>.94) icon(c,end.x+52,end.y+60+index*47,p,index,.48);
    const position=targets[index];
    if(progress<1) {
      const x=mix(position.x,endX,progress),y=mix(position.y,endY,progress),s=size*(1-.54*progress);
      c.save();c.globalAlpha=1-clamp((progress-.83)/.17);
      round(c,box(x-s*.5,y-s*.37,s,s*.74),10,index?p.mint:p.sky,p.ink);
      icon(c,x,y,p,index,s/size);c.restore();
    }
  }
  if(parts.every(x=>x>.96)) {
    dot(c,end.x+end.w-29,end.y+24,9,p.cyan);
    stroke(c,[[end.x+end.w-33,end.y+24],[end.x+end.w-30,end.y+27],[end.x+end.w-25,end.y+21]],p.ink,1.5);
  }
}
function opener({c,w,h,portrait,p,a,o,t}) {
  const amount=step(t,.06,o.transition);
  const stage=stageBounds(w,h,portrait);
  const short=Math.min(w,h);
  c.save();
  dot(c,w*(portrait?.89:.82),h*.27,short*.18*amount,p.pink);
  round(c,box(w*.08,h*.64+21*(1-amount),short*.28,short*.19),14,p.yellow);
  for(let i=0;i<6;i++) stroke(c,[[w*.08+i*8,h*.28],[w*.13+i*8,h*.2]],p.blue+'95',1.3);
  c.translate((1-amount)*-42,(1-amount)*22);c.globalAlpha=Math.max(.10,amount);
  screen(c,stage,p,a.main,true);
  c.restore();
  if(o.title) {
    c.fillStyle=p.ink;c.font='750 '+(portrait?31:29)+'px "Microsoft YaHei UI",sans-serif';
    c.fillText(o.title,w*.085,portrait?h*.76:h*.89,w*.82);
  }
}

function demoMaterial(c,r,p,kind='terminal') {
  c.save();c.translate(r.x,r.y);c.scale(r.w/460,r.h/248);
  round(c,box(0,0,460,248),11,kind==='terminal'?p.ink:p.sheet);
  if (kind==='terminal') {
    round(c,box(0,0,460,27),5,'#2a3c62');
    [p.pink,p.yellow,p.cyan].forEach((color,i)=>dot(c,14+i*12,14,3,color));
    for(let i=0;i<5;i++){
      stroke(c,[[24,57+i*34],[35,63+i*34],[24,70+i*34]],p.cyan,2);
      round(c,box(47,59+i*34,97+(i*37)%161,7),3,i===3?p.cyan:i%2?p.mint:p.sky);
      round(c,box(154+(i*37)%161,59+i*34,38,7),3,p.yellow);
    }
  } else if (kind==='media') {
    round(c,box(12,12,436,224),9,p.sky);
    dot(c,337,69,28,p.yellow);
    c.beginPath();c.moveTo(14,217);c.lineTo(167,67);c.lineTo(252,149);c.lineTo(314,112);c.lineTo(448,198);c.lineTo(448,235);c.lineTo(14,235);c.closePath();
    c.fillStyle=p.blue;c.fill();
    c.beginPath();c.moveTo(14,228);c.lineTo(157,161);c.lineTo(230,200);c.lineTo(340,135);c.lineTo(448,193);c.lineTo(448,236);c.lineTo(14,236);c.closePath();
    c.fillStyle=p.mint;c.fill();
  } else if (kind==='document') {
    round(c,box(16,17,428,216),12,p.sheet,p.ink);
    round(c,box(44,37,172,14),5,p.ink);
    round(c,box(44,62,100,6),3,p.blue);
    for(let i=0;i<4;i++){
      round(c,box(44,92+i*24,162-i*9,4),2,p.ink+'88');
      round(c,box(232,87+i*27,170,16),5,i%2?p.paper:p.sky);
    }
    round(c,box(44,194,119,16),5,p.mint);
  } else if (kind==='tiles') {
    round(c,box(19,29,422,184),12,p.sky);
    [p.blue,p.yellow,p.mint,p.pink].forEach((color,i)=>{
      round(c,box(38+i%2*205,46+Math.floor(i/2)*80,178,61),8,color);
      stroke(c,[[58+i%2*205,75+Math.floor(i/2)*80],[80+i%2*205,75+Math.floor(i/2)*80]],i===0?p.sheet:p.ink,3);
    });
  } else abstractScreen(c,box(0,0,460,248),p);
  c.restore();
}
function material(c,r,p,asset,kind='terminal') {
  round(c,box(r.x+4,r.y+6,r.w,r.h),11,p.shadow);
  c.save();round(c,r,11,p.sheet);c.clip();
  if (!mediaFit(c,asset,inset(r,2),false)) demoMaterial(c,r,p,kind);
  c.restore();round(c,r,11,null,p.ink);
}

function clickLoupe({c,w,h,portrait,p,a,o,t}) {
  const r=stageBounds(w,h,portrait);
  const amount=step(t,.42,o.transition);
  material(c,r,p,a.main);
  if (amount<=0) return;
  const fx=r.x+r.w*o.focusX,fy=r.y+r.h*o.focusY;
  const radius=Math.min(r.w,r.h)*.24*mix(.4,1,amount);
  const x=w*(portrait?.67:.77),y=h*(portrait?.54:.69);
  c.save();c.globalAlpha=amount;
  stroke(c,[[fx,fy],[x-10,y-6]],p.blue,2);
  dot(c,fx,fy,6,p.cyan);
  c.save();dot(c,x,y,radius,p.sheet);c.clip();
  const crop=box(x-radius,y-radius,radius*2,radius*2);
  if (!mediaFit(c,a.main,crop,true,o.focusX,o.focusY,o.zoom)) {
    c.translate(x-fx*o.zoom,y-fy*o.zoom);c.scale(o.zoom,o.zoom);
    demoMaterial(c,r,p,'terminal');
  }
  c.restore();
  c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.strokeStyle=p.cyan;c.lineWidth=5;c.stroke();c.restore();
}
function guidedSteps({c,w,h,portrait,p,a,o,t}) {
  const r=stageBounds(w,h,portrait);
  const pace=o.duration/3;
  const index=Math.min(2,Math.floor(t/pace));
  const current=[a.main,a.second,a.third], kinds=['terminal','tiles','media'];
  material(c,r,p,current[Math.max(0,index-1)],kinds[Math.max(0,index-1)]);
  if (index>0) {
    const reveal=step(t,index*pace,Math.min(o.transition,pace*.75));
    c.save();c.beginPath();c.rect(r.x,r.y,r.w*reveal,r.h);c.clip();material(c,r,p,current[index],kinds[index]);c.restore();
  }
  const y=r.y+r.h+33;
  stroke(c,[[w*.40,y],[w*.60,y]],p.cyan,1.5);
  for(let i=0;i<3;i++) dot(c,w*(.40+i*.10),y,i===index?7:4,i<=index?p.blue:p.sky);
}
function evidenceCard({c,w,h,portrait,p,a,o,t}) {
  const r=stageBounds(w,h,portrait);
  const amount=step(t,.18,o.transition);
  const opening=mixBox(box(r.x+r.w*.08,r.y+r.h*.34,r.w*.84,r.h*.32),r,amount);
  const rim=inset(opening,-9);
  round(c,rim,15,p.sky);
  material(c,opening,p,a.main,'document');
  if(amount>.95) {
    stroke(c,[[rim.x,rim.y+22],[rim.x,rim.y],[rim.x+26,rim.y]],p.blue,3);
    stroke(c,[[rim.x+rim.w-26,rim.y+rim.h],[rim.x+rim.w,rim.y+rim.h],[rim.x+rim.w,rim.y+rim.h-22]],p.blue,3);
  }
}
function dualProof({c,w,h,portrait,p,a,o,t}) {
  const left=portrait?box(w*.1,h*.10,w*.80,h*.31):box(w*.065,h*.23,w*.418,h*.55);
  const right=portrait?box(w*.1,h*.45,w*.80,h*.31):box(w*.517,h*.23,w*.418,h*.55);
  material(c,left,p,a.main,'media');
  const progress=step(t,.45,o.transition);
  if (progress) {
    c.save();c.globalAlpha=progress;c.translate((1-progress)*30,0);
    material(c,right,p,a.second,'document');c.restore();
  }
  const x=w*.5,y=portrait?h*.43:h*.49;
  dot(c,x,y,11,p.sky);
  stroke(c,[[x-4,y],[x+4,y],[x+1,y-3]],p.blue,2);
}
function opinionFork({c,w,h,portrait,p,o,t}) {
  const origin=portrait?[w*.5,h*.24]:[w*.19,h*.5];
  const a=portrait?[w*.24,h*.64]:[w*.75,h*.29],b=portrait?[w*.76,h*.64]:[w*.75,h*.71];
  const elbow=portrait?[w*.5,h*.41]:[w*.43,h*.5];
  for(const [index,target] of [a,b].entries()){
    const amount=step(t,.31+index*.24,o.transition);
    c.save();c.globalAlpha=.21+.79*amount;stroke(c,[origin,elbow,target],index?p.pink:p.blue,index?4:5);c.restore();
    const from=amount<.45?origin:elbow,to=amount<.45?elbow:target,f=amount<.45?amount/.45:(amount-.45)/.55;
    dot(c,mix(from[0],to[0],f),mix(from[1],to[1],f),7,index?p.pink:p.cyan);
    if(amount>.91){
      round(c,box(target[0]-59,target[1]-40,118,80),12,index?p.pink:p.sky,p.ink);
      const x=target[0],y=target[1];
      if(index)stroke(c,[[x-20,y+13],[x-7,y],[x+7,y+8],[x+20,y-11]],p.ink,3);
      else stroke(c,[[x-18,y],[x-7,y+10],[x+19,y-13]],p.blue,4);
    }
  }
  round(c,box(origin[0]-27,origin[1]-25,54,50),12,p.blue);
  stroke(c,[[origin[0]-10,origin[1]],[origin[0]+10,origin[1]],[origin[0]+4,origin[1]-6]],p.sheet,2.5);
}
function dataBars({c,w,h,portrait,p,o,t}) {
  const r=stageBounds(w,h,portrait);
  round(c,r,14,p.sheet,p.ink);
  const y=r.y+r.h*.81, limit=r.h*.60;
  const values=[o.valueA,o.valueB], max=Math.max(1,...values);
  const x=[r.x+r.w*.35,r.x+r.w*.66],bar=r.w*.16;
  for(let i=0;i<4;i++)stroke(c,[[r.x+r.w*.14,y-i*limit/3],[r.x+r.w*.86,y-i*limit/3]],p.ink+'24',1);
  for(const [index,val] of values.entries()){
    const amount=step(t,.26+index*.28,o.transition),length=limit*(val/max)*amount;
    if (length) round(c,box(x[index]-bar/2,y-length,bar,length),6,index?p.blue:p.cyan);
    if(amount>.94){
      c.fillStyle=p.ink;c.font='700 22px "Segoe UI", sans-serif';c.textAlign='center';
      c.fillText(String(val),x[index],y-length-9);c.textAlign='start';
    }
  }
}
function chapterDivider({c,w,h,portrait,p,a,o,t}) {
  const r=stageBounds(w,h,portrait);
  const amount=step(t,.05,o.transition);
  round(c,box(r.x-16,r.y-16,r.w+32,r.h+32),16,p.sky);
  dot(c,r.x+r.w,r.y+r.h*.09,Math.min(w,h)*.09,p.pink);
  for(let i=0;i<3;i++){
    const progress=step(t,.10+i*.15,o.transition*.86), width=r.w/3;
    c.save();c.beginPath();c.rect(r.x+i*width,r.y,width+.5,r.h);c.clip();
    c.translate(0,(1-progress)*(i%2?-r.h*.76:r.h*.76));
    material(c,r,p,a.main,'media');
    c.restore();
  }
  if(o.title&&amount>.8) {
    c.fillStyle=p.ink;c.font='750 27px "Microsoft YaHei UI",sans-serif';
    c.fillText(o.title,r.x,r.y+r.h+43,r.w);
  }
}
function resultToHost({c,w,h,portrait,p,a,o,t}) {
  const stage=stageBounds(w,h,portrait);
  const change=step(t,o.duration*.39,o.transition);
  const target=anchorBox(w,h,portrait,o.anchor,o.size,o.shape);
  const outside=box(w*.025,h*.022,w*.95,h*.956);
  if(change>0){
    c.save();c.globalAlpha=change;
    portraitWindow(c,outside,p,a.subject,{...o,shape:'rounded'},0);
    c.restore();
  }
  material(c,mixBox(stage,target,change),p,a.main,'media');
}

const draw = {
  'click-loupe':clickLoupe,'guided-steps':guidedSteps,'evidence-card':evidenceCard,'dual-proof':dualProof,
  'opinion-fork':opinionFork,'data-bars':dataBars,'chapter-divider':chapterDivider,'result-to-host':resultToHost,

  'portrait-pip':personComposition, 'portrait-cutout':personComposition, 'mask-switch':personComposition,
  'portrait-split':splitComposition, 'screen-focus':screenFocus, 'comparison-wipe':comparison,
  'paper-flow':flow, 'memphis-opener':opener,
};

export function drawMotion(canvas, id, aspect, seconds, options={}, assets={}) {
  const template=templateById(id);
  const [w,h]=ASPECTS[aspect] ?? ASPECTS['9:16'];
  const c=canvas.getContext('2d');
  const o=preset(template,options),p=palette;
  const t=Math.max(0,Math.min(o.duration,Number(seconds)||0));
  c.save();c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  c.clearRect(0,0,w,h);c.fillStyle=p.paper;c.fillRect(0,0,w,h);
  draw[template.id]({c,w,h,portrait:w<h,p,a:assets,o,t,id:template.id});
  c.restore();
}
export function safeArea(aspect) {
  const [w,h]=ASPECTS[aspect] ?? ASPECTS['9:16'];
  return box(w*.06,h*.08,w*.88,h*(w<h?.76:.81));
}
