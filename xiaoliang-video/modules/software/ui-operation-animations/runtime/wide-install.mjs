// The cursor retains the original click clock. Group the camera moves separately.
// Source coordinates, camera widths in desktop pixels. No vertical tracking.
export const installKeys=[
  {name:'仓库',at:0,end:0,x:958,width:886},
  {name:'下载菜单',at:.32,end:1.34,x:1034,width:806},
  {name:'下载进度',at:2.98,end:4.59,x:1376,width:842},
  {name:'解压与文件夹',at:4.96,end:6.29,x:936,width:958},
  {name:'右键与终端',at:9.91,end:11.64,x:1009,width:1050},
  {name:'命令与结果',at:12.1,end:13.39,x:767,width:998}
];
export function setupWide(timeline,camera){
  const {glide}=camera;
  const gestures=[
    {name:'横屏桌面',at:0,end:0},
    {name:'Code',at:.16,end:1.08,arc:-23},
    {name:'Download ZIP',at:1.51,end:2.58,arc:32},
    {name:'下载',at:2.86,end:4.37,arc:-59},
    {name:'全部解压缩',at:4.89,end:6.12,arc:36},
    {name:'提取',at:6.37,end:7.38,arc:-25},
    {name:'打开文件夹',at:8.32,end:9.27,arc:-35},
    {name:'右键',at:9.73,end:10.66,arc:25},
    {name:'在终端中打开',at:10.82,end:11.78,arc:15},
    {name:'输入命令',at:12.04,end:13.05,arc:28},
  ];
  const scene=document.querySelector('#scene'),cursor=document.getElementById('pointer');
  const moves=timeline.getTweensOf(cursor).filter(m=>m.duration()>0&&Number.isFinite(m.vars.x)&&m.startTime()<14);
  if(moves.length!==9||scene.offsetWidth!==1920||scene.offsetHeight!==1080)throw Error('原横屏场景变化');
  const points=[{x:842,y:687},...moves.map(m=>({x:m.vars.x,y:m.vars.y}))];
  points[9]={x:1106,y:604};
  const style=document.createElement('style');
  style.textContent='.pointer {filter:drop-shadow(1px 2px 2px #0006);width:31px;height:40px}.pointer::before{background:white}.pointer i{background:#17191d;inset:4px 3px 4px 2px}.click-ring{border:3px solid #428aff;background:#6ba2ff29}';
  document.head.appendChild(style);
  // Continue the existing desktop artwork above and below its original viewport.
  // The app layout and all of its click positions stay in 1920 x 1080 coordinates.
  style.textContent+='#scene{overflow:visible}.wallpaper{overflow:visible;transform-origin:960px 540px}.wallpaper::before{inset:-408px 0;background-color:var(--paper)}';
  const desktop=scene.querySelector('.wallpaper');
  for(const t of timeline.getTweensOf('#download'))if(t.vars.opacity===0)t.startTime(5.4);
  for(const id of ['clone','download','files','dialog','context','terminal']){
    for(const t of timeline.getTweensOf('#'+id)){
      if(t.vars.opacity===1&&t.vars.y===0){
        t.vars.ease='sine.inOut';t.duration(id==='context' ? .21 : .285).invalidate();
      }
    }
  }
  const clamp=u=>Math.min(1,Math.max(0,u));
  const lerp=(a,b,f)=>a+(b-a)*f;
  return function frameAt(t){
    let i=gestures.findLastIndex(k=>k.at<=t);
    i=Math.max(i,1);
    const b=gestures[i],dt=b.end-b.at;
    const u=clamp((t-b.at)/dt),f=glide(u);
    const p=points[Math.min(9,i-1)],q=points[Math.min(9,i)];
    const dist=Math.max(1,Math.hypot(q.x-p.x,q.y-p.y));
    const bow=4*f*(1-f)*(b.arc||0)/dist;
    const px=lerp(p.x,q.x,f)-(q.y-p.y)*bow,py=lerp(p.y,q.y,f)+(q.x-p.x)*bow;
    cursor.style.translate=(px-gsap.getProperty(cursor,'x'))+'px '+(py-gsap.getProperty(cursor,'y'))+'px';
    cursor.style.opacity=1-glide(clamp((t-12.07)/.34));
    const {x,y,z}=camera.at(t);
    // Keep the desktop wallpaper still while the windows track the pointer.
    desktop.style.transform='translateX('+(x-960)+'px) scale('+(607.5/960/z)+')';
    scene.style.transformOrigin='0 0';
    scene.style.transform='translate(540px,960px) scale('+z*16/9+') translate('+-x+'px,'+-y+'px)';
    return {x,y,z,px,py,i};
  };
}

