// Run in the full Skill with Node 22, Chromium and FFmpeg. Output goes to a new directory.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, join} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {shots as KIT} from '../runtime/editorial.mjs';
const ASPECTS={'16:9':[960,540],'9:16':[540,960]};
import {withChrome} from '../modules/software/ui-operation-animations/runtime/browser-driver.mjs';
const [out,ffmpeg='ffmpeg',option]=process.argv.slice(2);
const proof=option==='--proof',only=proof?null:option;
const match=x=>!only||only.split(',').includes(x.id);
if(!out || (only&&!only.split(',').every(i=>KIT.some(x=>x.id===i))))throw Error('node scripts/render-editorial.mjs <new-dir> <ffmpeg> [template-id|--proof]');
if(proof&&existsSync(resolve(out,'sheet.jpg')))throw Error('sheet.jpg 已存在，请另选输出目录');
const routes=new Map();
for(const file of ['runtime/shots.json','runtime/editorial.mjs',...new Set(KIT.flatMap(s=>Object.values(s.assets).filter(x=>!x.endsWith(".mp4")))),'assets/memphis-ui-v1/style_profile.json'])
  routes.set('/'+file,await readFile(new URL('../'+file,import.meta.url)));
const server=createServer((req,res)=>{
  if(req.url==='/'){ res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Preview</title>');return; }
  if(!routes.has(req.url)){res.writeHead(404);res.end();return;}
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',req.url.endsWith('.json')?'application/json':req.url.endsWith('.jpg')?'image/jpeg':req.url.endsWith('.png')?'image/png':'text/javascript');
  res.end(routes.get(req.url));
});
server.listen(0,'127.0.0.1');await once(server,'listening');
try{
  await withChrome(async({send,run})=>{
    await send('Page.enable');
    await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
    for(let n=0;n<70;n++){
      if(await run("location.protocol==='http:' && document.readyState==='complete'"))break;
      await new Promise(r=>setTimeout(r,40));
    }
    await run("import('/runtime/editorial.mjs').then(m=>{window.draw=m.drawMotion;window.surface=document.createElement('canvas');return true})");
    if(proof)await run(`window.sheet=document.createElement('canvas');sheet.width=1410;sheet.height=${Math.ceil(KIT.length/3)*199};window.ctx=sheet.getContext('2d');true`);
    let j=0;
    for(const item of KIT.filter(match)){
      const clip=item.assets.main?.endsWith('.mp4')?fileURLToPath(new URL('../'+item.assets.main,import.meta.url)):null;
      if(clip){
        const jpeg=execFileSync(ffmpeg,['-v','error','-nostdin','-ss',String(item.start),'-i',clip,'-t','5','-vf','fps=30,scale=1920:1080','-q:v','2','-f','image2pipe','-vcodec','mjpeg','pipe:1'],{maxBuffer:140*1024*1024,windowsHide:true});
        let from=0;
        for(let n=0;n<150;n++){
          const end=jpeg.indexOf(Buffer.from([255,217]),from);
          if(end<0)throw Error('Missing source frame '+n);
          routes.set('/'+item.id+'-'+n+'.jpg',jpeg.subarray(from,end+2));from=end+2;
        }
      }
      await run('(async()=>{window.media={}; for(const [k,p] of Object.entries('+JSON.stringify(clip?{}:item.assets)+')){const img=new Image();img.src="/"+p;await img.decode();media[k]=img}return true})()');
      const loadFrames=async(from,count)=>{
        if(clip)await run('(async()=>{window.movie=await Promise.all(Array.from({length:'+count+'},async(_,i)=>{const im=new Image();im.src="/'+item.id+'-"+(i+'+from+')+".jpg";await im.decode();return im}));return true})()');
      };
      const still=({'speech-cut':60,'paper-flow':30,'comparison-wipe':60,'portrait-rounded':70,'mask-switch':120,'result-to-host':120,'click-loupe':70,'screen-focus':70,'guided-steps':110,'panel':120,'chapter-divider':110,'data-bars':100}[item.id]||90);
      const path=join(resolve(out),item.id);
      await mkdir(resolve(out),{recursive:true});if(!proof)await mkdir(path);
      for(const [aspect,[width,height]] of Object.entries(ASPECTS)){
        const scale=item.layout==='desktop'?2:1;
        await run('surface.width='+width*scale+';surface.height='+height*scale+';true');
        const cmd='draw(surface,'+JSON.stringify(item.id)+','+JSON.stringify(aspect)+',t,{mode:"preview"},window.media)';
        if(proof){
          await loadFrames(still,1);if(clip)await run("media.main=movie[0];true");
          const vert=aspect==='9:16';
          await run('(()=>{const t='+still+'/30;'+cmd+';ctx.drawImage(surface,'+(j%3*470+(vert?354:0))+','+(Math.floor(j/3)*199)+','+(vert?110:350)+',197);return true})()');
          continue;
        }
        const proc=spawn(ffmpeg,['-hide_banner','-loglevel','error','-n','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0',...(clip?['-ss',String(item.start),'-t','5','-i',clip,'-map','0:v','-map','1:a','-c:a','aac','-b:a','160k']:['-an']),'-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-preset','veryfast','-movflags','+faststart',join(path,aspect.replace(':','x')+'.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
        const exited=once(proc,'close');
        try{
          for(let i=0;i<150;i+=10){
            await loadFrames(i,10);
            const frames=await run('Array.from({length:10},(_,n)=>{const t=('+i+'+n)/30;'+(clip?'media.main=movie[n];':'')+cmd+';return surface.toDataURL("image/jpeg",.95).split(",")[1]})');
            if(aspect==='16:9'&&i===still)await writeFile(join(path,'poster.jpg'),Buffer.from(frames[0],'base64'));
            await new Promise((ok,fail)=>proc.stdin.write(Buffer.concat(frames.map(f=>Buffer.from(f,'base64'))),e=>e?fail(e):ok()));
          }
        }finally{proc.stdin.end()}
        if((await exited)[0]!==0)throw Error(item.id);
      }
      if(clip)for(let n=0;n<150;n++)routes.delete('/'+item.id+'-'+n+'.jpg');
      console.log(item.id,'OK');j++;
    }
    if(proof)await writeFile(join(resolve(out),'sheet.jpg'),Buffer.from(await run('sheet.toDataURL("image/jpeg",.94).split(",")[1]'),'base64'),{flag:'wx'});
  });
}finally{server.close()}
