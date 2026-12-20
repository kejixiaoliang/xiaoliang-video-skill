// Read-only lookup. Never import a project's JS or run commands from a narration.
import { existsSync, readdirSync, readFileSync, statSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  options: { root: {type:'string'}, list: {type:'boolean'}, check: {type:'boolean'}, reusable: {type:'boolean'} },
  allowPositionals:true
});

const index = new URL('../modules/software/catalog.json',import.meta.url);
const records=JSON.parse(readFileSync(index,'utf8'));
const catalog = records.map(({id,summary,tags,preview}) =>
  [id,summary,tags.join(' '),preview.split('/').at(-1).slice(id.split('/')[0].length+1,-4)]);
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
function lookup([id, action, terms, suffix='review_16x9_v001']) {
  const hits = terms.split(' ').filter(term=>query.includes(term));
  // An action like “整理桌面” matters more than a shared app name.
  const score = hits.reduce((sum,term)=>sum+(['codex','浏览器','解压'].includes(term)?1:Math.min(term.length,6)),0);
  const record=records.find(r=>r.id===id);
  const item = {id,action,hits,score,version:record.version,usage:record.usage,
    status:verified.get(id)?.status??'unverified',canReuse:false,scope:'仅供参考'};
  if(!root) return item;
  const base = join(root,'projects',id);
  const source = join(base,'source','index.html');
  const video = join(base,'exports',id.split('/')[0]+'_'+suffix+'.mp4');
  const review = join(base,'review','review.mjs');
  const sound = join(base,'source','sound.mjs');
  const required = [source,video,review,join(base,'source','scene.css'),join(base,'source','mouse-clicks.wav')];
  if(id.endsWith('github-install')) required.push(sound);
  const missing = required.filter(path=>!usable(path));
  const html = usable(source) ? readFileSync(source,'utf8') : '';
  const seconds = Number(html.match(/id="scene"[^>]*data-duration="([\d.]+)"/)?.[1]);
  const samples = usable(review) ? readFileSync(review,'utf8') : '';
  const frames = [...samples.matchAll(/^\s*\[['"]([\w-]+)['"],\s*(\d+(?:\.\d+)?)\s*,/gm)]
    .map(([,key,time])=>({time:Number(time),path:join(base,'review','review-'+key+'.png')}));
  for(const {time,path} of frames) if(!usable(path)||time<0||time>=seconds) missing.push(path);
  if(!frames.length||!(seconds>0)) missing.push('无法读取样片时长或检查帧');
  if(!missing.length&&verified.get(id)?.canReuse&&resolve(video)===fileURLToPath(new URL('../'+record.preview,import.meta.url))
    &&resolve(source)===fileURLToPath(new URL('../'+record.source,import.meta.url))){
    item.canReuse=true;item.scope='已确认可复用';
  }
  return {...item,source,video,review,seconds,frames,missing,...(usable(sound)?{sound}:{})};
}
const all = catalog.map(lookup);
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
  console.log(JSON.stringify({root,mode:'合成示意候选',note:!matches.length?'未命中，按实际动作新做或换词查找。':
    !root?'未找到界面动画子模块，仅提供动作参考。':'时间为样片核对点，按本期口播重新定时。',matches},null,2));
}
