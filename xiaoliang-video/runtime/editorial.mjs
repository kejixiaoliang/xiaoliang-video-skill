// Small, deterministic Canvas scenes for talking-head tutorials. All times are source-relative.
import profile from '../assets/memphis-ui-v1/style_profile.json' with {type:'json'};
import specs from './shots.json' with {type:'json'};
export const shots=specs;
const {ink:K,white:W,ivory:I,blue:B,yellow:Y,sky:S,pink:P,mint:G,lilac:L,orange:O,turquoise:T}=profile.colors;
const pi=Math.PI, clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const spring=x=>1-(1-clamp(x))**3*Math.cos(5.2*clamp(x));
// Only an explicit preview can read the demonstration content in shots.json.
function production(spec,options,assets){
 const {id,defaults}=spec;
 const required=[...Object.keys(spec.assets)];
 if(['dual-proof','comparison-wipe'].includes(id))required.push('main','second');
 if(id==='chapter-divider')required.push('second');
 if(defaults.shape&&options.hidden!==true)required.push('subject');
 for(const key of required){
   const img=assets[key];
   if(!img||!(Number(img.videoWidth||img.naturalWidth||img.width)>0&&Number(img.videoHeight||img.naturalHeight||img.height)>0))
     throw Error(id+' 缺少已解码的 '+key);
 }
 if(id==='speech-cut')throw Error('speech-cut 是波形示意，仅支持 preview');
 const opt={centers:[.5,.5,.5]};
 for(const key of ['duration','shape','size','side','top','zoom','hidden','addCursor'])
   if(Object.hasOwn(defaults,key))opt[key]=defaults[key];
 Object.assign(opt,options);
 const word=s=>typeof s==='string'&&s.trim().length>0;
 const keys=defaults.shape||['chapter-divider','guided-steps','screen-focus','click-loupe'].includes(id)?[]:['title','sub'];
 if(['data-bars','opinion-fork'].includes(id))keys.push('labelA','labelB');
 if(id==='data-bars'){
   keys.push('source');
   for(const k of ['valueA','valueB'])if(!Number.isSafeInteger(opt[k])||opt[k]<0)throw Error(id+' 缺少非负整数 '+k);
 }
 for(const key of keys)if(!word(opt[key]))throw Error(id+' 缺少本期 '+key);
 if(['screen-focus','click-loupe'].includes(id)){
   for(const key of ['focusX','focusY'])if(!Number.isFinite(opt[key])||opt[key]<0||opt[key]>1)throw Error(id+' 请指定 '+key);
 }
 if(defaults.steps&&(!Array.isArray(opt.steps)||opt.steps.length!==3||!opt.steps.every(word)))throw Error(id+' 请提供三个 steps');
 if(['panel','paper-flow'].includes(id)&&(!Array.isArray(opt.labels)||opt.labels.length!==3||!opt.labels.every(word)))throw Error(id+' 请提供三个文件标识 labels');
 return opt;
}
// Source seconds, independent of the five-second preview animation clock.
export function stepState(seconds,{duration,stepTimes,feedbackTimes,mode}){
 const starts=stepTimes??[0,duration*.318,duration*.636];
 const done=feedbackTimes??(mode==='preview'&&!stepTimes?[starts[1],starts[2],null]:[null,null,null]);
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(seconds)||
    !Array.isArray(starts)||starts.length!==3||starts[0]!==0||
    starts.some((t,i)=>!Number.isFinite(t)||t>=duration||(i&&t<=starts[i-1])))throw Error('stepTimes 需从 0 开始，依次给出三个镜头内秒点');
 if(!Array.isArray(done)||done.length!==3||done.some((t,i)=>t!==null&&
    (!Number.isFinite(t)||t<starts[i]||t>duration)))throw Error('feedbackTimes 请给出实际反馈秒点或 null');
 const index=seconds>=starts[2]?2:seconds>=starts[1]?1:0;
 return {index,completed:done.map(t=>t!==null&&seconds>=t),
   progress:clamp((seconds-starts[index])/((starts[index+1]??duration)-starts[index]))};
}

