// Read-only verification. Neither a successful render nor an export filename grants approval.
import {createHash} from 'node:crypto';
import {createReadStream,readFileSync,realpathSync,statSync} from 'node:fs';
import {basename,resolve,relative,isAbsolute,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {execFileSync} from 'node:child_process';

const versionId=/^v\d{3,}$/;
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
function inside(base,name){
  if(!nonempty(name)||isAbsolute(name))throw Error('需要项目内相对路径');
  const path=realpathSync(resolve(base,name)),rel=relative(base,path);
  if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('文件不在本项目内');
  return path;
}
async function hash(file){
  if(!statSync(file).isFile()||!statSync(file).size)throw Error('底版文件为空或不可读');
  const h=createHash('sha256');
  for await(const chunk of createReadStream(file))h.update(chunk);
  return h.digest('hex');
}
function compareMix(base,result,opts){
  if(!opts.compare)return result;
  if(!opts['audio-only']||!isAbsolute(opts.ffmpeg??''))throw Error('复验需要 --audio-only 和 --ffmpeg 绝对路径');
  const after=realpathSync(opts.compare);
  if(after===base)throw Error('请使用另存的新文件');
  const [start,end]=result.changeSeconds;
  const run=(file,args)=>execFileSync(opts.ffmpeg,['-v','error','-xerror','-nostdin','-copyts','-i',file,
    ...args,'-f','framehash','-hash','sha256','pipe:1'],{encoding:'utf8',windowsHide:true,maxBuffer:128*1024*1024});
  const same=(args,key)=>{
    const a=run(base,args),b=run(after,args);
    if(!/^0,/m.test(a)||a!==b)throw Error('局部配音不一致或无有效样本 '+key);
    result.checks.push(key);
  };
  same(['-map','0:v','-map','0:s?','-c','copy'],'video_and_embedded_subtitle_packets_pts');
  const audio=['-map','0:a:0','-c:a','pcm_f32le'];
  if(start>0)same([...audio,'-af','atrim=end='+start],'audio_before');
  same([...audio,'-af','atrim=start='+end],'audio_after');
  const insideArgs=[...audio,'-af','atrim=start='+start+':end='+end,'-f','hash'];
  const payload=file=>execFileSync(opts.ffmpeg,['-v','error','-xerror','-nostdin','-copyts','-i',file,...insideArgs,
    '-hash','sha256','pipe:1'],{encoding:'utf8',windowsHide:true});
  if(payload(base)===payload(after))throw Error('指定区间内第一音轨未改变，不能认定补录已替换');
  result.checks.push('first_audio_changed_inside');
  result.pendingChecks=['verify_replacement_content','other_audio_tracks_if_present','external_subtitles_if_present','listen_to_joins'];
  return result;
}
export async function selectBase(opts){
  const {project,version,approved,file}=opts;
  if(Number(!!approved)+Number(!!version)+Number(!!file)!==1)
    throw Error('只选一种底版：--project 目录 --approved 或 --project 目录 --version vNNN 或 --file 明确指定的文件');
  const result={operation:'copy',approvalInherited:false,outputStatus:'pending_creator_review',
    videoBase:null,subtitleBase:null,audioBase:null,snapshot:null,checks:[]};
  if(opts['audio-only']){
    const range=(opts.range??'').split(',').map(Number);
    if(!/^\d+(\.\d+)?,\d+(\.\d+)?$/.test(opts.range)||!range.every(Number.isFinite)||range[0]>=range[1])
      throw Error('局部配音需要 --range 起秒,止秒');
    Object.assign(result,{operation:'audio-only',changeSeconds:range,locked:['video','subtitles','audio-outside-range'],
      pendingChecks:['video_packets_and_pts','subtitle_timing','outside_audio','verify_replacement_content','listen_to_joins']});
  }else if(opts.range)throw Error('--range 仅用于局部配音');
  if(file){
    if(project)throw Error('--file 不读取或继承项目审批');
    return compareMix(realpathSync(file),{...result,selection:'explicit-file',file:realpathSync(file),sha256:await hash(file),
      baseStatus:'unverified',checks:['sha256-calculated']},opts);
  }
  if(!project||version&&!versionId.test(version))throw Error('请提供项目目录和有效版本');
  const root=realpathSync(project);
  const read=p=>JSON.parse(readFileSync(inside(root,p),'utf8').replace(/^\uFEFF/,''));
  const info=read('project.json'),plan=read('plans/approval.json');
  if(!info.id||info.id!==plan.project_id||basename(root)!==info.id)throw Error('项目 ID 不一致');
  // History is chronological. The current final entry supersedes all earlier decisions for its version.
  const latest=new Map();
  for(const entry of [...(plan.history??[]),plan.final]){
    if(!entry||!versionId.test(entry.review_version)||entry.stage&&entry.stage!=='P7')continue;
    if(entry!==plan.final&&entry.stage!=='P7'&&entry.scope!=='final'&&entry.status==='approved'){
      latest.delete(entry.review_version);
      continue;
    }
    latest.delete(entry.review_version);
    latest.set(entry.review_version,entry);
  }
  const chosen=approved?[...latest.values()].reverse().find(e=>e.status==='approved'&&(!e.scope||e.scope==='final')):latest.get(version);
  if(!chosen)throw Error(approved?'未找到无条件通过的 P7 成片记录，需明确底版或补充确认':'未找到指定版本的成片记录，请明确指定文件');
  const v=chosen.review_version;
  const confirmed=chosen.status==='approved'&&(!chosen.scope||chosen.scope==='final')&&nonempty(chosen.reviewer)
    &&nonempty(chosen.reviewed_on??chosen.reviewed_at);
  if(approved&&!confirmed)throw Error('成片缺少审阅人、日期或确认范围');
  if(!/^exports\/[^/\\]+$/.test(chosen.export??'')||!/^[0-9a-f]{64}$/i.test(chosen.sha256??''))
    throw Error('底版缺少导出路径或 SHA-256');
  const path=inside(root,chosen.export);
  const suffix=basename(path).match(/_(v\d{3,})(?:_r\d+)?\.[^.]+$/i);
  if(suffix&&suffix[1]!==v)throw Error('成片版本与审批记录冲突');
  const digest=await hash(path);
  if(digest!==chosen.sha256.toLowerCase())throw Error('底版 SHA-256 不一致，停止交付');
  return compareMix(path,{...result,project:info.id,selection:approved?'approved':'explicit-version',version:v,
    file:chosen.export,sha256:digest,baseStatus:confirmed?'approved':chosen.status==='approved'?'unverified':chosen.status??'unverified',
    approvalScope:confirmed?'P7 final':null,videoBase:chosen.video_base??null,subtitleBase:chosen.subtitle_base??null,
    audioBase:chosen.audio_base??null,snapshot:chosen.snapshot??null,checks:['project','record','sha256']},opts);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{
    const {values}=parseArgs({options:{project:{type:'string'},version:{type:'string'},approved:{type:'boolean'},
      file:{type:'string'},'audio-only':{type:'boolean'},range:{type:'string'},compare:{type:'string'},ffmpeg:{type:'string'}}});
    console.log(JSON.stringify(await selectBase(values),null,2));
  }catch(error){console.error(error.message);process.exitCode=1}
}
