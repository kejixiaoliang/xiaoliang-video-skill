// A single 607.5 x 1080 viewport in source coordinates. CSS reflows text before the timeline measures controls.
const github={
  // Keep the repository and Explorer on the same axis. Zoom only between reading beats.
  // [time, centre x, centre y, zoom] in 1920x1080 source coordinates.
  camera:[[0,960,540,1],[1.39,960,540,1],[2.52,960,563,1.06],[2.94,960,563,1.06],
    [4.32,960,536,1.015],[6.43,960,536,1.015],[7.32,960,549,1.045],
    [9.8,960,549,1.045],[10.64,960,555,1.04],[12.08,960,555,1.04],
    [12.78,960,540,1.02],[21.99,960,540,1.02],
    [22.64,980,540,1],[22.74,980,540,1],[23.76,1500,540,1],[26,1500,540,1]],
  followPointer:true,
  installCss:`
    #terminal {top:298px;bottom:274px}
    #terminal #installed {font-size:25px;line-height:1.48}
  `,
  css:`
    #web,#files { inset:76px 692px 86px;font-size:22px }
    #web .titlebar,#files .titlebar,#terminal .titlebar {padding:0 18px;height:66px}
    .title-identity {gap:10px;white-space:nowrap}
    .title-identity strong {font-size:24px}
    .title-identity > span:last-child {font-size:19px}
    .window-controls {gap:17px}
    #web .title-divider,#web .title-identity>span:last-child,.nav b,.repo-actions,.tabs>span:last-child,
    .github aside,.grid aside,.tools .find,.listing span,.ribbon>span:nth-child(3) {display:none}
    .nav {height:74px;gap:10px;padding:0 14px}
    .nav div {font-size:19px;gap:9px;padding:0 12px;height:46px;white-space:nowrap}
    .repo-head,.tabs {padding:0 20px}
    .repo-head {height:83px}
    .identity {font-size:23px;gap:9px}
    .identity small {font-size:17px;padding:2px 10px}
    .tabs {gap:22px;height:56px;font-size:20px}
    .tabs>* {gap:6px}
    .github {display:block;padding:28px 20px 0}
    .tools {justify-content:space-between;margin-bottom:20px}
    #code {font-size:24px}
    .listing>div {height:61px;padding:0 16px}
    .listing strong,.commit strong {width:auto;padding:0}
    .listing small {font-size:20px}
    #clone {width:100%;padding:16px 21px;top:68px;transform-origin:85% 0}
    .tab-line {gap:22px;font-size:20px}
    #download {width:490px;right:19px;top:139px;padding:23px;transform-origin:88% 0}
    .saved {display:grid;grid-template-columns:48px 1fr;gap:14px}
    #locate {grid-column:2;justify-self:end}
    #files {inset:76px 692px 86px;transform-origin:68% 40%}
    #files::after {content:'';position:absolute;inset:0;background:#111827;opacity:var(--dim,0);pointer-events:none}
    #files .nav div {font-size:18px}
    .ribbon {padding:0 18px;gap:20px;font-size:20px}
    .ribbon b {margin-left:auto;padding:10px;gap:8px}
    .grid {display:block}
    .grid article {padding:0 16px}
    .entry {height:68px;padding:0 14px;font-size:22px;gap:12px}
    .entry span {width:142px;font-size:18px;white-space:nowrap}
    #folder,#sources {left:16px;right:16px}
    #blank {left:135px;top:464px}
    #dialog {top:215px;left:25px;width:486px;height:374px;padding:28px}
    #dialog .progress {width:206px;margin-top:55px}
    #confirm {right:25px;bottom:28px}
    #context {left:141px;top:332px;width:366px;transform-origin:12% 95%}
    #context p {padding:12px 14px}
    #terminal {inset:215px 690px 184px;transform-origin:52% 71%}
    #terminal .title-divider,#terminal .title-identity>span:last-child {display:none}
    #terminal article {padding:40px 20px;font-size:22px}
    #terminal #busy {top:105px;left:20px}
    #terminal #link {display:inline-block;min-width:300px}
    #terminal #installed {line-height:1.4}
    #terminal #ctrl {left:110px;bottom:108px}
    #terminal .caret {height:27px}
  `,
  focus:[[1.23,'code'],[2.74,'zip'],[3.6,'download'],[4.81,'locate'],[6.23,'extract'],[7.52,'confirm'],[8.2,'dialog'],[9.41,'folder'],[10.8,'blank'],[11.91,'openTerm'],
    [14.1,'install'],[15.1,'busy'],[16.2,'installed'],[17.8,'dev'],[20.87,'link'],[25.3,'task'],[25.3,'finished']]
};
const codex={
  camera:[[0,1142],[7.86,1142],[8.95,1616],[11,1616]],
  css:`
    #composer-area,#thread {left:calc(50% - 270px);width:540px}
    #composer-area {bottom:145px}
    #composer .composer-tools {gap:8px;font-size:14px}
    #landing h1 {max-width:490px;text-align:center;line-height:1.4}
    #answer {overflow-wrap:anywhere}
  `,
  focus:[[2.68,'candidates'],[4.6,'text'],[5.91,'submit'],[7.7,'answer'],[9.16,'output-button'],[10.15,'output-panel']]
};
export const portraits={'20261213-github-install':github,'20261212-codex-animation/v003-light':codex};

