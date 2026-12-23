// Offline 48 kHz interleaved stereo. The same spectral mask is used on both channels.
// No look-ahead delay, sample deletion, gain normalization or hard gate.
const rate=48000,N=1024,H=N/2,dt=H/rate;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const db=p=>10*Math.log10(Math.max(1e-14,p));
const rounded=x=>Math.round(x*100)/100;
const percentile=(sorted,p)=>sorted[Math.floor((sorted.length-1)*p)];
const byLevel=(a,b)=>a-b;
const window=Float64Array.from({length:N},(_,i)=>Math.sin(Math.PI*(i+.5)/N));
const cos=Float64Array.from({length:H},(_,k)=>Math.cos(2*Math.PI*k/N));
const sin=Float64Array.from({length:H},(_,k)=>Math.sin(2*Math.PI*k/N));
const reversed=Uint16Array.from({length:N},(_,i)=>{
  let j=0;
  for(let n=N;n>1;n>>=1){j=2*j+(i&1);i>>=1}
  return j;
});

function fft(re,im,inverse=false){
  for(let i=0;i<N;i++){
    const j=reversed[i];
    if(j>i){
      let x=re[i];re[i]=re[j];re[j]=x;
      x=im[i];im[i]=im[j];im[j]=x;
    }
  }
  for(let span=1;span<N;span*=2){
    const step=N/(span*2);
    for(let base=0;base<N;base+=2*span)for(let j=0;j<span;j++){
      const a=base+j,b=a+span,k=j*step,c=cos[k],s=inverse?sin[k]:-sin[k];
      const x=c*re[b]-s*im[b],y=s*re[b]+c*im[b];
      re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
    }
  }
  // Inverse normalization is folded into overlap-add.
}
function frame(pcm,start,ch,re,im){
  for(let i=0;i<N;i++){
    // Reflect at the ends so a partial final frame cannot create a false transient.
    const j=(start+i)*2;
    const index=j<0?-j-2:j>=pcm.length?2*pcm.length-j-2:j;
    re[i]=pcm[index+ch]*window[i];
  }
  im.fill(0);
  fft(re,im);
}
function energy(pcm){
  let peak=0,total=0,side=0;
  const blocks=[];
  for(let start=0;start<pcm.length;start+=2*H){
    let power=0,edges=0,prev=0;
    const end=Math.min(pcm.length,start+2*H);
    for(let j=start;j<end;j+=2){
      const l=pcm[j],r=pcm[j+1],m=(l+r)*.5;
      peak=Math.max(peak,Math.abs(l),Math.abs(r));
      power+=(l*l+r*r)/2;
      side+=(l-r)*(l-r)/4;
      if(j>start)edges+=(m-prev)**2;
      prev=m;
    }
    total+=power;
    blocks.push({level:db(power*2/(end-start)),brightness:db(edges/Math.max(power,1e-18))});
  }
  if(!Number.isFinite(total))throw Error('音频含非有限采样');
  return {blocks,total,peak,side};
}

// Ignore isolated zero crossings, digital holes and weak word endings. Estimate
// a stationary floor only from sustained, low-variance quiet runs.
function roomFrames(blocks,floor){
  const pool=[];
  let run=[];
  for(let i=0;i<=blocks.length;i++){
    const b=blocks[i];
    if(b&&!b.protected&&b.level>floor-5&&b.level<floor+3.4){run.push(i);continue}
    if(run.length>=5)pool.push(...run.slice(1,-1));
    run=[];
  }
  if(pool.length<=240)return pool;
  return Array.from({length:240},(_,i)=>pool[Math.floor(i*pool.length/240)]);
}
function smooth(values){
  const out=new Float64Array(values.length);
  for(let k=0;k<values.length;k++){
    const r=k<12?1:k<70?2:5;
    let n=0,sum=0;
    for(let j=Math.max(0,k-r);j<=Math.min(H,k+r);j++){sum+=values[j];n++}
    out[k]=sum/n;
  }
  return out;
}
function profile(pcm,indices){
  const re=new Float64Array(N),im=new Float64Array(N);
  const bins=new Float64Array(H+1),bands=[];
  for(const i of indices){
    frame(pcm,i*H,0,re,im);
    let low=0,high=0;
    for(let k=0;k<=H;k++){
      const e=re[k]**2+im[k]**2;
      bins[k]+=e/indices.length;
      if(k<70)low+=e;else high+=e;
    }
    bands.push(db(high)-db(low));
  }
  bands.sort(byLevel);
  const sum=bins.reduce((a,b)=>a+b,0);
  return {noise:smooth(bins),spread:percentile(bands,.9)-percentile(bands,.1),
    tonal:Math.max(...bins)/Math.max(sum,1e-15)};
}

