// Run in the full Skill with Node 22, Chromium and FFmpeg. Output goes to a new directory.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {KIT,ASPECTS} from '../runtime/motion-kit.mjs';
import {withChrome} from '../modules/software/ui-operation-animations/runtime/browser-driver.mjs';
const [out,ffmpeg='ffmpeg',only]=process.argv.slice(2);
if(!out || (only&&!KIT.some(x=>x.id===only)))throw Error('node scripts/render-motion-previews.mjs <new-dir> <ffmpeg> [template-id]');
const routes=new Map();
for(const file of ['runtime/motion-kit.mjs','runtime/motion-scene.mjs','assets/memphis-ui-v1/style_profile.json'])
  routes.set('/'+file,await readFile(new URL('../'+file,import.meta.url)));
const server=createServer((req,res)=>{
  if(req.url==='/'){ res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Preview</title>');return; }
  if(!routes.has(req.url)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',req.url.endsWith('.json')?'application/json':'text/javascript');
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
    await run("import('/runtime/motion-scene.mjs').then(m=>{window.draw=m.drawMotion;window.surface=document.createElement('canvas');return true})");
    for(const item of KIT.filter(x=>!only||x.id===only)){
      const path=join(resolve(out),item.id);
      await mkdir(resolve(out),{recursive:true});await mkdir(path);
      for(const [aspect,[width,height]] of Object.entries(ASPECTS)){
        await run('surface.width='+width+';surface.height='+height+';true');
        const cmd='draw(surface,'+JSON.stringify(item.id)+','+JSON.stringify(aspect)+',t)';
        const proc=spawn(ffmpeg,['-hide_banner','-loglevel','error','-n','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-preset','veryfast','-movflags','+faststart',join(path,aspect.replace(':','x')+'.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
        const exited=once(proc,'close');
        try{
          for(let i=0;i<135;i+=9){
            const frames=await run('Array.from({length:9},(_,n)=>{const t=('+i+'+n)/30;'+cmd+';return surface.toDataURL("image/jpeg",.95).split(",")[1]})');
            if(aspect==='16:9'&&i===72)await writeFile(join(path,'poster.jpg'),Buffer.from(frames[0],'base64'));
            await new Promise((ok,fail)=>proc.stdin.write(Buffer.concat(frames.map(f=>Buffer.from(f,'base64'))),e=>e?fail(e):ok()));
          }
        }finally{proc.stdin.end()}
        if((await exited)[0]!==0)throw Error(item.id);
      }
      console.log(item.id,'OK');
    }
  });
}finally{server.close()}
