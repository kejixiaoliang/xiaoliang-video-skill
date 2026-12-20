import {checkSegments} from './speech-review.mjs';
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
function has(line,term){
  // Preserve real word boundaries between adjacent Latin terms (AI 3D).
  const words=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
  const hay=words(line),needle=words(term);
  let i=hay.indexOf(needle);
  while(i>=0){
    const j=i+needle.length;
    if(!(/[a-z0-9]/.test(needle[0])&&/[a-z0-9]/.test(hay[i-1]??''))&&
       !(/[a-z0-9]/.test(needle.at(-1))&&/[a-z0-9]/.test(hay[j]??'')))return true;
    i=hay.indexOf(needle,i+1);
  }
  return false;
}
const values=s=>(s.normalize('NFKC').toLowerCase().match(/(?<![a-z0-9])\d+(?:\.\d+)?(?:\s*(?:[a-z]+|%|万|亿|毫秒|秒|分钟|元))?/g)??[]).map(norm);
const negative=s=>/无需|不要|禁止|没有|不能|不支持|不可以|不用|不允许|不需要|不是/.test(s);

export function reviewTerms(cues,{terms=[],tracks=[],omit=[],duration}){
  for(const term of terms){
    if(![term.name,...(term.aliases??[])].every(t=>typeof t==='string'&&norm(t)))throw Error('词表不能为空');
  }
  const aligned=tracks.map(rows=>checkSegments(rows,duration).flatMap(r=>{
    if(!r.words?.length)return [r];
    return r.words.map(w=>{
      if(!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.end<w.start||typeof w.word!=='string')
        throw Error('词级时间无效');
      return {start:w.start,end:w.end,text:w.word};
    });
  }));
  const issues=[],changes=[],seen=new Set();
  for(const cue of cues){
    const {start,end,text}=cue;
    const report=(code,detail={})=>issues.push({cue:cue.cue,startMs:start,endMs:end,code,text,...detail});
    const sources=aligned.map(rows=>rows.filter(r=>{
      const mid=(r.start+r.end)*500;
      return mid>=start&&mid<end;
    }).map(r=>r.text).join(''));
    if(omit.some(r=>r.start*1000<end&&r.end*1000>start)){
      report('voiceOnly');continue;
    }
    let revised=text;
    for(const {name,aliases=[],firstOnly=false} of terms){
      const ok=has(text,name);
      const typo=aliases.find(a=>has(text,a));
      const heard=sources.some(s=>has(s,name)||aliases.some(a=>has(s,a)));
      if(ok&&sources.some(s=>s&&!has(s,name)))report('verifySpelling',{name,sources});
      if(firstOnly&&seen.has(name)){
        if(ok||typo)report('repeatBrand',{name});
        continue;
      }
      if(typo&&!ok){
        report('alias',{name,typo});
        if(text.includes(typo)&&!/\d/.test(typo+name)&&!negative(typo+name))
          revised=revised.replace(typo,()=>name);
      }else if(!ok&&heard)report('checkAudio',{name,sources});
      if(ok||typo||firstOnly&&heard)seen.add(name);
      if(firstOnly&&ok&&text.split(name).length>2)report('repeatBrand',{name});
    }
    if(revised!==text)changes.push({cue:cue.cue,from:text,suggestion:revised});
    const nums=values(text);
    sources.forEach((source,track)=>{
      if(!source)return;
      const other=values(source);
      if(nums.join('|')!==other.join('|'))report('numbers',{track,expected:nums,heard:other,source});
      if(negative(text)!==negative(source))report('negation',{track,source});
    });
  }
  for(const t of terms)if(t.required&&!cues.some(c=>has(c.text,t.name)))issues.push({code:'missing',name:t.name});
  return {issues,changes,review:'pending'};
}
