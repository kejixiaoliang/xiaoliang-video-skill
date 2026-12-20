// Local Node.js + FFmpeg. No source edits, shell interpolation, downloads or generated clicks.
import {parseArgs} from 'node:util';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,statSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {parseSrt} from './captions.mjs';
import {motionDetector} from '../runtime/screen-motion.mjs';
import {transcribe} from '../runtime/screen-speech.mjs';
import {planCamera,geometry} from '../runtime/screen-camera.mjs';

function local(name){
  const file=resolve(name);
  if(!statSync(file).isFile())throw Error('需要本机文件');
  return file;
}
async function hash(file){
  const h=createHash('sha256');
  for await(const chunk of createReadStream(file))h.update(chunk);
  return h.digest('hex');
}
function command(ff,args){
  const p=spawnSync(ff,['-hide_banner','-nostdin','-nostats','-xerror',...args],{encoding:'utf8',windowsHide:true});
  if(p.error)throw p.error;
  if(p.status!==0)throw Error('FFmpeg 失败 '+p.stderr.slice(-900));
  return p.stderr;
}
function probe(ff,file,audio=false){
  const log=command(ff,['-i',file,'-map',audio?'0:a:0':'0:v:0','-t','0.04','-f','null','-']).split('Stream mapping:')[0];
  const d=log.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if(!d)throw Error('需要具有时长的本地视频或音频');
  const duration=+d[1]*3600+ +d[2]*60+ +d[3];
  if(audio)return duration;
  const v=log.match(/Video:.*?\b(\d{2,})x(\d{2,})\b.*?([\d.]+) fps/);
  if(!v||/rotation of (?!-?0\.00 )/.test(log)||/SAR (?!1:1 |0:1 )/.test(log))
    throw Error('请先转正画面并规范为方形像素');
  return {width:+v[1],height:+v[2],sourceFps:+v[3],duration,audio:log.includes('Audio:')};
}
async function scan(ff,file,meta,limit=640){
  const w=Math.min(limit,meta.width),h=Math.round(w*meta.height/meta.width);
  const detect=motionDetector(w,h);
  const proc=spawn(ff,['-nostdin','-v','error','-xerror','-i',file,'-map','0:v:0','-vf',
    'setpts=PTS-STARTPTS,fps=10,scale='+w+':'+h+':flags=area,format=rgb24','-f','rawvideo','pipe:1'],
    {stdio:['ignore','pipe','pipe'],windowsHide:true});
  const done=once(proc,'close');done.catch(()=>{});
  let error='',filled=0;
  const frame=Buffer.alloc(w*h*3),samples=[];
  proc.stderr.on('data',b=>error=(error+b).slice(-900));
  try{
    for await(const chunk of proc.stdout){
      for(let offset=0;offset<chunk.length;){
        const take=Math.min(frame.length-filled,chunk.length-offset);
        chunk.copy(frame,filled,offset,offset+take);
        offset+=take;filled+=take;
        if(filled===frame.length){samples.push(detect(frame));filled=0}
      }
    }
    const [code]=await done;
    if(code||filled||!samples.length)throw Error('解码不完整 '+error);
    if(Math.abs(samples.length/10-meta.duration)>.15)throw Error('画面与容器时长不一致，请先无损分离画面并校准时间轴');
    // Thin borders vanish at 640 px. Retry from the original, admitting only
    // outlined arrows. Do not replace an existing highlighter or solid shape.
    if(limit===640&&meta.width>800&&
       samples.filter(s=>s.outline||s.kind==='highlight').length<samples.length*.89){
      const fine=await scan(ff,file,meta,1920);
      return samples.map((s,i)=>s.kind!=='highlight'&&!s.outline&&fine[i]?.outline?
        {...fine[i],active:s.active}:s);
    }
    return samples;
  }catch(e){proc.kill();throw e}
}

