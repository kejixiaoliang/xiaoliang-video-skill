// Read-only lookup. Never import a project's JS or run commands from a narration.
import { existsSync, readdirSync, readFileSync, statSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  options: { aspect:{type:'string',default:'16:9'}, root: {type:'string'}, list: {type:'boolean'}, check: {type:'boolean'}, reusable: {type:'boolean'} },
  allowPositionals:true
});

const index = new URL('../modules/software/catalog.json',import.meta.url);
const records=JSON.parse(readFileSync(index,'utf8'));
if(!['9:16','16:9'].includes(values.aspect))throw Error('画幅应为 16:9 或 9:16');
const embedded = fileURLToPath(new URL('./ui-operation-animations/',index));
const root = values.root ? resolve(values.root) :
  existsSync(join(embedded,'projects')) ? embedded : null;
const verified=new Map();
if(root&&existsSync(root)&&existsSync(embedded)&&realpathSync(root)===realpathSync(embedded)
  &&(values.check||records.some(a=>a.status==='approved'))){
  const {catalog:validate}=await import('./check-catalog.mjs');
  for(const row of validate().data.assets)verified.set(row.id,row);
}
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[\s，。、“”‘’：；！？]/gu,'');
const query = normalize(positionals.join(' '));
if (!query && !values.list && !values.check) {
  throw new Error('给一条操作口播，或使用 --list 列出全部、--check 核验本地文件。');
}
function usable(path) {
  const file = statSync(path,{throwIfNoEntry:false});
  return file?.isFile() && file.size>0;
}
const {portraits}=existsSync(new URL('./ui-operation-animations/runtime/portrait.mjs',index))?
  await import('../modules/software/ui-operation-animations/runtime/portrait.mjs'):{portraits:{}};
const inPackage=root&&existsSync(root)&&existsSync(embedded)&&realpathSync(root)===realpathSync(embedded);
const validator=values.check&&root&&!inPackage?await import('./demo-check.mjs'):null;
function lookup(record) {
  const {id,summary:action,version,usage,seconds}=record;
  const app=record.app&&query.includes(normalize(record.app))?record.app:null;
  const segments=record.segments.map(({terms,...segment})=>{
    const hit=terms.map(normalize).filter(t=>query.includes(t)).sort((a,b)=>b.length-a.length)[0];
    return {...segment,hit};
  }).filter(s=>s.hit);
  const hits=segments.map(s=>s.hit);
  // A software name alone is a weak hint. Count at most one phrase per action.
  const score=hits.reduce((sum,t)=>sum+Math.min(6,t.length),0)+(app?(hits.length?6:1):0);
  const vertical=values.aspect==='9:16';
  const preview=vertical?record.vertical:record.preview;
  const missing=preview?[]:['缺少 9:16 预览，需要改版'];
  const item={id,action,hits,score,version,usage,seconds,app:record.app,segments:values.list?record.segments:segments,
    aspect:values.aspect,available:record.vertical?['16:9','9:16']:['16:9'],missing,
    portraitRenderer:!!(inPackage&&portraits[id]),
    status:verified.get(id)?.status??'unverified',canReuse:false,scope:'仅供参考'};
  if(!root) return {...item,missing:[...missing,'未挂载操作样片库']};
  const local=p=>{
    const prefix='modules/software/ui-operation-animations/';
    if(!p.startsWith(prefix)||p.includes('..')||p.includes('\\'))throw Error('索引路径异常 '+p);
    return join(root,p.slice(prefix.length));
  };
  const base=join(root,'projects',id);
  const source=local(record.source);
  const video=preview&&local(preview);
  const review = join(base,'review','review.mjs');
  const sound = join(base,'source','sound.mjs');
  const required = [source,...(video?[video]:[]),review,join(base,'source','scene.css'),join(base,'source','mouse-clicks.wav')];
  if(id.endsWith('github-install')) required.push(sound);
  missing.push(...required.filter(path=>!usable(path)));
  const frames=record.keyframes.map(({time,path})=>({time,path:local(path)}));
  for(const {path} of frames)if(!usable(path))missing.push(path);
  if(validator&&!missing.length)try{validator.checkDemo(record,local)}catch(e){missing.push(e.message)}
  if(!missing.length&&verified.get(id)?.canReuse&&resolve(video)===fileURLToPath(new URL('../'+preview,import.meta.url))
    &&resolve(source)===fileURLToPath(new URL('../'+record.source,import.meta.url))){
    item.canReuse=true;item.scope='已确认可复用';
  }
  return {...item,source,video,review,seconds,frames,missing,...(usable(sound)?{sound}:{})};
}
const all = records.map(lookup);
if(values.check){
  const issues = all.filter(item=>item.missing?.length).map(({id,missing})=>({id,missing}));
  if(!root) issues.push({missing:['未找到 ui-operation-animations，请用 --root 指定子模块目录']});
  if(root && existsSync(join(root,'projects'))){
    const indexed = new Set(all.map(item=>item.id));
    for(const path of readdirSync(join(root,'projects'), {recursive:true})){
      const name = path.replaceAll('\\','/');
      if(name.endsWith('/source/index.html') && !indexed.has(name.slice(0,-'/source/index.html'.length)))
        issues.push({unindexed:name});
    }
  }
  if(!root||issues.length) process.exitCode=1;
  console.log(JSON.stringify({root,projects:new Set(all.map(item=>item.id.split('/')[0])).size,
    variants:all.length,frames:all.reduce((n,item)=>n+(item.frames?.length??0),0),issues},null,2));
} else {
  const candidates=values.reusable?all.filter(item=>item.canReuse):all;
  const ranked = candidates.filter(item=>item.score>0).sort((a,b)=>b.score-a.score);
  const matches = values.list ? candidates : ranked.filter(item=>item.score>1 || ranked[0].score===1).slice(0,4);
  console.log(JSON.stringify({root,source:!root?'仅索引':inPackage?'内置库':'指定目录，仅供参考',mode:'合成示意候选',note:!matches.length?'未命中，按实际动作新做或换词查找。':
    !root?'未找到界面动画子模块，仅提供动作参考。':'时间为样片核对点，按本期口播重新定时。',matches},null,2));
}
