// Read-only SRT checks. Neither cue text nor the user's font files leave this computer.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

function stamp(value){
  const m=/^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/.exec(value);
  if(!m)return NaN;
  return ((Number(m[1])*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4]);
}
export function parseSrt(bytes,durationMs){
  if(!Number.isSafeInteger(durationMs)||durationMs<=0)throw Error('需要正整数 durationMs');
  const issues=[],cues=[];
  let text,endMs=0;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r\n?/g,'\n').replace(/^\n+|\n+$/g,'')}
  catch{return {issues:[{cue:0,code:'utf8'}],cues,endMs}}
  if(!text.trim())issues.push({cue:0,code:'empty'});
  else for(const [i,block] of text.split(/\n(?:[ \t]*\n)+/).entries()){
    const [number,time='',...lines]=block.split('\n'),cue=i+1;
    const issue=code=>issues.push({cue,code});
    if(number!==String(cue))issue('index');
    if(lines.length!==1||!lines[0]?.trim()||/[\u0000\u2028\u2029]|\\[Nn]|<br\s*\/?>/i.test(lines[0]))issue('single_line');
    const parts=time.split(' --> '),[start,end]=parts.map(stamp);
    if(parts.length!==2||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){issue('timestamp');continue}
    if(start<endMs)issue('overlap');
    if(end<=start||end>durationMs)issue('range');
    endMs=Math.max(end,endMs);
    cues.push({cue,start,end,text:lines[0]??''});
  }
  return {issues,cues,endMs};
}

async function measure(cues,{font,fontSize,maxWidth,weight=600,stroke=0}){
  if(typeof font!=='string'||!/^[\p{L}\p{N} ._-]+$/u.test(font)||!font.trim()||
     ![fontSize,maxWidth,weight].every(n=>Number.isFinite(n)&&n>0)||weight>1000||
     !Number.isFinite(stroke)||stroke<0)throw Error('请核对本地字体、字号、字重、描边和最大字宽');
  const {withChrome}=await import('../modules/software/ui-operation-animations/runtime/browser-driver.mjs');
  return withChrome(async({run,send})=>{
    const widths=await run('(async()=>{const font='+JSON.stringify(font)+';'+
      'const face=new FontFace("Probe","local("+JSON.stringify(font)+")");await face.load();'+
      'const ctx=document.createElement("canvas").getContext("2d");'+
      'ctx.font='+JSON.stringify(weight+' '+fontSize+'px "' +font+ '"')+';await document.fonts.load(ctx.font);await document.fonts.ready;'+
      'return '+JSON.stringify(cues.map(c=>c.text))+'.map(t=>{const m=ctx.measureText(t);'+
      'return Math.ceil(Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)+'+2*stroke+')})})()');
    return {font,fontSize,maxWidth,weight,stroke,browser:(await send('Browser.getVersion')).product,
      widestPx:widths.reduce((n,w)=>Math.max(n,w),0),
      overflow:widths.flatMap((widthPx,i)=>widthPx>maxWidth?[{cue:cues[i].cue,startMs:cues[i].start,widthPx}]:[])};
  });
}

export async function checkCaptions(file,options){
  const {issues,cues,endMs}=parseSrt(readFileSync(file),options.durationMs);
  const result={file,cues:cues.length,endMs,durationMs:options.durationMs,issues,structure:issues.length?'fail':'pass',
    width:'untested',listening:'untested',burnIn:'untested'};
  if(!issues.length){
    const sample=[cues[0],cues[Math.floor(cues.length/2)],cues.at(-1),...cues.filter(c=>options.terms?.some(t=>c.text.includes(t)))];
    result.listenAt=[...new Set(sample)].map(({cue,start,end})=>({cue,start,end}));
    if(['font','fontSize','maxWidth','weight','stroke'].some(k=>options[k]!=null)){
      try{
        result.measurement=await measure(cues,options);
        result.width=result.measurement.overflow.length?'fail':'pass';
      }catch(e){result.width='fail';result.error='字体测量失败 '+e.message}
    }
  }
  return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    durationMs:{type:'string'},font:{type:'string'},fontSize:{type:'string'},weight:{type:'string'},
    maxWidth:{type:'string'},stroke:{type:'string'},terms:{type:'string',multiple:true}
  }});
  if(!positionals.length)throw Error('用法：node scripts/captions.mjs --durationMs 30000 [--font 字体 --fontSize 50 --maxWidth 846] 文件.srt');
  for(const k of ['durationMs','fontSize','maxWidth','weight','stroke'])if(k in values)values[k]=Number(values[k]);
  const results=[];
  for(const file of positionals){
    try{results.push(await checkCaptions(file,values))}
    catch(e){results.push({file,structure:'fail',error:e.message})}
  }
  console.log(JSON.stringify(results,null,2));
  if(results.some(r=>r.structure==='fail'||r.width==='fail'))process.exitCode=1;
}
