// Verify a demo or audio trial in a separate directory. Never promote it.
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fingerprint} from './asset-policy.mjs';

export function checkTrial(directory){
  const root=realpathSync(directory);
  const file=name=>{
    if(!name||isAbsolute(name)||/[:\\?#]/.test(name)||name.split('/').includes('..'))throw Error('试样路径不合法');
    const p=realpathSync(resolve(root,name)),rel=relative(root,p);
    if(isAbsolute(rel)||rel.startsWith('..'+sep)||!statSync(p).isFile()||!statSync(p).size)throw Error('试样文件不可用 '+name);
    return p;
  };
  const row=JSON.parse(readFileSync(file('trial.json'),'utf8'));
  if(!['draft','review'].includes(row.status)||row.approval||row.share||row.reuse!=='reference_only'
     ||!row.id||!/^v\d{3,}$/.test(row.version)||!row.usage||!(row.seconds>0&&Number.isFinite(row.seconds)))
    throw Error('试样需要版本、用途、时长和仅供参考状态');
  file(row.source);
  const preview=readFileSync(file(row.preview));
  if(row.kind==='demo'){
    const html=readFileSync(file(row.source),'utf8');
    if(!row.keyframes?.length||!Array.isArray(row.keyframes)||preview.toString('ascii',4,8)!=='ftyp'
       ||Number(html.match(/id="scene"[^>]*data-duration="([\d.]+)"/)?.[1])!==row.seconds)
      throw Error('核对操作预览、时长和检查帧');
    file(row.poster);
    let last=-1;
    for(const frame of row.keyframes){
      if(!(frame.time>=0&&frame.time>last&&frame.time<row.seconds))throw Error('检查帧时点');
      file(frame.path);last=frame.time;
    }
  }else if(row.kind==='audio'){
    if(preview.toString('ascii',0,4)!=='RIFF'||preview.toString('ascii',8,12)!=='WAVE'
       ||preview.readUInt32LE(24)!==48000||preview.readUInt16LE(22)!==1||preview.readUInt16LE(34)!==16
       ||Math.abs((preview.length-44)/96000-row.seconds)>.001)throw Error('检查 48 kHz 单声道 WAV');
  }else throw Error('仅支持 demo 和 audio，动效另走 motion-review');
  const contentSha256=fingerprint(row,file);
  if((row.status==='review'||row.contentSha256)&&row.contentSha256!==contentSha256)throw Error('试样指纹缺失或变化');
  return {id:row.id,version:row.version,status:row.status,contentSha256,canShare:false,canReuse:false};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  console.log(JSON.stringify(checkTrial(process.argv[2]),null,2));
