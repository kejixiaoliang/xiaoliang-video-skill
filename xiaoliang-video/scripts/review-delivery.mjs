// Local evidence only. Automated checks never grant creative or publication approval.
import {createReadStream,readFileSync,writeFileSync,realpathSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {spawnSync} from 'node:child_process';
import {checkCaptions} from './captions.mjs';
import {selectBase} from './select-base.mjs';
import {portraitLayout} from '../runtime/portrait-safety.mjs';
import {scanPortrait} from './scan-portrait.mjs';
import {drawMotion} from '../runtime/editorial.mjs';
import assert from 'node:assert/strict';

const requireValue=(ok,why)=>{if(!ok)throw Error(why)};
const word=s=>typeof s==='string'&&!!s.trim();
const range=(a,b,max)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&a<b&&b<=max+.000001;
async function digest(file){
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(file))hash.update(chunk);
  return hash.digest('hex');
}

// Exercise production input guards without rendering customer content or claiming a pixel review.
export function checkTemplates(){
  const input={width:1920,height:1080};
  for(const aspect of ['9:16','16:9']){
    const words=[],images=[];
    const ctx=new Proxy({},{get:(_,key)=>(value)=>{
      if(key==='fillText')words.push(value);
      if(key==='drawImage')images.push(value);
    }});
    const canvas={width:aspect==='9:16'?1080:1920,height:aspect==='9:16'?1920:1080,getContext:()=>ctx};
    const draw=(id,assets,options={})=>drawMotion(canvas,id,aspect,4,options,assets);
    const subject={...input};
    draw('portrait-pip',{main:input,subject});
    assert.equal(words.length,0,'成片不应保留示例标题');
    assert.ok(images.includes(input)&&images.includes(subject),'需要本期主画面和人物');
    assert.throws(()=>draw('dual-proof',{main:input}),/second/);
    assert.throws(()=>draw('data-bars',{},{valueA:8,valueB:12,title:'比较',sub:'秒',labelA:'甲',labelB:'乙'}),/source/);
    assert.throws(()=>draw('guided-steps',{main:input,second:input}),/third/);
  }
  return {aspects:['9:16','16:9'],tested:['portrait-pip','dual-proof','data-bars','guided-steps']};
}

// Source and program times are in seconds. One ordered pass through a single speech source.
export function checkCuts(cuts,sourceSeconds,duration){
  requireValue(Array.isArray(cuts)&&cuts.length&&Number.isFinite(sourceSeconds)&&sourceSeconds>0,'缺少原声时长或剪点');
  let last=0,program=0;
  const map=[];
  for(const [i,c] of cuts.entries()){
    const {start,end,keep,reason,overlap=0}=c;
    requireValue(range(start,end,sourceSeconds)&&start>=last&&typeof keep==='boolean'&&word(reason),'检查原声区间、决定和理由 '+i);
    requireValue(keep||!['emphasis','correction','breath'].includes(c.role),'不能自动删除强调、最终纠正或必要呼吸 '+i);
    requireValue(Number.isFinite(overlap)&&overlap>=0&&(!overlap||(keep&&map.length&&overlap<end-start&&
      overlap<program-map.at(-1).programStart)),'交叠时长错误 '+i);
    last=end;
    if(!keep)continue;
    const programStart=program-overlap;
    program=programStart+end-start;
    map.push({sourceStart:start,sourceEnd:end,programStart,programEnd:program,overlap});
  }
  requireValue(map.length&&Math.abs(program-duration)<.001,'保留段累计时长与成片不符');
  return map;
}

export function checkShot(s,duration){
  requireValue(word(s.claim)&&word(s.action)&&word(s.result)&&word(s.source),'缺少主张、操作、结果或片源');
  requireValue(range(s.start,s.end,duration)&&range(s.sourceStart,s.sourceEnd,s.sourceSeconds)&&
    Number.isFinite(s.sourceSeconds),'核对节目和片源区间');
  const timed=Number.isFinite(s.actionAt)&&Number.isFinite(s.feedbackAt);
  requireValue((s.actionAt===null&&s.feedbackAt===null)||(timed&&s.start<=s.actionAt&&
    s.actionAt<=s.feedbackAt&&s.feedbackAt<s.end),'操作或反馈未落在镜头内');
  if(s.completedAt!=null)requireValue(timed&&Number.isFinite(s.completedAt)&&s.completedAt>=s.feedbackAt&&s.completedAt<s.end,'反馈前不能打勾');
  requireValue(['none','masked','pending'].includes(s.privacy)&&word(s.presenter),'需要记录敏感区与人物窗处理');
  if(s.privacy==='masked')requireValue(word(s.maskTracking),'记录滚动和浮层遮挡范围');
  requireValue(['original','added','none'].includes(s.sound),'声点处理缺失');
  if(s.sound==='added')requireValue(s.originalAudible===false,'避免叠加原点击声');
  if(s.sound!=='none')requireValue(timed&&Number.isFinite(s.soundAt)&&s.soundAt>=s.start&&s.soundAt<s.end,'声点越界');
  return {source:s.source,at:s.start,feedbackAt:s.feedbackAt,privacy:s.privacy,
    soundOffsetMs:s.sound==='none'?null:Math.round((s.soundAt-s.actionAt)*1000)};
}