// Coordinates use the same logical canvas as drawMotion. Exclusion rectangles are normalized.
export function portraitLayout(aspect,opt={}){
 const v=aspect==='9:16',w=v?540:960,h=v?960:540;
 const explain=opt.portraitMode==='explain',avoid=opt.avoid??[];
 if(opt.portraitMode&&!['operation','explain'].includes(opt.portraitMode))throw Error('portraitMode 应为 operation 或 explain');
 if(!Array.isArray(avoid)||avoid.some(r=>!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||
    r[0]<0||r[1]<0||r[2]<=0||r[3]<=0||r[0]+r[2]>1||r[1]+r[3]>1))throw Error('avoid 需要归一化的 x,y,width,height');
 if(opt.hidden)return null;
 const ref=profile.portrait_9x16;
 const size=explain&&v?ref.size/2:Math.min(v?112:126,Math.max(60,(v?755:w)*(opt.size??.122)));
 if(!Number.isFinite(size)||(opt.size!=null&&(!Number.isFinite(opt.size)||opt.size<=0)))throw Error('人物窗尺寸无效');
 const left=explain&&v?w-(ref.x+ref.size)/2:16,right=w-size-left;
 const bottom=explain&&v?ref.y/2:h-size-18;
 const xs=opt.side==='left'?[left,right]:[right,left],ys=opt.top?[16,bottom]:[bottom,16];
 const caption=profile.caption_9x16;
 const blocked=v?[...avoid,[0,(caption.center_y-55)/1920,1,110/1920]]:avoid;
 for(const y of ys)for(const x of xs){
   if(!blocked.some(([u,v,b,d])=>x+size+10>u*w&&x-10<(u+b)*w&&y+size+10>v*h&&y-10<(v+d)*h))
     return {x,y,size,radius:explain&&v?ref.radius/2:opt.shape==='circle'?size/2:size*.19};
 }
 return null;
}