export async function inspectWide({run,seek,screenshot}){
  const {writeFile}=await import('node:fs/promises');
  const dir=process.env.XL_PORTRAIT_QA;
  const issues=[],trace=[];
  const hits={code:'#code',zip:'#zip',locate:'#locate',extract:'#extract',confirm:'#confirm',select:'#folder',open:'#folder',context:'#blank',terminal:'#openTerm'};
  const clicks=await run("JSON.parse(document.querySelector('#click-timing').textContent)");
  for(const [name,id] of Object.entries(hits)){
    await seek(clicks[name]);
    const row=await run(`(()=>{
      const p=document.querySelector('#pointer').getBoundingClientRect(),el=document.querySelector('${id}'),r=el.getBoundingClientRect();
      return {id:el.id,point:[p.x,p.y],area:[r.left,r.top,r.right,r.bottom],hit:el.checkVisibility({opacityProperty:true})&&p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom};
    })()`);
    console.log(name,row.point.map(Math.round),row.area.map(Math.round),row.hit);
    if(!row.hit)issues.push(name);
  }
  // Check the content around the pointer as well as the click itself.
  for(const [t,selector] of [[1.23,'#code'],[2.74,'#clone'],[4.81,'#download'],[6.23,'#extract'],[7.52,'#dialog'],[8.2,'#dialog'],[11.91,'#context'],[14.1,'#install'],[16.2,'#installed']]){
    await seek(t);
    const bounds=await run(`(()=>{
      const el=document.querySelector('${selector}');
      if(!el.checkVisibility({opacityProperty:true}))return null;
      const r=document.createRange();
      r.selectNodeContents(el);
      const b=el.id==='installed'?r.getBoundingClientRect():el.getBoundingClientRect();
      return [b.left,b.top,1080-b.right,1920-b.bottom].map(Math.round);
    })()`);
    console.log('insets',t,selector,bounds);
    if(!bounds||Math.min(...bounds)<10)issues.push([selector,t,bounds]);
  }
  const stills=[0,.7,1.23,1.91,2.74,3.5,4.81,5.5,6.23,6.77,7.52,8.16,8.91,9.41,10.8,11.91,12.55,13.1,14.1,15.1,16.2];
  if(dir)for(const t of stills){
    await seek(t);
    await writeFile(dir+'/'+t+'.png',await screenshot(.25),{flag:'wx'});
  }
  let cursorPeak=0,panPeak=0,prev;
  const outside=[];
  for(let i=0;i<1020;i++){
    const t=Math.min(i/60,16.2);
    await seek(t,false);
    const v=await run(`(()=>{
      const p=document.querySelector('#pointer').getBoundingClientRect();
      return {...window.view,screenX:p.x,screenY:p.y,right:p.right,bottom:p.bottom};
    })()`);
    const {x,y,z,px,py}=v;
    const {screenX:u,screenY:w}=v;
    if(t<12.41&&Math.hypot(540+(px-x)*z*16/9-u,960+(py-y)*z*16/9-w)>1)
      issues.push(['cursor',t]);
    if(x-303.75/z<0||x+303.75/z>1920||y-540/z< -408||y+540/z>1488)issues.push(['crop',t]);
    if(t<12.41 && (u<20||v.right>1060||w<30||v.bottom>1855))outside.push([t,Math.round(u),Math.round(w)]);
    if(prev){
      if(t<12.41)cursorPeak=Math.max(cursorPeak,Math.hypot(u-prev.u,w-prev.w));
      panPeak=Math.max(panPeak,Math.hypot(x-prev.x,y-prev.y)*z*16/9);
    }
    prev={...v,u,w};
    trace.push(prev);
  }
  console.log({frames:trace.length,clicks:Object.keys(hits).length,cursorPeak,panPeak,outside:outside.length,first:outside[0],last:outside.at(-1)});
  if(panPeak>11||trace.some(p=>p.y!==540))throw Error('运镜速度或纵向位置异常');
  for(const [start,end] of [[1.35,2.96],[6.3,9.9],[13.4,16.98]]){
    const group=trace.slice(Math.ceil(start*60),Math.floor(end*60)+1);
    if(group.some(p=>p.x!==group[0].x||p.z!==group[0].z)) throw Error('阅读或操作时构图改变');
  }
  if(dir)await writeFile(dir+'/trace.json',JSON.stringify(trace),{flag:'wx'});
  if(outside.length||issues.length||cursorPeak>48)throw Error(JSON.stringify(issues.slice(0,10))+' 边界或速度检查失败');
  for(let i=960;i>0;i-=37){
    await seek(i/60,false);
    const {x,y,z}=await run('window.view');
    if(x!==trace[i].x||y!==trace[i].y||z!==trace[i].z)throw Error('反向取景不一致');
  }
}
