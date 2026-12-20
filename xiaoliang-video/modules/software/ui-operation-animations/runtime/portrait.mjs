// A single 607.5 x 1080 viewport in source coordinates. CSS reflows text before the timeline measures controls.
const github={
  camera:[[0,1140],[1.38,1140],[2.18,994],[2.92,994],[4.36,1470],[4.9,1470],[5.98,705],[6.34,705],
    [7.13,1090],[7.9,1090],[8.91,720],[9.7,720],[10.75,1240],[12.05,1240],[12.65,960],[21.99,960],[22.7,980],[23.83,1500],[26,1500]],
  css:`
    #terminal { left:671px;right:671px;top:200px;bottom:195px }
    #terminal .titlebar {padding-inline:12px}
    #terminal .title-identity {font-size:18px;gap:9px}
    #terminal article {padding:45px 17px;font-size:22px}
    #terminal #busy {top:105px;left:18px}
    #terminal #link {display:inline-block;min-width:300px}
    #terminal #installed {line-height:1.25}
  `,
  focus:[[1.23,'code'],[2.74,'zip'],[4.81,'locate'],[6.23,'extract'],[7.52,'confirm'],[11.91,'openTerm'],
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

export function center(keys,t){
  const i=keys.findIndex(([at])=>at>t);
  if(i<0)return keys.at(-1)[1];
  if(i===0)return keys[0][1];
  const [start,a]=keys[i-1], [end,b]=keys[i],u=(t-start)/(end-start);
  return a+(b-a)*u*u*(3-2*u);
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
}