export function drawMotion(canvas,id,aspect,seconds,options={},assets={}){
 const spec=specs.find(m=>m.id===id);if(!spec)throw Error(id);
 const v=aspect==='9:16',w=v?540:960,h=v?960:540,c=canvas.getContext('2d');
 const preview=options.mode==='preview';
 const opt=preview?{...spec.defaults,...options}:production(spec,options,assets),t=clamp(seconds/opt.duration)*5;
 if(!['16:9','9:16'].includes(aspect)||!(opt.duration>0)||!Number.isFinite(t))throw Error('检查画幅、时长和时间点');
 if(id==='data-bars'&&![opt.valueA,opt.valueB].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('示例柱图使用非负整数');
 if(opt.steps&&(!Array.isArray(opt.steps)||opt.steps.length!==3))throw Error('请输入三个步骤');
 const step=id==='guided-steps'?stepState(seconds,opt):null;
 const portrait=spec.defaults.shape?portraitLayout(aspect,opt):null;
 const gate=(a,d=.5)=>smooth((t-a)/d), pop=(a,d=.72)=>spring((t-a)/d);
 const title=opt.title,sub=opt.sub,mid=w/2;
 c.save();c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);c.lineJoin='round';c.lineCap='round';
 const path=()=>c.beginPath();
 function ink(fill,sw=0,color=K){if(fill){c.fillStyle=fill;c.fill()}if(sw){c.strokeStyle=color;c.lineWidth=sw;c.stroke()}}
 function rect(x,y,width,height,r,fill,sw=0,shadow=0,color=K){
  if(shadow)rect(x+shadow,y+shadow,width,height,r,K);
  path();c.roundRect(x,y,width,height,r);ink(fill,sw,color);
 }
 function dot(x,y,r,f,b=0){path();c.arc(x,y,Math.max(.01,r),0,2*pi);ink(f,b)}
 function poly(a,f,b=0){path();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();ink(f,b)}
 function line(a,b=3,col=K){path();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);ink(null,b,col)}
 function put(x,y,scale,rot,fn){if(scale<.0001)return;c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(rot);fn();c.restore()}
 function clip(x,y,width,height,r,fn){c.save();rect(x,y,width,height,r);c.clip();fn();c.restore()}
 function text(s,x,y,size,col=K,max=900,align='center',weight=800){
  c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';
  c.font=weight+' '+size+'px "Microsoft YaHei UI","PingFang SC",sans-serif';
  c.fillText(s,x,y+size*.035,max);
 }
 function badge(s,x,y,width,fill=Y,rot=0){
  put(x,y,1,rot,()=>{rect(-width/2,-21,width,42,11,fill,3,4);text(s,0,0,21,fill===B||fill===K?W:K,width-20)})
 }
 function sparkle(x,y,r,f=Y){
  put(x,y,1,.18*Math.sin(t*2+x),()=>poly([0,-r,r*.28,-r*.28,r,0,r*.28,r*.28,0,r,-r*.28,r*.28,-r,0,-r*.28,-r*.28],f,3))
 }
 function ticks(x,y,s=1){put(x,y,s,0,()=>{line([-6,-14,-5,-37],4);line([8,-9,28,-28],4);line([14,4,37,1],4)})}
 function back(f=I){
  rect(0,0,w,h,0,f);
  for(let x=13;x<w;x+=21)for(let y=12;y<h;y+=21)dot(x,y,1.1,'#15151518');
 }
 function orbit(x,y,r,col){
  dot(x,y,r,col,3);dot(x,y,r*.76,null,2);
  const a=.19*t-1;dot(x+Math.cos(a)*r*.76,y+Math.sin(a)*r*.76,9,Y,3);
 }
 function cursor(x,y,size=1){
  put(x,y,size,-.14,()=>poly([0,0,7,45,16,33,26,50,34,45,23,29,40,27],W,3.5))
 }
 function stripes(x,y,width,height,col=K){clip(x,y,width,height,0,()=>{for(let i=-height;i<width;i+=13)line([x+i,y+height,x+i+height,y],4,col)})}
 function heading(str,y,sz=40){put(mid,y,pop(0),0,()=>text(str,0,0,sz,K,w-64))}
 function fit(img,x,y,bw,bh,cover=false,fx=.5,fy=.5){
   const iw=img.videoWidth||img.naturalWidth||img.width,ih=img.videoHeight||img.naturalHeight||img.height;
   const a=cover?Math.max(bw/iw,bh/ih):Math.min(bw/iw,bh/ih);
   clip(x,y,bw,bh,0,()=>c.drawImage(img,x+(bw-iw*a)*fx,y+(bh-ih*a)*fy,iw*a,ih*a));
 }
 // Original vector artwork, shared coordinates for the line art and colour reveal.
 function vista(x,y,bw,bh,mode='day'){
   const plain=mode==='ink',warm=mode==='dusk';
   const col=f=>plain?W:f;
   clip(x,y,bw,bh,0,()=>{
     c.translate(x,y);c.scale(bw/600,bh/350);
     rect(0,0,600,350,0,col(warm?'#ffcc96':'#a6dfff'));
     dot(419,109,65,col(warm?'#ff7750':Y),3);
     for(const [cx,cy,s] of [[80,53,.82],[255,90,.55],[535,48,.68]]){
       put(cx+Math.sin(t*.7)*6,cy,s,0,()=>{path();c.moveTo(-65,0);c.bezierCurveTo(-61,-35,-33,-29,-25,-24);c.bezierCurveTo(-12,-69,33,-48,35,-25);c.bezierCurveTo(65,-37,72,-1,65,0);c.closePath();ink(W,3)})
     }
     poly([-40,240,121,101,220,175,310,63,451,198,536,133,650,240],col(warm?'#ef989a':'#92b3fa'),3);
     poly([255,131,310,63,377,127,330,108,316,125,292,106],W,3);
     poly([-10,218,68,157,142,186,240,145,378,228,498,168,625,212,620,265,-10,265],col(warm?'#946992':'#259c91'),3);
     rect(-8,226,620,126,0,col(warm?'#ffbc85':'#73dace'),3);
     for(let i=0;i<11;i++){let a=398+Math.sin(i*8)*25;line([a,232+i*7,a+32*Math.sin(i*9+t)+15,232+i*7],3,plain?K:W)}
     poly([-4,280,145,251,291,279,390,350,-4,370],col(warm?'#673f68':'#67b66c'),3);
     poly([620,240,500,275,401,365,630,365],col('#234d49'),3);
     for(const [a,b,r] of [[520,288,1],[567,303,1.4],[34,304,1.45],[100,292,.77],[304,304,.61],[474,325,.56]]){
       put(a,b,r,0,()=>{rect(-5,-57,10,57,0,col(O),3);poly([0,-129,28,-84,15,-84,37,-46,22,-46,43,-20,-43,-20,-22,-46,-37,-46,-15,-84,-28,-84],col('#205953'),3)})
     }
     rect(141,207,116,68,0,col('#ffad54'),3);poly([134,217,169,173,234,173,270,217],col('#ff654f'),4);
     rect(189,234,24,41,2,col('#9a664c'),3);
     for(const xx of [152,223]){rect(xx,227,22,20,2,col(Y),3);line([xx+11,227,xx+11,247],2)}
     for(const [xx,yy] of [[220,313],[253,302],[142,317],[64,339],[376,315]]){dot(xx,yy,5,col(Y),2);line([xx,yy+6,xx,yy+13],2)}
   });
 }
 function computer(x,y,s){
   put(x,y,s,-.052+Math.sin(t*2)*.025,()=>{
     rect(-148,-137,296,239,29,L,5,10);rect(-124,-113,248,156,17,K,4);
     for(let i of [-1,1])rect(i*41-9,-74,18,41,9,G);
     path();c.moveTo(-39,-12);c.quadraticCurveTo(0,26,39,-12);ink(null,8,G);
     dot(-107,71,11,Y,3);line([18,72,111,72],9);rect(-173,115,348,37,10,W,4,8);
     for(let i=0;i<12;i++)rect(-154+26*i,125,20,12,3,[P,S,Y,G,W,W][i%6],2);
     cursor(66+40*(1-gate(1.8)),17+40*(1-gate(1.8)),1.42-.2*Math.sin(gate(2.5,.32)*pi));
     if(t>2.6)ticks(71,8,gate(2.6,.25))
   })
 }
 function avatar(x,y,s,mode='full'){
   put(x,y,s,0,()=>{
     if(mode!=='clear'){rect(-200,-185,400,400,0,S);dot(70,66,159,Y,3);stripes(-190,-112,90,35)}
     // Hoodie and neckline
     path();c.moveTo(-131,202);c.quadraticCurveTo(-117,76,-56,69);c.bezierCurveTo(-115,8,112,6,69,70);c.quadraticCurveTo(126,76,138,202);ink(B,4);
     rect(-24,25,48,67,22,'#ffb989',3);
     path();c.moveTo(-65,58);c.quadraticCurveTo(-30,100,8,108);c.quadraticCurveTo(57,85,74,54);ink(null,4);
     for(let k of [-1,1])line([k*28,108,k*30,153],5,W);
     put(0,-15+Math.sin(t*3.4)*2,1,.035*Math.sin(t*3),()=>{
       for(let i of [-1,1])dot(73*i,13,17,'#ffc397',3);
       rect(-74,-100,148,180,64,'#ffd2a7',4);
       path();c.moveTo(-77,14);c.bezierCurveTo(-105,-74,-80,-118,-39,-116);c.bezierCurveTo(-24,-152,83,-142,80,-64);c.quadraticCurveTo(96,-26,73,21);c.lineTo(60,-29);c.quadraticCurveTo(31,-30,12,-69);c.quadraticCurveTo(3,-35,-45,-32);c.lineTo(-32,-56);c.quadraticCurveTo(-51,-37,-66,-33);c.closePath();ink('#242236',4);
       line([-48,-93,-27,-104,-28,-95,-6,-108],4,'#595477');
       const blink=Math.abs(t-1.38)<.075||Math.abs(t-3.74)<.075;
       for(let k of [-1,1]){
         dot(k*49,33,9,'#ffa28c');rect(k*36-31,-14,62,41,15,'#fff4e88a',5);
         rect(k*31-5,blink?7:-2,10,blink?2:18,5,K);
         if(!blink)dot(k*31+1,2,2,W);
         line([k*36-18,-6,k*36-23,3],2,W);
       }
       line([-4,1,4,1],5);line([0,14,-4,24,1,25],2.6);
       const talk=7+11*Math.sin(t*9)**2;path();c.moveTo(-18,41);c.quadraticCurveTo(0,46,19,40);c.quadraticCurveTo(4,53+talk,-18,41);ink('#8e3937',2.5);
     });
   })
 }
 function host(x,y,bw,bh,rad){
  clip(x,y,bw,bh,rad,()=>{
   if(assets.subject)fit(assets.subject,x,y,bw,bh,true,.5,.34);
   else{
    rect(x,y,bw,bh,0,S);dot(x+.55*bw,y+.65*bh,bh*.59,Y,3);
    avatar(x+bw*.5,y+bh*.5,Math.min(bh/344,bw/249),'clear')
   }
  })
 }
 // The desktop already contains the application. One cover transform, never a nested frame.
 function desktop(img,cx=.5,cy=.5,zoom=1){
   if(!img)throw Error('Missing desktop source for '+id);
   const iw=img.videoWidth||img.naturalWidth||img.width,ih=img.videoHeight||img.naturalHeight||img.height;
   const k=Math.max(w/iw,h/ih)*Math.max(1,zoom),bw=iw*k,bh=ih*k;
   const x=Math.min(0,Math.max(w-bw,mid-bw*cx)),y=Math.min(0,Math.max(h-bh,h/2-bh*cy));
   c.drawImage(img,x,y,bw,bh);
   return {x,y,bw,bh}
 }
 function trackingX(keys){
   if(!v||!keys?.length)return .5;
   let x=keys[0][1];
   for(let i=1;i<keys.length;i++){
     const [at,pos]=keys[i],prev=keys[i-1][0];
     x=mix(x,pos,gate(prev,at-prev))
   }
   return x
 }
 function check(x,y,f,s=1){
   put(x,y,s,0,()=>{dot(3,4,24,K);dot(0,0,24,f,3);line([-11,0,-3,9,12,-10],4)})
 }
 function folder(x,y,s,closed){
  put(x,y,s,0,()=>{
    if(!closed){rect(-83,-65,89,48,10,Y,3);rect(-83,-45,166,103,10,Y,3,5)}
    else {poly([-84,-30,94,-30,80,59,-84,59],Y,3);stripes(31,34,43,14)}
  })
 }
 function doc(x,y,s,r,color,word){
   put(x,y,s,r,()=>{
    rect(-49,-58,98,116,10,W,3,5);poly([19,-58,49,-28,19,-28],color,3);
    rect(-58,-14,92,38,7,color,3);text(word,-12,5,20,K,81);line([-32,39,28,39],3)
   })
 }
 if(spec.layout!=='desktop')back();
 switch(id){
 case 'memphis-opener':{
  orbit(w-55,50,149,P);orbit(20,h,130,G);
  sparkle(v?67:553,v?306:102,24);
  put(v?mid:252,v?228:246,pop(.08),-.07,()=>{
    if(preview||opt.badge)badge(opt.badge||'AI  /  01',-103,-114,137,G,-.08);
    text(title,0,-36,78,K,385);rect(-195,12,390,106,13,Y,4,7);
    text(sub,0,66,78,K,370);ticks(168,-70);
    const prog=gate(1.4);line([-151,135,-151+302*prog,135-7*prog],7,B)
  });
  computer(v?mid:699,v?619:278,pop(.52)*1.12);
  sparkle(w-44,h-92,21,G);break
 }
 case 'panel':{
  orbit(w,0,137,L);orbit(0,h,112,S);
  heading(title,v?126:66,42);
  const y=v?226:136;
  for(let i=0;i<3;i++){
    const q=pop(.14+i*.22),done=pop(1.3+i*1.22),active=t>.26+i*1.22;
    const x=v?mid:198+282*i,cy=v?y+i*177+44:y+120;
    put(x,cy,q,0,()=>{
     const ww=v?208:123,hh=v?70:117;
     rect(-ww,-hh,ww*2,hh*2,17,active?[S,L,G][i]:W,3,6);
     const a=v?-129:0,b=v?0:-21;
     if(i!==1)doc(a,b,.76,-.09,[Y,G,Y][i],opt.labels?.[i]??(i?'XLS':'CSV'));
     else{folder(a,b,.55,false);folder(a,b,.55,true)}
     text(opt.steps[i],v?7:0,v?0:67,26,K,154);
     if(done>0)check(ww-30,-hh+27,Y,done);
     else if(active){path();c.arc(ww-32,-hh+28,12,t*7,t*7+4.7);ink(null,4,B)}
    });
  }
  const p=gate(3.76,.35);put(mid,v?811:459,pop(.69),0,()=>{
    rect(-203,-28,406,56,16,W,3,4);
    if(!p){rect(-185,-6,370,12,6,'#dadbe7');rect(-185,-6,370*clamp((t-.5)/3.26),12,6,B)}
    else text('✓  '+sub,0,0,23,B,365)
  });break
 }
 case 'evidence-card':{
   desktop(assets.main,trackingX(opt.camera));
   put(mid,h-54,pop(.31),-.018,()=>badge(title+'   /   '+sub,0,0,308,G));
   break
 }
 case 'portrait-pip':case 'portrait-rounded':case 'portrait-split':case 'mask-switch':case 'result-to-host':{
   const hide=id==='mask-switch',late=id==='result-to-host';
   desktop(assets.main,trackingX(opt.camera));
   if(v&&opt.slideTitle&&t>2.46){
     // On this synthetic slide the original heading is off the left edge. Reflow it in the clear sky.
     const p=gate(2.46,.35);
     c.save();c.globalAlpha=p;
     text(opt.slideTitle,mid-16*(1-p),74,51,'#243b36',w-42);
     if(opt.slideSub)text(opt.slideSub,mid,131,24,'#243b36',w-52);
     c.restore();
   }
   const show=opt.hidden?0:late?gate(2.7,.46):hide?1-gate(.68,.37)+gate(3.47,.45):gate(.1,.45);
   if(!portrait)break;
   const {x,y,size,radius}=portrait;
   put(x+size*.5,y+size*.5,show,0,()=>{
     const q=-size*.5;
     rect(q-3,q-3,size+6,size+6,radius+3,W,2.7,4);
     host(q,q,size,size,radius);
     rect(q,q,size,size,radius,null,1.8)
   });break
 }
 case 'chapter-divider':{
   const change=1.84;
   if(t<change)desktop(assets.main,.5);
   else if(assets.second)desktop(assets.second);
   else{
     back(S);orbit(w,0,150,P);orbit(0,h,132,G);
     put(v?mid:248,v?307:270,pop(1.95),-.11,()=>{
       rect(-147,-145,294,290,44,Y,6,12);text(sub,0,4,174,K,251);ticks(128,-145)
     });
     put(v?mid:651,v?609:272,pop(2.21),0,()=>{text(title,0,0,v?72:80,K,v?460:448);line([-161,72,162,56],10,B)});
   }
   for(let i=0;i<3;i++){
     const a=gate(.76+i*.19,.63)-gate(2.13+i*.17,.59);if(a<=0)continue;
     const l=(i-1)*w*.36+w/2;
     put(l,(t<change?-1:1)*(h+200)*(1-a)+h/2,1,-.12,()=>rect(-w*.27,-h*.75,w*.54,h*1.5,0,[Y,B,P][i],4))
   }
   break
 }
 case 'screen-focus':case 'click-loupe':case 'guided-steps':{
   const guided=id==='guided-steps',loupe=id==='click-loupe',idx=step?.index??0;
   const img=assets[['main','second','third'][idx]];
   if(guided){
     desktop(img,v?opt.centers[idx]:.5);
     const bw=v?148:163;
     for(let n=0;n<3;n++)put(mid+(n-1)*(bw+12),h-38,1,0,()=>{
       rect(-bw/2,-21,bw,42,11,step.completed[n]?G:n===idx?Y:W,3,n===idx?4:0);
       text((step.completed[n]?'✓ ':'0'+(n+1)+'  ')+opt.steps[n],0,0,20,K,bw-10)
     });
     rect(0,h-5,w*step.progress,5,0,B);
   }else{
     const progress=gate(.65,.95)-gate(3.8,.75);
     const x=opt.focusX,y=opt.focusY;
     const zoom=1+progress*((v?Math.min(1.55,opt.zoom):opt.zoom)-1);
     const {x:ox,y:oy,bw,bh}=desktop(img,x,y,loupe?1:zoom);
     const px=ox+bw*x,py=oy+bh*y;
     if(loupe&&progress>.001){
       const r=(v?156:139)*progress;
       const ey=Math.min(h-r-12,Math.max(r+12,py));
       dot(px+3,ey+5,r,K);
       clip(px-r,ey-r,2*r,2*r,r,()=>c.drawImage(img,px-x*bw*zoom,ey-y*bh*zoom,bw*zoom,bh*zoom));
       dot(px,ey,r,null,5);if(r>7)dot(px,ey,r-6,null,2);
     }
     const ay=loupe?Math.min(h-(v?156:139)-12,py):py;
     if(t>2&&t<2.64)dot(px,ay,9+35*gate(2,.64),null,5*(1-gate(2,.64)),B);
     if(opt.addCursor)cursor(px+(1-gate(.55,1.21))*79+gate(2.25,.43)*41,ay+9+(1-gate(.55,1.21))*70+gate(2.25,.43)*18,.88-.18*Math.sin(gate(2,.25)*pi));
     if(v?title:sub)put(v?mid:152,v?66:h-43,pop(.23),-.025,()=>badge(v?title:sub,0,0,v?245:212,Y));
   }
   break
 }
 case 'paper-flow':{
   orbit(0,h,124,L);orbit(w,0,122,G);
   heading(title,v?146:62,44);
   const by=v?646:396,top=v?311:186,ss=v?1.17:1;
   folder(mid,by,1.32,false);
   for(let i=0;i<3;i++){
     const x=mid+(i-1)*(v?161:243),p=gate(1.26+i*.57,.97);
     const cx=mix(x,mid,p)+(i-1)*Math.sin(p*pi)*25,cy=mix(top,by,p)-Math.sin(p*pi)*49;
     if(p<1){c.setLineDash([6,9]);path();c.moveTo(x,top+43);c.quadraticCurveTo(x,by-56,mid,by);ink(null,2.5);c.setLineDash([])}
     doc(cx,cy,(ss-p*(ss-.58))*pop(.12+i*.18),(.14-.28*p)*(i-1),[G,P,S][i],(opt.labels??['CSV','PDF','PPT'])[i])
   }
   folder(mid,by,1.32,true);text(sub,mid-9,by+7,27,K,160);
   check(mid+96,by-47,G,pop(3.42));sparkle(mid-145,by-22,19*pop(3.49),Y);break
 }
 case 'opinion-fork':{
   heading(title,v?114:58,42);
   const sy=v?252:150,ey=v?586:352;
   for(const k of [-1,1]){
    const x=mid+k*(v?122:232),p=gate(k<0?.62:1.41,.86),yy=sy+(ey-sy)*.32;
    if(!p)continue;
    const cy=ey-72;
    line([mid,sy,mid,yy,x,yy,x,cy],4);
    poly([x-10,cy-14,x+10,cy-14,x,cy],K);
    const d=(t*.76+(k+1)*.25)%1;
    dot(mix(mid,x,clamp((d-.23)/.48)),sy+(yy-sy)*clamp(d/.23)+(cy-yy)*clamp((d-.71)/.29),10,k<0?Y:G,3);
    put(x,ey,p,0,()=>{
     if(k===-1){
       rect(-74,-48,148,103,9,L,4,4);rect(-63,-37,126,77,4,K);
       text('>_',0,0,40,G);rect(-90,49,180,16,6,W,4,4)
     }else{
       path();c.moveTo(-53,49);c.bezierCurveTo(-109,49,-102,-28,-51,-23);c.bezierCurveTo(-24,-89,44,-52,48,-15);c.bezierCurveTo(98,-22,109,49,54,49);c.closePath();ink(S,4);
       for(let j=-1;j<=1;j++)dot(23*j,12,7,W,3);
     }
       badge(k<0?opt.labelA:opt.labelB,0,v?132:109,164,k<0?Y:G,-k*.04)
    })
   }
   put(mid,sy,pop(.02),0,()=>badge(sub,0,0,208,L));break
 }
 case 'data-bars':{
   orbit(0,h,109,G);orbit(w,0,117,L);
   heading(title,v?161:72,43);
   const vals=[opt.valueA,opt.valueB],limit=Math.max(...vals,1),bw=v?322:595,x=(w-bw)/2-33,top=v?374:208;
   for(let i=0;i<2;i++){
    const y=top+i*(v?218:144),q=gate(.36+i*.73,1.38),length=bw*q*vals[i]/limit;
    text(i?opt.labelB:opt.labelA,x,y-59,24,K,200,'left');
    rect(x,y-29,bw,58,7,W,3);
    if(length>1)rect(x,y-29,length,58,Math.min(7,length/2),i?G:Y,3,4);
    text(String(Math.round(q*vals[i])),x+length+23,y,40,K,87,'left');
   }
   badge((preview?'示例数据':opt.source)+'  /  '+sub,mid,v?790:463,227,S);break
 }
 case 'dual-proof':case 'comparison-wipe':{
   const both=id==='dual-proof';
   orbit(w,0,157,S);orbit(0,h,140,P);
   const show=(idx,x,y,bw,bh)=>{
     const img=idx?assets.second:assets.main;
     if(img)fit(img,x,y,bw,bh);else vista(x,y,bw,bh,both?(idx?'dusk':'day'):(idx?'day':'ink'))
   };
   if(both){
    for(let i=0;i<2;i++){
     const cx=v?mid:253+i*451,cy=v?270+i*416:269,ww=v?454:422,hh=ww*.60;
     put(cx,cy,pop(.03+i*.47),0,()=>{
       rect(-ww*.5,-hh*.5,ww,hh,17,W,4,7);
       clip(-ww*.5,-hh*.5,ww,hh,17,()=>show(i,-ww*.5,-hh*.5,ww,hh));
       rect(-ww*.5,-hh*.5,ww,hh,17,null,4);
       badge(i?sub:title,-ww*.27,-hh*.5,146,i?Y:G,-.045);
       const p=gate(1.41+i*.91,.41)-gate(3.95,.54);
       if(preview&&p){path();c.ellipse(ww*.196,-hh*.19,ww*.13,hh*.25,-.2,-pi/2,pi*2.04*p-pi/2);ink(null,4)}
     })
    }
   }else{
     const ww=v?476:750,hh=ww*.57,x=(w-ww)/2,y=h*.5-hh*.5;
     const edge=ww*(.92-.84*gate(.81,2.18)+.39*gate(3.5,.99)),px=x+edge;
     rect(x,y,ww,hh,17,W,4,7);
     clip(x,y,ww,hh,17,()=>{show(0,x,y,ww,hh);clip(px,y,ww-edge,hh,0,()=>show(1,x,y,ww,hh))});
     rect(x,y,ww,hh,17,null,4);line([px,y,px,y+hh],6);
     dot(px,h/2,27,Y,4);line([px-9,h/2,px+9,h/2],3);
     for(let k of [-1,1])line([px+k*7,h/2-6,px+k*14,h/2,px+k*7,h/2+6],3);
     badge(title,x+86,y-(v?58:4),132,W,-.06);badge(sub,x+ww-86,y+hh+(v?58:5),140,G,-.06);
     cursor(px+9+gate(4.38)*45,h/2+12+gate(4.38)*22);
   }break
 }
 case 'speech-cut':{
  orbit(w,0,110,G);orbit(0,h,120,L);
  const end=gate(2.49,.54),close=gate(3.02,.71),bw=v?151:266,x=mid-1.5*bw+bw*close*.5,y=h*.53;
  heading(t<2.54?'这句说了两遍':'保留完整的一遍',v?228:98,v?39:45);
  rect(x-11,y-119,(3-close)*bw+22,233,16,W,3,5);
  for(let i=0;i<=(3-close)*bw-4;i+=12)line([x+i,y-104,x+i,y-(i%60?97:87)],2);
  for(let i=0;i<3;i++){
    const cut=i===1,focus=cut&&t>1.04,xx=x+((i===2?i-close:i)+.5)*bw;
    put(xx,y+13+(cut?end*147:0),cut?1-end:1,cut?end*.2:0,()=>{
     rect(-bw/2+3,-79,bw-6,158,11,focus?P:i===2?G:S,3);
     text(i===2?sub:title,0,-44,v?21:27,K,bw-21);
     for(let j=0;j<bw-32;j+=5){
       const r=3+Math.abs(Math.sin(j*.072+i*2)*Math.cos(j*1.84)+.38*Math.sin(j*.28))*29;
       line([j-bw/2+16,22-r,j-bw/2+16,22+r],3)
     }
     if(focus){line([-40,55,40,-52],7,W);line([40,55,-40,-52],7,W)}
    })
  }
  const px=x+bw*(gate(0,1.21)+gate(3.7,1.1));
  line([px,y-118,px,y+104],4);poly([px-11,y-120,px+11,y-120,px,y-97],K);
  put(mid,y+(v?216:173),pop(1.06),-.035,()=>badge(t<2.67?'删除重说':'片段回吸',0,0,176,t<2.67?P:Y));break
 }
 case 'type-mark':{
  orbit(w,8,157,L);orbit(0,h,149,S);
  const cy=v?394:200,dy=v?584:351,ww=v?444:650;
  put(mid,cy,pop(.02),-.045,()=>{
    text(title,0,0,v?54:73,K,ww*.7);
    const a=gate(.63,.36);if(a)line([-ww*.35,12,-ww*.35+ww*.7*a,12-22*a],11,'#f85455');
  });
  put(mid,dy,pop(1.01),-.059,()=>{
    rect(-ww/2,-69,ww,138,17,Y,5,8);text(sub,0,0,v?63:91,K,ww-34);
    const p=gate(1.64,.54);if(p)line([-.4*ww,55,(-.4+.78*p)*ww,55-p*8],8,B);
    ticks(ww/2-11,-69);sparkle(-ww/2+8,-81,26,G)
  });
  cursor(mid+ww*(gate(.63,.36)*.7-.35-.75*gate(1.11,.52)+.78*gate(1.64,.54)),mix(cy,dy+44,gate(1.11,.52))+.8*Math.sin(t*4));break
 }
 default:throw Error(id)
 }
 c.restore()
}