// Minimum-jerk interpolation comes to rest with zero velocity and acceleration.
export function cameraAt(keys,t){
  const i=keys.findIndex(([at])=>at>t);
  const [start,x,y=540,z=1]=keys[i<0?keys.length-1:Math.max(0,i-1)];
  if(i<=0)return {x,y,z};
  const [end,b,c=540,d=1]=keys[i],u=(t-start)/(end-start);
  const f=keys[i].length===2?u*u*(3-2*u):u*u*u*(10+u*(-15+6*u));
  return {x:x+(b-x)*f,y:y+(c-y)*f,z:z+(d-z)*f};
}

// Called in the browser. Keep pointer hotspots from the actual layout and the original sound clock.
export function preparePointer(timeline){
  const cursor=document.querySelector('#pointer');
  const moves=timeline.getTweensOf(cursor).filter(m=>m.duration()>0&&Number.isFinite(m.vars.x)&&m.startTime()<21);
  const arcs=[-15,24,-32,10,-24,13,26,-13,11,-16];
  if(moves.length!==arcs.length)throw Error('GitHub 指针轨迹有变化，请核对落点');
  let previous={x:920,y:615};
  const paths=moves.map((move,i)=>{
    const start=move.startTime(),end=start+move.duration();
    // The horizontal scene parks far outside the vertical viewport during typing.
    const target=i===8?{x:1135,y:712}:{x:move.vars.x,y:move.vars.y};
    const from=previous;
    previous=target;
    const dx=target.x-from.x,dy=target.y-from.y,k=arcs[i]/Math.max(1,Math.hypot(dx,dy));
    return {from,dx,dy,k,start,end};
  });
  for(const id of ['clone','download','files','dialog','context','terminal']){
    for(const tween of timeline.getTweensOf('#'+id)){
      // Keep the download receipt under Explorer until the new window covers it.
      if(id==='download'&&tween.vars.opacity===0)tween.startTime(5.42);
      if(tween.vars.opacity!==1||tween.vars.y!==0)continue;
      tween.vars.ease='sine.inOut';
      tween.duration(id==='context' ? .24 : id==='clone' ? .30 : .38).invalidate();
    }
  }
  const windows=['files','terminal'].map(id=>{
    const el=document.getElementById(id);
    const intro=timeline.getTweensOf(el).find(t=>t.vars.opacity===1);
    return {el,start:intro.startTime(),duration:intro.duration()};
  });
  return seconds=>{
    // Resolve opacity quickly so text does not double up while the window settles.
    for(const {el,start,duration} of windows){
      const u=Math.max(0,Math.min(1,(seconds-start)/duration));
      const fade=Math.min(1,u*2.7);
      el.style.opacity=fade*fade*(3-2*fade);
      el.style.scale=1-.036*(1-u*u*(3-2*u));
    }
    const p=paths.find(p=>seconds<=p.end);
    if(p){
      const u=Math.max(0,(seconds-p.start)/(p.end-p.start));
      // Short acceleration, longer braking and a slight arc normal to the travel direction.
      const f=1-(1-u)**4*(1+4*u+10*u*u),bend=4*f*(1-f)*p.k;
      const x=p.from.x+f*p.dx-p.dy*bend,y=p.from.y+f*p.dy+p.dx*bend;
      cursor.style.translate=(x-gsap.getProperty(cursor,'x'))+'px '+(y-gsap.getProperty(cursor,'y'))+'px';
    }else cursor.style.translate='none';
    const alpha=Number(windows[1].el.style.opacity);
    document.querySelector('#files').style.setProperty('--dim',String(.38*alpha));
  };
}

