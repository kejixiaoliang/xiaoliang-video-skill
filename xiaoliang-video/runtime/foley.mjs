// Fresh synthesis for each event. Anchors are contact times, not sample starts.
const R=48000,tau=Math.PI*2;
function random(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2147483648-1);
}
const timbres={
  // Partial ratios, relative amplitudes and decay times in seconds.
  wood:[[1,.72,.038],[2.68,.37,.022],[4.1,.18,.014]],
  felt:[[1,.63,.082],[2,.31,.058],[3,.12,.045],[4.03,.06,.023]],
  glass:[[1,.65,.128],[2.01,.19,.077],[3.93,.12,.046],[5.28,.05,.028]],
  snap:[[1,.7,.012],[1.51,.42,.008],[3.7,.3,.006]],
  body:[[1,.72,.057],[2,.37,.036],[3,.15,.022]]
};
function strike(dst,at,key,hz,gain,bend=0){
  const start=Math.round(at*R);
  for(const [ratio,amp,decay] of timbres[key]){
    for(let i=0;i<decay*R*6&&i+start<dst.length;i++){
      const t=i/R;
      const phase=t+bend*.014*(1-Math.exp(-t/.014));
      dst[start+i]+=gain*amp*Math.sin(tau*ratio*hz*phase)*Math.exp(-t/decay)*Math.min(1,t/.0014);
    }
  }
}
// Filtered air with a moving spectral centre. Smooth pre-roll, short release.
function air(dst,at,length,gain,reverse,noise){
  const start=Math.round(at*R);
  let low=0,high=0;
  for(let i=0;i<length*R&&start+i<dst.length;i++){
    const x=i/(length*R),u=reverse?1-x:x;
    const n=noise();
    high+=(.09+.45*u)*(n-high);
    low+=.04*(high-low);
    const shape=Math.sin(Math.PI*Math.pow(x,reverse?1.8:.65))**2;
    dst[start+i]+=(high-low)*shape*gain;
  }
}
export function design(kind,step,rich,seed,sweep=true,softContacts=false){
  const noise=random(seed),v=1+.028*noise();
  const pre=sweep ? (({transition:.215,reveal:.135,drop:.115,chapter:.24})[kind]??0) : 0;
  const data=new Float32Array(Math.round((pre+.96)*R));
  const tone=(type,f,g=1,b=0,t=0)=>strike(data,pre+t,type,f,g,b);
  const puff=(duration,g=1,t=0)=>{
    if(!softContacts||kind==='paper'||kind==='transition')air(data,pre+t,duration,g,false,noise);
  };
  const hz=440*2**(step/12);
  if(pre)air(data,0,pre+.028,rich ? .47 : .28,true,noise);
  switch(kind){
    case 'click':
      tone('snap',1170*v,1,.13);puff(.013,.95);
      tone('wood',352*v,.48,.18);tone('snap',790*v,.32,0,.031);break;
    case 'key':
      tone('snap',584*v,.74,.18);puff(.021,.82);
      tone('body',183*v,.28);break;
    case 'drop':
      tone('wood',284*v,1,.54);tone('body',139,.74,.35);puff(.035,.58);break;
    case 'select':
      tone('wood',hz,.82,.2);tone('felt',hz*2,.19);puff(.018,.47);break;
    case 'card':
      tone('felt',hz,.9,-.26);tone('wood',hz/2,.56,.62);puff(.027,.56);
      if(rich)tone('glass',hz*2,.15,0,.021);break;
    case 'paper':
      puff(.082,1);puff(.048,.53,.032);tone('wood',243*v,.37,.25);break;
    case 'transition':
      tone('body',146*v,.56,1.4);puff(.095,.31);break;
    case 'chapter':
      tone('body',147,.85,1.55);tone('felt',hz,.51);
      if(rich)tone('glass',hz*1.5,.29,0,.054);break;
    case 'reveal':
      tone('felt',hz,.85,.13);tone('glass',hz*1.5,.48,0,.046);
      if(rich)tone('body',hz/4,.68,.55);break;
    case 'success':
      tone('glass',hz,.72);tone('glass',hz*1.5,.65,0,.108);
      if(rich)tone('felt',hz*.5,.59);break;
    case 'accent':
      tone('body',175*v,.8,.65);tone('wood',hz,.65,.13);puff(.028,.33);break;
    default:throw Error('未知声点 '+kind);
  }
  // Rounded endings even on short tails.
  for(let i=0;i<768;i++)data[data.length-1-i]*=i/768;
  return {data,anchor:Math.round(pre*R)};
}
