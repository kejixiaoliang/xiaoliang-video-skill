import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const text=x=>typeof x==='string'&&!!x.trim();
export function fingerprint(item,path){
  const names=[item.source,item.preview,item.poster,item.vertical,...(item.keyframes??[]).map(f=>f.path),...(item.dependencies??[])].filter(Boolean);
  if(item.kind==='demo'){
    const source=posix.dirname(item.source);
    names.push(source+'/scene.css',source+'/mouse-clicks.wav',posix.dirname(source)+'/review/review.mjs');
    if(item.id.endsWith('github-install'))names.push(source+'/sound.mjs');
  }
  const files=[...new Set(names)].sort().map(file=>[file,sha(readFileSync(path(file)))]);
  if(item.kind==='motion'){
    const spec=JSON.parse(readFileSync(path(item.config??'runtime/shots.json'),'utf8')).find(s=>s.id===item.id);
    if(!spec)throw Error('缺少镜头参数 '+item.id);
    const folder=posix.dirname(posix.dirname(item.source));
    const required=[item.config,folder+'/assets/memphis-ui-v1/style_profile.json',...Object.values(spec.assets)];
    if(!item.config||required.some(p=>!item.dependencies?.includes(p)))throw Error('缺少动效输入指纹 '+item.id);
    files.push(['shot',sha(JSON.stringify(spec))]);
  }
  return sha(JSON.stringify([item.id,item.version,item.kind,item.usage,item.seconds,files]));
}
export function permissions(item,path){
  const digest=fingerprint(item,path);
  const matches=a=>a?.id===item.id&&a.version===item.version&&a.sha256===digest&&text(a.evidence);
  if(!['approved','unverified'].includes(item.status)||item.contentSha256!==digest)
    throw Error('缺少状态或文件指纹不符 '+item.id);
  if(!['reference_only','reusable','project_only'].includes(item.reuse))
    throw Error('缺少使用范围 '+item.id);
  const approved=item.status==='approved';
  if(approved&&!matches(item.approval))throw Error('缺少该版本的入库确认 '+item.id);
  if(!approved&&(item.reuse!=='reference_only'||item.approval))throw Error('待核实素材仅供参考 '+item.id);
  if(item.share!=null&&!matches(item.share))throw Error('分享确认与版本不符 '+item.id);
  const canReuse=approved&&item.reuse==='reusable'&&item.approval.reuse==='reusable'
    &&!/(仅供|仅限|不可复用|禁止复用|reference.only|analysis.only)/iu.test(item.usage);
  return {canReuse,canShare:matches(item.share)};
}