function breathEnvelope(blocks,floor,active,depth){
  const envelope=new Float32Array(blocks.length),spans=[];
  // Only a sustained, soft, noise-like centre between stronger syllables.
  // Keep a margin around both neighbours and never mute the gap.
  for(let i=0;i<blocks.length;){
    if(blocks[i].protected||blocks[i].level>=active-14){i++;continue}
    const a=i;
    while(i<blocks.length&&!blocks[i].protected&&blocks[i].level<active-14)i++;
    if(a===0||i===blocks.length||i-a<16||i-a>188)continue;
    let bright=0,longest=0,last=0;
    for(let j=a+2;j<i-2;j++){
      const b=blocks[j];
      bright=b.level>floor+3&&b.brightness>-10?bright+1:0;
      if(bright>longest){longest=bright;last=j+1}
    }
    if(longest<10||longest>62)continue;
    // In a long silence, keep the gain change local to the detected breath.
    const from=Math.max(a+2,last-longest-4),to=Math.min(i-2,last+4);
    const reduction=Math.min(7,depth);
    for(let j=from;j<to;j++){
      const fade=clamp(Math.min(j-from,to-j-1)/5,0,1);
      envelope[j]=reduction*(.5-.5*Math.cos(Math.PI*fade));
    }
    spans.push({start:rounded(from*dt),end:rounded(to*dt),maxDb:rounded(reduction)});
  }
  return {envelope,spans};
}

function processVoice(pcm,blocks,noise,depth,active,envelope,protect){
  const result=new Float32Array(pcm.length);
  const pair=()=>[new Float64Array(N),new Float64Array(N)];
  const [l,r]=pair(),[li,ri]=pair();
  const power=new Float64Array(H+1),memory=new Float64Array(H+1);
  let deEss=0,maxEss=0;
  for(let i=-1;i<blocks.length;i++){
    const start=i*H;
    frame(pcm,start,0,l,li);frame(pcm,start,1,r,ri);
    let high=0;
    for(let k=0;k<=H;k++){
      power[k]=.5*(l[k]**2+li[k]**2+r[k]**2+ri[k]**2);
      if(k>=91)high+=power[k];
    }
    const spectrum=smooth(power);
    const highDb=db(high*4/(N*N));
    const sibilance=clamp((highDb-active+5)*.32,0,Math.min(2.6,depth*.35));
    deEss=Math.max(.78*deEss,sibilance);
    maxEss=Math.max(maxEss,deEss);
    const breath=((envelope[i]??0)+(envelope[i+1]??0))*.5;
    for(let k=0;k<=H;k++){
      const snr=spectrum[k]/Math.max(noise[k],1e-15);
      const target=depth/(1+(snr/4)**1.45);
      // Release suppression quickly on attacks, return to it gradually.
      const old=memory[k];
      const loss=i===-1?target:old+(target-old)*(target<old?.88:.32);
      memory[k]=loss;
      const cut=Math.min(depth*1.65,loss+breath+deEss*clamp((k-72)/32,0,1));
      const gain=10**(-cut/20);
      l[k]*=gain;li[k]*=gain;r[k]*=gain;ri[k]*=gain;
      if(k>0&&k<H){l[N-k]*=gain;li[N-k]*=gain;r[N-k]*=gain;ri[N-k]*=gain}
    }
    fft(l,li,true);fft(r,ri,true);
    for(let j=Math.max(0,-start);j<Math.min(N,pcm.length/2-start);j++){
      const index=(start+j)*2,gain=window[j]/N;
      result[index]+=gain*l[j];result[index+1]+=gain*r[j];
    }
  }
  for(const [from,to] of protect){
    const a=Math.floor(from*rate),b=Math.ceil(to*rate);
    for(let k=Math.max(0,a-1440);k<Math.min(pcm.length/2,b+1440);k++){
      const amount=.5+.5*Math.cos(Math.PI*Math.max(0,a-k,k-b)/1440);
      for(let j=2*k;j<=2*k+1;j++)result[j]=amount*pcm[j]+(1-amount)*result[j];
    }
  }
  return {result,maxEss};
}