function decode(ffmpeg,file){
  requireValue(isAbsolute(ffmpeg??''),'请指定本机 FFmpeg 绝对路径');
  const p=spawnSync(ffmpeg,['-nostdin','-hide_banner','-nostats','-xerror','-threads','4','-i',file,'-map','0:v:0','-map','0:a:0?',
    '-fps_mode','passthrough','-f','null','-'],{encoding:'utf8',windowsHide:true});
  const log=p.stderr??'',input=log.split('Output #')[0];
  const video=input.match(/Video:.*?\b(\d{2,})x(\d{2,})\b.*?([\d.]+) fps/);
  const duration=input.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const frames=Number(log.match(/frame=\s*(\d+)/)?.[1]);
  requireValue(!p.error&&p.status===0&&video&&duration&&frames>0,'无法完整解码或读取规格 '+file);
  const displayed=log.split('Output #')[1]?.match(/Video:.*?\b(\d{2,})x(\d{2,})\b/)??video;
  return {width:+displayed[1],height:+displayed[2],fps:+video[3],seconds:3600*duration[1]+60*duration[2]+Number(duration[3]),
    audio:/Audio:/.test(input),frames};
}

export async function review(plan,folder,ffmpeg){
  const {kind,duration,source,output}=plan,checks=[];
  requireValue(['speech','srt','screen','demo','audio-only','export'].includes(kind),'未知交付类型');
  requireValue(Number.isFinite(duration)&&duration>0,'duration 需要正秒数');
  const path=name=>realpathSync(resolve(folder,name));
  const add=(name,status,details)=>checks.push({name,status,details});
  const run=async(name,fn)=>{
    try{const data=await fn();add(name,'pass',data);return data}
    catch(e){add(name,'fail',e.message)}
  };
  const pending=(...names)=>names.forEach(name=>add(name,'untested'));
  const sources=new Map(),streams=new Map();
  const inspect=async name=>{
    requireValue(word(name),'缺少文件');
    const file=path(name);
    requireValue(statSync(file).isFile()&&statSync(file).size>0,'空文件 '+name);
    if(!sources.has(file))sources.set(file,await digest(file));
    return {file:name,sha256:sources.get(file)};
  };
  const base=await run('source',async()=>{
    const found=await inspect(source);
    if(plan.sourceSha256)requireValue(found.sha256===plan.sourceSha256,'片源 SHA-256 不符');
    return found;
  });
  if(!plan.sourceSha256)pending('source_identity');
  if(plan.templateGuards===true)await run('template_guards',checkTemplates);
  if(kind==='speech'||(kind==='screen'&&plan.cuts!=null)){
    await run('cut_map',()=>checkCuts(plan.cuts,plan.sourceSeconds,duration));
    pending('听删点、口型、语义和自然呼吸','创作者确认本版粗剪');
  }
  if(kind==='screen'){
    await run('shot_list',()=>{
      requireValue(Array.isArray(plan.shots)&&plan.shots.length,'缺少实录镜头表');
      requireValue(plan.shots.every((s,i)=>!i||s.start>=plan.shots[i-1].start),'实录镜头须按节目时间排列');
      return plan.shots.length;
    });
    for(const [i,s] of (Array.isArray(plan.shots)?plan.shots:[]).entries()){
      await run('shot_'+i,async()=>{
        const facts=checkShot(s,duration),actual=await inspect(s.source);
        if(s.sha256)requireValue(s.sha256===actual.sha256,'实录版本不符');
        if(ffmpeg){
          const key=path(s.source);
          if(!streams.has(key))streams.set(key,decode(ffmpeg,key));
          const stream=streams.get(key);
          requireValue(s.sourceEnd<=stream.seconds+1/stream.fps,'超出实际录屏时长');
          facts.actualSeconds=stream.seconds;
        }
        return {...facts,...actual};
      });
      if(!ffmpeg)pending('source_duration_'+i);
      if(!s?.sha256)pending('shot_identity_'+i);
      if(s?.actionAt==null)pending('feedback_timing_'+i);
      if(s?.privacy==='pending')pending('privacy_'+i);
    }
    pending('手机读数、原片与反馈逐镜对照','敏感区跟踪、人物遮挡和重复声点');
  }
  if(kind==='demo'){
    await run('simulation_label',()=>{
      requireValue(plan.synthetic===true&&typeof plan.narrationBound==='boolean','合成演示需要标明原声绑定情况');
      requireValue(word(plan.stop)&&Number.isFinite(plan.sourceCut)&&plan.sourceCut>0&&plan.sourceCut<=duration,'需要结果和截停秒点');
      return {synthetic:true,narrationBound:plan.narrationBound,stop:plan.stop,hold:duration-plan.sourceCut};
    });
    pending('确认末态可读且无后续操作声');
  }
  if(kind==='srt'||plan.captions){
    await run('caption_file',()=>inspect(plan.captions?.file));
    const c=await run('captions',()=>checkCaptions(path(plan.captions.file),{...plan.captions,durationMs:Math.round(duration*1000)}));
    if(c){
      checks.at(-1).status=c.structure;
      add('width',c.width,c.measurement??c.error);
    }else pending('width');
    pending('原声抽听与项目用词','烧录字形、遮挡和对比度');
  }
  if(kind!=='srt'&&(output||kind!=='speech')){
    const result=await run('output',async()=>{
      const f=await inspect(output);
      requireValue(base&&path(source)!==path(output),'需另存输出并核对片源');
      return f;
    });
    if(result&&ffmpeg)await run('decode',()=>{
      return decode(ffmpeg,path(output));
    });
    else pending('decode');
    const stream=checks.at(-1).status==='pass'?checks.at(-1).details:null;
    if(stream&&plan.target)await run('target',()=>{
      const {width,height,fps,audio}=plan.target??{};
      requireValue(Number.isFinite(fps)&&fps>0&&width===stream.width&&height===stream.height&&Math.abs(stream.fps-fps)<.01&&
        audio===stream.audio&&Math.abs(stream.seconds-duration)<=1/fps+.01,'输出规格或时长不符 '+JSON.stringify(stream));
      if(plan.target.frames!=null)requireValue(stream.frames===plan.target.frames,'帧数不符');
      return plan.target;
    });
    else if(!plan.target)add('target','fail','缺少成片规格');
    else pending('target');
    const picture=stream??plan.target;
    if(picture?.height>picture?.width){
      const geometry=await run('portrait_layout',()=>portraitLayout(picture.width,picture.height,duration,plan.portrait));
      if(geometry){
        if(!geometry.regions)checks.at(-1).status='untested';
        if(geometry.hitCount)checks.at(-1).status='fail';
        if(geometry.haloCount)pending('静音按钮半透明外圈接触，复看相应边线或字形');
      }
      if(stream){
        const pixels=await run('portrait_pixels',()=>scanPortrait(ffmpeg,path(output),stream,
          geometry?plan.portrait?.overlays:undefined));
        if(pixels?.pairedRisk)checks.at(-1).status='fail';
        if(pixels?.signals.length)add('portrait_review','untested','复看 signals 标出的帧，区分文字、边框与背景纹理');
      }else pending('portrait_pixels');
      pending('竖屏真机播放和控件位置');
    }
    if(kind==='audio-only'){
      await run('locked_tracks',()=>{
        requireValue(base&&result&&Array.isArray(plan.range)&&plan.range.length===2&&range(...plan.range,duration),'请核对底版、输出和允许修改的区间');
        return selectBase({file:path(source),compare:path(output),ffmpeg,'audio-only':true,range:plan.range.join(',')});
      });
      pending('试听替换内容和接缝','其他音轨和外置字幕');
    }
    if(kind==='export'){
      if(ffmpeg&&base&&stream)await run('resolution',()=>{
        const original=decode(ffmpeg,path(source));
        return {original,upscaled:stream.width>original.width||stream.height>original.height};
      });
      else pending('resolution');
      pending('音频、字幕和画面时序复看');
    }
  }else if(kind==='speech')pending('带原声试拼');
  return {kind,duration,checks,summary:Object.fromEntries(['pass','fail','untested'].map(k=>[k,checks.filter(c=>c.status===k).length])),
    creatorApproval:'not_assessed'};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {values,positionals}=parseArgs({allowPositionals:true,options:{out:{type:'string'},ffmpeg:{type:'string'}}});
  if(positionals.length!==1)throw Error('node scripts/review-delivery.mjs plan.json [--ffmpeg 绝对路径] [--out 新报告.json]');
  const file=resolve(positionals[0]),plan=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  const report=await review(plan,dirname(file),values.ffmpeg);
  const text=JSON.stringify(report,null,2)+'\n';
  if(values.out)writeFileSync(values.out,text,{flag:'wx'});else process.stdout.write(text);
  if(report.summary.fail)process.exitCode=1;
}
