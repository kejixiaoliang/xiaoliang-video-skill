// Local short-form editing. All paths in a plan are relative to that plan.
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {parseArgs} from 'node:util';
import {speechPlan,splice} from '../runtime/speech-review.mjs';
import {reviewTerms} from '../runtime/term-review.mjs';
import {parseSrt} from './captions.mjs';
import {transcribe} from '../runtime/screen-speech.mjs';

const {values,positionals}=parseArgs({allowPositionals:true,options:{
  ffmpeg:{type:'string'},out:{type:'string'},python:{type:'string'},model:{type:'string'}
}});
if(!values.out||positionals.length!==1)throw Error('node scripts/edit-audio.mjs plan.json --out 新目录 [--ffmpeg 路径]');
const plan=resolve(positionals[0]),out=resolve(values.out),ff=values.ffmpeg||process.env.XL_FFMPEG||'ffmpeg';
function local(name){
  const p=resolve(dirname(plan),name);
  if(!statSync(p).isFile())throw Error('需要本地文件');
  return p;
}
function json(p){return JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''))}
const options=json(plan);
function save(name,obj){writeFileSync(join(out,name),JSON.stringify(obj,null,2)+'\n',{flag:'wx'})}
function run(args,input){
  const r=spawnSync(ff,['-nostdin','-v','error','-xerror','-n',...args],{input,windowsHide:true,maxBuffer:400*1024*1024});
  if(r.status!==0||r.error)throw Error(r.error?.message||r.stderr.toString());
  return r.stdout;
}
function decode(p,ch){
  const bytes=run(['-i',local(p),'-map','0:a:0','-ac',String(ch),'-ar','48000','-f','f32le','-']);
  if(!bytes.length||bytes.length>600*48000*4*ch)throw Error('请选用不超过十分钟的音频');
  return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
}
function wave(name,pcm,ch){
  run(['-f','f32le','-ar','48000','-ac',String(ch),'-i','-','-c:a','pcm_s24le',join(out,name)],
    Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength));
}
function subtitles(duration){
  const {cues,issues}=parseSrt(readFileSync(local(options.srt)),Math.round(duration*1000));
  if(issues.length)throw Error(JSON.stringify(issues));
  return cues;
}
function recognize(duration){
  if(!values.model||!values.python)throw Error('需转录 JSON 或 --python 与 --model 本地路径');
  const {cues,warnings}=transcribe(ff,local(options.voice),values.model,values.python,duration);
  save('warnings.json',warnings);
  const rows=cues.map(({start,end,text,words})=>({start:start/1000,end:end/1000,text,
    words:words.map(w=>({start:w.start/1000,end:w.end/1000,word:w.text,p:w.prob}))}));
  if(options.saveTranscript===true)save('transcript.json',rows);
  return rows;
}
mkdirSync(out);
switch(options.kind){
  case 'speech':{
    const pcm=decode(options.voice,1);
    const rows=options.transcript?json(local(options.transcript)):recognize(pcm.length/48000);
    const result=speechPlan(rows,pcm,48000,options);
    const indices=options.select??result.candidates.flatMap((c,i)=>c.decision==='preview'?[i]:[]);
    const {audio,...preview}=splice(result,pcm,48000,indices);
    save('speech.json',{...result,indices,preview});
    wave('original.wav',pcm.subarray(Math.round(result.from*48000),Math.round(result.to*48000)),1);
    wave('preview.wav',audio,1);
    console.log({candidates:result.candidates.length,indices,duration:preview.duration});
    break;
  }
  case 'terms':{
    const {duration}=options;
    const cues=subtitles(duration),tracks=(options.tracks??[]).map(p=>json(local(p)));
    if(options.voice)tracks.push(recognize(duration));
    const result=reviewTerms(cues,{...options,tracks});
    save('terms.json',result);
    console.log({cues:cues.length,issues:result.issues.length,suggestions:result.changes.length});
    break;
  }
  case 'sound':{
    const {scan,mix}=await import('../runtime/sound-design.mjs');
    const pcm=decode(options.voice,2),duration=pcm.length/96000;
    const cues=options.srt?subtitles(duration):[];
    const frames=options.video?run(['-i',local(options.video),'-map','0:v:0','-t',String(duration+.3),
      '-vf','fps=30,scale=96:54:flags=area,format=gray','-f','rawvideo','-']):null;
    const analysis=frames?scan(frames,duration,cues):[];
    const {audio,stem,...report}=mix(pcm,options,analysis);
    save('sound.json',{duration,analysis,...report});
    wave('effects.wav',stem,2);
    wave('mix.wav',audio,2);
    console.log({candidates:analysis.length,events:report.events.length,peak:report.peakDb});
    break;
  }
  default:throw Error('kind 应为 speech、terms 或 sound');
}