// Four boundaries of a single moving rectangle. FFmpeg samples the source at
// fractional coordinates. A balanced expression tree avoids deep linear nesting.
export function filterGraph(plan){
  const {keys,width,height,fps}=plan;
  // perspective's output counter is one-based. The camera plan and the
  // first frame after fps use zero-based time, including on hard cuts.
  function expr(axis,edge){
    const pos=k=>(k.view[axis]+edge*k.view[axis+2])*(axis?height:width);
    function tree(lo,hi){
      if(lo===hi){
        if(!lo||keys[lo].cut)return String(pos(keys[lo]));
        const k=keys[lo],a=pos(keys[lo-1]),b=pos(k);
        if(a===b)return String(a);
        const u='clip(((on-1)/'+fps+'-'+k.start+')/'+(k.end-k.start)+',0,1)';
        return '(st(0,'+u+');'+a+'+('+ (b-a) +')*ld(0)^3*(10+ld(0)*(-15+6*ld(0))))';
      }
      const mid=(lo+hi)>>1;
      return 'if(lt(on-1,'+Math.ceil(keys[mid+1].start*fps-1e-7)+'),'+tree(lo,mid)+','+tree(mid+1,hi)+')';
    }
    return tree(0,keys.length-1);
  }
  const corners=[0,1,2,3].map(i=>"x"+i+"='"+expr(0,i%2)+"':y"+i+"='"+expr(1,i>>1)+"'").join(':');
  return '[0:v:0]setpts=PTS-STARTPTS,fps='+fps+',perspective=sense=source:eval=frame:'+corners+
    ',scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p[portrait]';
}
async function main(){
  const {values:v}=parseArgs({options:{
    ffmpeg:{type:'string',default:process.env.XL_FFMPEG||'ffmpeg'},video:{type:'string'},out:{type:'string'},
    srt:{type:'string'},guide:{type:'string'},voice:{type:'string'},fps:{type:'string',default:'60'},
    'asr-model':{type:'string'},python:{type:'string'},
    'keep-audio':{type:'boolean'},'plan-only':{type:'boolean'}
  }});
  if(!v.video||!v.out)throw Error('用法：node scripts/smart-reframe.mjs --video 本地录屏 --out 新目录 [--srt 口播.srt | --asr-model 本机模型目录 --python 解释器] [--guide 区域.json] [--voice 原声.wav | --keep-audio] [--fps 30|60] [--plan-only]');
  if(v.voice&&v['keep-audio'])throw Error('口播与录屏源声不能同时选取');
  if(v['asr-model']&&v.srt)throw Error('自动识别和已对齐 SRT 请选择一种');
  if(v.python&&!v['asr-model'])throw Error('指定 Python 时需提供 --asr-model');
  const file=local(v.video),ff=v.ffmpeg,out=resolve(v.out),fps=Number(v.fps);
  const meta=probe(ff,file);
  geometry(meta.width,meta.height);
  if(![30,60].includes(fps)||meta.duration<.3)throw Error('请指定 30 或 60 fps，使用至少 0.3 秒的片段');
  if(v['keep-audio']&&!meta.audio)throw Error('录屏没有音轨');
  const voice=v.voice&&local(v.voice);
  if(voice&&Math.abs(probe(ff,voice,true)-meta.duration)>.08)throw Error('口播与录屏必须预先对齐');
  if(v['asr-model']&&!voice&&!meta.audio)throw Error('语音识别需要 --voice 或录屏原声');
  const asr=v['asr-model']?transcribe(ff,voice??file,v['asr-model'],v.python??'python',meta.duration):null;
  const srt=v.srt?parseSrt(readFileSync(local(v.srt)),Math.round(meta.duration*1000)):{issues:[],cues:asr?.cues??[]};
  if(srt.issues.length)throw Error('字幕不合法 '+JSON.stringify(srt.issues.slice(0,5)));
  const guide=v.guide?JSON.parse(readFileSync(local(v.guide),'utf8').replace(/^\uFEFF/,'')):[];
  const samples=await scan(ff,file,meta);
  const plan=planCamera({...meta,samples,cues:srt.cues,guide,fps});
  plan.source={sha256:await hash(file),fps:meta.sourceFps,hasAudio:meta.audio};
  plan.audio=voice?'voice':v['keep-audio']?'source':'muted';
  if(voice)plan.voiceSha256=await hash(voice);
  plan.cues=srt.cues.length;
  plan.speechSource=asr?'local-asr':v.srt?'srt':'none';
  if(asr)plan.flags.push(...asr.warnings);
  plan.review=['privacy','reading_size','pointer_visibility','action_and_feedback','voice_sync'];
  plan.detector=samples.reduce((a,s)=>{a[s.kind]=(a[s.kind]??0)+1;return a},{});
  plan.pointers=samples.flatMap((s,i)=>['highlight','arrow'].includes(s.kind)?
    [{time:(i+.5)/10,x:s.x,y:s.y,right:s.right,kind:s.kind,outline:!!s.outline}]:[]);
  mkdirSync(out);
  const save=(name,data)=>writeFileSync(join(out,name),data,{flag:'wx'});
  save('camera.json',JSON.stringify(plan,null,2)+'\n');
  const graph=join(out,'camera.ffgraph');
  save('camera.ffgraph',filterGraph(plan));
  console.log(JSON.stringify({keys:plan.keys.length,flags:plan.flags,stat:plan.stat,detector:plan.detector,audio:plan.audio}));
  if(v['plan-only'])return;
  const dest=join(out,'portrait.mp4');
  command(ff,['-n','-i',file,...(voice?['-i',voice]:[]),'-filter_complex_script',graph,'-map','[portrait]',
    ...(plan.audio==='muted'?['-an']:['-map',voice?'1:a:0':'0:a:0','-c:a','aac','-b:a','160k']),
    '-map_metadata','-1','-map_chapters','-1','-c:v','libx264','-preset','fast','-crf','16','-movflags','+faststart',dest]);
  const result=probe(ff,dest);
  const log=command(ff,['-i',dest,'-map','0:v:0','-map','0:a:0?','-f','null','-']);
  const frames=Number(log.match(/frame=\s*(\d+)/)?.[1]);
  if(result.width!==1080||result.height!==1920||result.sourceFps!==fps||
    Math.abs(frames-plan.stat.frames)>1||Math.abs(result.duration-meta.duration)>.1||result.audio!==(plan.audio!=='muted'))
    throw Error('导出规格或音轨检查失败');
  save('verified.json',JSON.stringify({...result,frames,sha256:await hash(dest)},null,2)+'\n');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  main().catch(e=>{console.error(e.message);process.exitCode=1});
}
