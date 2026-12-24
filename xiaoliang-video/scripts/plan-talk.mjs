import {parseSrt} from './captions.mjs';
import {direct,layout} from '../runtime/visual-plan.mjs';
import {portraitLayout} from '../runtime/portrait-safety.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';

const [source,output]=process.argv.slice(2);
if(!source||!output)throw Error('node scripts/plan-talk.mjs 输入.json 新分镜.json');
const p=JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''));
const {cues,issues}=parseSrt(readFileSync(resolve(dirname(source),p.srt)),Math.round(p.duration*1000));
if(issues.length)throw Error(JSON.stringify(issues));
const plan=direct(cues,p);
const review=[];
for(const b of plan.beats){
  if(b.review)review.push([b.cue,'核对语义']);
  if(!b.scene&&b.role!=='host')review.push([b.cue,'绑定主图或绘制函数']);
  if(b.role==='host'&&(b.keyword||b.label)&&!p.face?.length)review.push([b.cue,'标注真人保护区']);
}
const [width,height]=p.landscape?[1920,1080]:[1080,1920];
const geometry=layout(width,height,p);
if(height>width){
  const regions=Object.entries(geometry).filter(([,box])=>box).map(([id,box])=>({id,box}));
  for(const [i,box] of (p.face??[]).entries())regions.push({id:'face'+i,box});
  plan.portraitCheck=portraitLayout(width,height,p.duration,{regions,overlays:p.portrait?.overlays});
  for(const hit of plan.portraitCheck.hits)review.push([hit.id,hit.view,hit.control??hit.issue]);
}
writeFileSync(output,JSON.stringify({...plan,width,height,geometry,review},null,2)+'\n',{flag:'wx'});
console.log({mode:plan.mode,beats:plan.beats.length,cuts:plan.cuts.length,review:review.length});
