import {checkDemo} from './demo-check.mjs';
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {permissions} from './asset-policy.mjs';
import {isAbsolute,relative,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const home=fileURLToPath(new URL('../',import.meta.url));
export function catalog(base=home) {
  const root=realpathSync(base), seen=new Set(),files=new Set(), docs={};
  function path(name){
    if(!name || /[:\\?#]/.test(name)||isAbsolute(name)||name.split('/').some(s=>!s||s==='..'))throw Error('Invalid skill path '+name);
    const p=realpathSync(resolve(root,name)),r=relative(root,p);
    if(r.startsWith('..'+sep)||isAbsolute(r)||!statSync(p).isFile()||!statSync(p).size)throw Error('Invalid file '+name);
    files.add(name);return p;
  }
  const read=name=>readFileSync(path(name),'utf8');
  const meta=JSON.parse(read('catalog.json')), style=JSON.parse(read(meta.style.profile));
  if(style.alias!==meta.style.name||style.name!==meta.style.fullName||style.status!=='approved')throw Error('风格与索引不一致');
  for(const ref of meta.rules)docs[ref]=read(ref);
  const assets=[];
  const specs=JSON.parse(read('runtime/shots.json'));
  const shots=new Map(specs.map(s=>[s.id,s]));
  if(shots.size!==specs.length||specs.some(s=>s.kind!=='template'))throw Error('镜头应为唯一的模板定义');
  for(const group of meta.modules){
    if(seen.has(group.id))throw Error(group.id);seen.add(group.id);
    docs[group.guide]=read(group.guide);
    for(const item of JSON.parse(read(group.catalog))){
      if(!item.id||seen.has(item.id)||!item.title||!item.summary||!item.version||!item.usage||!Array.isArray(item.tags)||!['audio','demo','motion'].includes(item.kind)||!(item.seconds>0))throw Error('素材记录错误 '+item.id);
      seen.add(item.id);
      if(item.kind==='demo'&&(!Array.isArray(item.keyframes)||!item.keyframes.length))throw Error('缺少操作检查帧 '+item.id);
      if(item.kind==='demo')checkDemo(item,path);
      path(item.source);path(item.preview);
      if(item.kind!=='audio')path(item.poster);
      if(item.vertical)path(item.vertical);
      let last=-1;
      for(const frame of item.keyframes??[]){
        if(!(frame.time>=0 && frame.time>last && frame.time<item.seconds))throw Error('检查帧次序 '+item.id);
        path(frame.path);last=frame.time;
      }
      const access=permissions(item,path);
      if(item.kind==='motion'){
        if(item.status!=='approved'||!item.vertical)throw Error('动效缺少确认记录 '+item.id);
        for(const key of ['poster','preview','vertical']){
          if(!item[key].startsWith('modules/'+group.id+'/assets/'+item.id+'/'+item.version+'/')||
            createHash('sha256').update(readFileSync(path(item[key]))).digest('hex')!==item.sha256?.[key])throw Error('正式动效路径或哈希异常 '+item.id);
        }
      }
      const row={...item,module:group.id,...access};
      if(item.kind==='demo')row.origin='软件操作项目导出 · 本地 HTML 全动画，含操作音效。';
      if(item.kind==='audio')row.origin='本地合成 · 由 Skill 音频脚本生成 WAV。';
      if(item.kind==='motion'){
        const folder='modules/'+group.id+'/assets/'+item.id+'/'+item.version;
        if(!/^v\d{3,}$/.test(item.version)||item.source!==folder+'/runtime/editorial.mjs'||item.config!==folder+'/runtime/shots.json')throw Error('缺少版本源码 '+item.id);
        const shot=JSON.parse(read(item.config)).find(s=>s.id===item.id);
        if(!shot||!item.origin||!item.vertical||shot.defaults.duration!==item.seconds)throw Error('动效参数缺失 '+item.id);
        row.parameters=shot.defaults;
        row.samples=Object.values(shot.assets);
        for(const file of row.samples)path(file);
        shots.delete(item.id);
      }
      if(item.kind==='audio'){
        const a=readFileSync(path(item.preview)),n=(a.length-44)/2;
        if(a.toString('ascii',0,4)!=='RIFF'||Math.abs(n/48000-item.seconds)>.001)throw Error('WAV '+item.id);
        const peaks=Array.from({length:65},(_,i)=>{
          let m=0;
          for(let j=Math.floor(i*n/65);j<Math.floor((i+1)*n/65);j++)m=Math.max(m,Math.abs(a.readInt16LE(44+2*j)));
          return m;
        });
        row.peaks=peaks.map(x=>Math.round(100*Math.sqrt(x/Math.max(...peaks,1))));
      }
      assets.push(row);
    }
  }
  return {data:{...meta,colors:style.colors,assets,docs},files};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {data,files}=catalog();
  if(process.argv.includes('--public')){
    const blocked=data.assets.filter(a=>!a.canShare);
    if(blocked.length)throw Error('未获公开确认 '+blocked.map(a=>a.id).join(', '));
  }
  console.log({version:data.version,modules:data.modules.length,assets:data.assets.length,reusable:data.assets.filter(a=>a.canReuse).length,shareable:data.assets.filter(a=>a.canShare).length,documents:Object.keys(data.docs).length,files:files.size});
}
