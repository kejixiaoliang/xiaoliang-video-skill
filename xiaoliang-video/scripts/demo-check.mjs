// Read data only. An external project must never run its own review module during lookup.
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';

export function mediaInfo(file){
  const bytes=readFileSync(file);
  function boxes(parent,type){
    const results=[];
    for(let i=parent.start;i<parent.end;){
      let size=bytes.readUInt32BE(i),header=8;
      if(size===1){size=Number(bytes.readBigUInt64BE(i+8));header=16;}
      else if(!size)size=parent.end-i;
      if(size<header||i+size>parent.end)throw Error('Invalid MP4 box '+file);
      if(bytes.toString('ascii',i+4,i+8)===type)results.push({start:i+header,end:i+size});
      i+=size;
    }
    return results;
  }
  const one=(parent,type)=>{
    const [box]=boxes(parent,type);
    if(!box)throw Error('Missing MP4 '+type+' '+file);
    return box;
  };
  const moov=one({start:0,end:bytes.length},'moov');
  return boxes(moov,'trak').map(track=>{
    const mdia=one(track,'mdia'),handler=one(mdia,'hdlr').start;
    const kind=bytes.toString('ascii',handler+8,handler+12);
    const header=one(mdia,'mdhd').start,wide=bytes[header]===1,offset=header+(wide?20:12);
    const seconds=(wide?Number(bytes.readBigUInt64BE(offset+4)):bytes.readUInt32BE(offset+4))/bytes.readUInt32BE(offset);
    const end=one(track,'tkhd').end;
    const stbl=one(one(mdia,'minf'),'stbl');
    const samples=bytes.readUInt32BE(one(stbl,'stsz').start+8);
    return {kind,seconds,samples,width:bytes.readUInt32BE(end-8)/65536,height:bytes.readUInt32BE(end-4)/65536};
  });
}

export function checkDemo(item,path){
  const fail=reason=>{throw Error(reason+' '+item.id)};
  const [base,variant]=item.id.split('/');
  const folder='modules/software/ui-operation-animations/projects/'+item.id;
  if(!/^v\d{3,}$/.test(item.version)||(variant&&!variant.startsWith(item.version+'-'))||
    item.source!==folder+'/source/index.html'||posix.dirname(item.preview)!==folder+'/exports'||
    !posix.basename(item.preview).startsWith(base+'_')||!item.preview.endsWith('_16x9_'+item.version+'.mp4'))fail('导出路径或版本错误');
  const html=readFileSync(path(item.source),'utf8');
  if(Number(html.match(/id="scene"[^>]*data-duration="([\d.]+)"/)?.[1])!==item.seconds)fail('操作时长与索引不一致');
  const review=readFileSync(path(folder+'/review/review.mjs'),'utf8');
  const frames=[...review.matchAll(/^\s*\[['"]([\w-]+)['"],\s*(\d+(?:\.\d+)?)\s*,/gm)];
  if(!frames.length||frames.length!==item.keyframes.length||frames.some(([,key,time],i)=>
    item.keyframes[i].time!==Number(time)||item.keyframes[i].path!==folder+'/review/review-'+key+'.png')||
    !item.keyframes.some(f=>f.path===item.poster))fail('检查帧与索引不一致');
  if(!item.segments?.length||item.segments.some(({action,start,end,terms},i)=>!action?.trim()||
      start!==(i?item.segments[i-1].end:0)||!(end>start&&end<=item.seconds)||!terms?.length)||
      item.segments.at(-1).end!==item.seconds)fail('动作区间错误');
  for(const [file,w,h] of [[item.preview,1920,1080],[item.vertical,1080,1920]]){
    if(!file)continue;
    const tracks=mediaInfo(path(file)),video=tracks.find(t=>t.kind==='vide'),audio=tracks.find(t=>t.kind==='soun');
    if(!video||!audio||!audio.samples||video.width!==w||video.height!==h||
      video.samples!==Math.round(30*item.seconds)||!(Math.abs(video.seconds-item.seconds)<1/30)||
      !(Math.abs(audio.seconds-item.seconds)<.06))fail('媒体流与索引不一致 '+JSON.stringify(tracks));
  }
}