async function inspectTravel(clicks,{run,seek}){
  const targets={code:'code',zip:'zip',locate:'locate',extract:'extract',confirm:'confirm',
    select:'folder',open:'folder',context:'blank',terminal:'openTerm',visit:'link'};
  let previous,peak=0,peakAt=0;
  for(let i=0;i<=Math.ceil(clicks.visit*30);i++){
    const t=i/30;
    await seek(t,false);
    const [x,y,right,bottom]=await run(`(()=>{
      const r=document.getElementById('pointer').getBoundingClientRect();
      return [r.left,r.top,r.right,r.bottom];
    })()`);
    if(x<0||y<0||right>1080||bottom>1760)throw Error('指针离开操作区 '+t);
    if(previous){
      const step=Math.hypot(previous.x-x,previous.y-y);
      if(step>peak){peak=step;peakAt=t}
    }
    previous={x,y};
  }
  console.log(JSON.stringify({trackedFrames:Math.ceil(clicks.visit*30)+1,peakPointerPx:peak,peakAt}));
  if(peak>90)throw Error('指针单帧位移过大 '+peakAt);
  for(const [name,id] of Object.entries(targets)){
    await seek(clicks[name]);
    const hit=await run(`(()=>{
      const p=document.getElementById('pointer').getBoundingClientRect();
      const r=document.getElementById('${id}').getBoundingClientRect();
      return p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom;
    })()`);
    if(!hit)throw Error('指针未落在目标上 '+name);
  }
}

export async function inspectPortrait(profile,{run,seek,screenshot}){
  // Simulated presenter and single-line subtitle for inspection only. Never included in exports.
  await run(`document.body.insertAdjacentHTML('beforeend','<div style="position:fixed;left:32px;top:64px;width:216px;height:252px;background:#a5eedb;border:6px solid;border-radius:50%;font:145px/240px sans-serif;text-align:center">👤</div><div style="position:fixed;top:1760px;left:200px;width:680px;background:#151515;color:white;font:bold 48px/88px sans-serif;text-align:center;white-space:nowrap">单行字幕测试</div>');true`);
  const dir=process.env.XL_PORTRAIT_QA;
  const clicks=await run("JSON.parse(document.getElementById('click-timing').textContent)");
  const points=[...profile.focus,...Object.values(clicks).map(t=>[t,'pointer'])];
  const issues=[];
  for(const [t,id] of points.sort((a,b)=>a[0]-b[0])){
    await seek(t);
    const box=await run(`(()=>{
      const el=document.getElementById('${id}');
      if(!el || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}))return null;
      const {left,top,right,bottom}=el.getBoundingClientRect();
      return [left,top,right,bottom].map(Math.round);
    })()`);
    console.log(t,id,box);
    if(!box||box[0]<0||box[1]<0||box[2]>1080||box[3]>1760||(box[0]<260&&box[1]<330))issues.push([t,id,box]);
    if(dir){
      const {writeFile}=await import('node:fs/promises');
      await writeFile(dir+'/'+t+'-'+id+'.png',await screenshot(.25),{flag:'wx'});
    }
  }
  if(issues.length)throw Error(JSON.stringify(issues));
  if(profile.followPointer)await inspectTravel(clicks,{run,seek});
}