export function cleanVoice(pcm,{denoise='auto',voiceType='speech',noiseProtect=[]}={}){
  if(!(pcm instanceof Float32Array)||!pcm.length||pcm.length%2||pcm.length>rate*1200)
    throw Error('需要十分钟以内的 48 kHz 双声道 PCM');
  if(!['auto','light','off'].includes(denoise)||!['speech','mixed','processed'].includes(voiceType))
    throw Error('检查 denoise 或 voiceType');
  const duration=pcm.length/(2*rate);
  if(!Array.isArray(noiseProtect)||noiseProtect.some(v=>!Array.isArray(v)||v.length!==2||
    !v.every(Number.isFinite)||v[0]<0||v[0]>=v[1]||v[1]>duration+.000001))
    throw Error('noiseProtect 需要有效的秒区间');
  const {blocks,peak,total,side}=energy(pcm);
  const report={mode:denoise,voiceType,duration,noiseProtect,applied:false,pauses:[]};
  const skip=reason=>({voice:pcm,report:{...report,reason}});
  if(denoise==='off')return skip('disabled');
  if(voiceType!=='speech')return skip(voiceType);
  if(duration<1.2)return skip('short');
  if(peak>=.999)return skip('nearClip');
  if(side>total*.035)return skip('wideStereo');
  for(const [from,to] of noiseProtect){
    for(let i=Math.floor(from/dt);i<Math.min(blocks.length,Math.ceil(to/dt));i++)blocks[i].protected=true;
  }
  // Silence inserted by a previous cut is not a recording of room tone.
  const levels=blocks.filter(b=>!b.protected&&b.level> -90).map(b=>b.level).sort(byLevel);
  if(levels.length*dt<1)return skip('insufficientSignal');
  const floor=percentile(levels,.035),active=percentile(levels,.90),gap=active-floor;
  Object.assign(report,{floorDb:rounded(floor),activeDb:rounded(active),contrastDb:rounded(gap)});
  if(active< -50)return skip('tooQuiet');
  if(floor< -68||gap>=39)return skip('clean');
  if(gap<17)return skip('lowContrast');
  const quiet=roomFrames(blocks,floor);
  report.referenceFrames=quiet.length;
  if(quiet.length<12)return skip('noReference');
  const {noise,spread,tonal}=profile(pcm,quiet);
  report.bandSpreadDb=rounded(spread);
  if(spread>10||tonal>.54)return skip('uncertainFloor');
  const confidence=Math.min(1,quiet.length/22,(gap-15)/7,(39-gap)/6,(floor+68)/9);
  if(confidence<.28)return skip('weakEvidence');
  const depth=confidence*(denoise==='light'?3.8:7.5);
  const {envelope,spans}=breathEnvelope(blocks,floor,active,depth);
  const {result,maxEss}=processVoice(pcm,blocks,noise,depth,active,envelope,noiseProtect);
  const after=energy(result);
  let beforeSpeech=0,afterSpeech=0;
  for(const [i,b] of blocks.entries())if(!b.protected&&b.level>active-12){
    beforeSpeech+=10**(b.level/10);afterSpeech+=10**(after.blocks[i].level/10);
  }
  const change=db(afterSpeech)-db(beforeSpeech);
  if(Math.abs(change)>.6||after.peak>Math.max(peak,10**(-1/20))||!Number.isFinite(change))
    return skip('safetyFallback');
  return {voice:result,report:{...report,applied:true,reason:'steadyNoise',maxNoiseDb:rounded(depth),
    maxSibilanceDb:rounded(maxEss),speechChangeDb:rounded(change),pauses:spans}};
}
