// Optional local recognizer. Only the decoded first audio stream is passed to
// the Python process. No model lookup, transcript file or user code in arguments.
import {spawnSync} from 'node:child_process';
import {statSync} from 'node:fs';
import {resolve,join} from 'node:path';

const recognize=String.raw`
import json, sys
import numpy as np
from faster_whisper import WhisperModel
audio=np.frombuffer(sys.stdin.buffer.read(),dtype='<i2').astype(np.float32)/32768
model=WhisperModel(sys.argv[1],device="cpu",compute_type="int8",cpu_threads=6,local_files_only=True)
segments,_=model.transcribe(audio,language="zh",beam_size=5,condition_on_previous_text=False,word_timestamps=True,vad_filter=True)
print(json.dumps([dict(logprob=float(s.avg_logprob),silence=float(s.no_speech_prob),
    words=[[float(w.start),float(w.end),w.word,float(w.probability)] for w in s.words or []])
    for s in segments],ensure_ascii=False,allow_nan=False))
`;

export function transcribe(ff,audio,directory,python,duration){
  const root=resolve(directory);
  for(const name of ['model.bin','tokenizer.json','config.json']){
    if(!statSync(join(root,name),{throwIfNoEntry:false})?.isFile())throw Error('缺少本机 faster-whisper 模型文件 '+name);
  }
  const pcm=spawnSync(ff,['-v','error','-nostdin','-xerror','-i',audio,'-map','0:a:0','-ac','1','-ar','16000','-f','s16le','-'],
    {windowsHide:true,maxBuffer:Math.ceil((duration+2)*32000)});
  if(pcm.error||pcm.status!==0||!pcm.stdout.length)throw Error('语音解码失败，请检查首条音轨');
  const result=spawnSync(python,['-I','-B','-X','utf8','-c',recognize,root],{
    input:pcm.stdout,encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024,
    env:{...process.env,HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1'}
  });
  if(result.error||result.status!==0)throw Error('本地识别失败，请核对 Python、faster-whisper 与模型。'+
    (result.error?.code??result.stderr.slice(-400)));
  return speechCues(JSON.parse(result.stdout),duration);
}

// Join subword tokens so "分 / 辨 / 率" acts as a single instruction. Keep
// word timing in memory only. Reject weak segments before matching any terms.
export function speechCues(segments,duration){
  const cues=[],warnings=[];
  let prev=0;
  for(const s of segments){
    let chunk=[];
    function flush(){
      if(!chunk.length)return;
      const words=chunk;chunk=[];
      const start=Math.max(prev,words[0].start),end=Math.min(Math.round(duration*1000),words.at(-1).end);
      if(end<=start)return;
      if(!(s.logprob>=-1&&s.silence<.65&&words.reduce((sum,w)=>sum+w.prob,0)/words.length>=.48)){
        warnings.push({code:'uncertain_speech',time:start/1000,detail:'低可信口播，忽略这段语义'});return;
      }
      cues.push({cue:cues.length+1,start,end,text:words.map(w=>w.text).join(''),words});
      prev=end;
    }
    for(const [a,b,text,prob] of s.words){
      if(![a,b,prob].every(Number.isFinite)||a<0||b<a||typeof text!=='string')throw Error('语音词时间无效');
      const start=Math.round(a*1000),end=Math.round(b*1000);
      if(chunk.length&&start-chunk.at(-1).end>=400)flush();
      chunk.push({start,end,text,prob});
      if(/[。！？；，,!?;]$/.test(text.trim()))flush();
    }
    flush();
  }
  if(!cues.length)warnings.push({code:'no_speech',time:0,detail:'未识别出可靠口播，按画面取景'});
  return {cues,warnings};
}

const rules=[
  ['overview',/不要(?:再)?(?:放大|推近|拉近)|不用(?:放大|推近)|全局|全貌|整体|全屏|缩小|退回|对比|比较一下|比较这|並排|并排|左右两|overview|zoom out/i],
  ['scroll',/往下翻|下滑|滚动|滚轮|往上翻|scroll/i],
  ['drag',/拖动|拖到|拖拽|拖曳|拖入|拖移|drag/i],
  ['result',/最终效果|生成完|已完成|成功了|可以看到结果|完成后看|查看结果|看效果|结果如下|等待|进度条|finished|result/i],
  ['detail',/放大|细节|参数|字号|看清|数值|分辨率|解析度|像素|1080\s*p|[48]\s*k\b|resolution|zoom in/i],
  ['input',/输入|填写|键入|粘贴|粘貼|输入框|paste|type in/i],
  ['select',/选择|选中|选项|切换|下拉|菜单|select|choose/i],
  ['action',/点击|点开|按下|打开|导出|下载|保存|安装|click|export|open/i]
];
export function speechIntent(cue){
  if(!cue)return;
  const text=cue.text;
  let role='narration',anchor=cue.start;
  for(const [kind,pattern] of rules){
    const m=pattern.exec(text);
    if(!m)continue;
    if(/不要|不用|无需|禁止|别再|别去|不必|先别|暂不|不需要/.test(text.slice(Math.max(0,m.index-6),m.index))){
      role='hold';break;
    }
    role=kind;
    if(cue.words){
      let offset=0;
      const tokens=cue.words.filter(w=>{
        const left=offset;offset+=w.text.length;
        return left<m.index+m[0].length&&offset>m.index;
      });
      if(tokens.length){
        if(tokens.reduce((a,w)=>a+w.prob,0)/tokens.length<.45){role='uncertain';break}
        anchor=Math.max(cue.start,Math.min(cue.end,tokens[0].start));
      }
    }
    break;
  }
  return {cue:cue.cue,start:cue.start/1000,end:cue.end/1000,anchor:anchor/1000,role};
}
