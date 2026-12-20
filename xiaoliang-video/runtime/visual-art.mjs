// Canvas 2D artwork. All motifs are original vector drawings, no image fetches.
import {impact,ease} from './visual-plan.mjs';
export const colors={ink:'#151515',cream:'#FFFBF0',white:'#fff',mint:'#A5EEDB',gold:'#FFDA57',
  blue:'#2762D5',sky:'#AEDFFF',pink:'#FFACC9',lilac:'#DFC7FF',green:'#2EC4B6'};
export function art(c,font='"Noto Sans SC",sans-serif'){
  const {ink,cream,white,mint,gold,blue,sky,pink,lilac,green}=colors;
  const pi=Math.PI;
  c.lineCap='round';c.lineJoin='round';
  function at(x,y,s,angle,draw){
    if(s<=0)return;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);draw();c.restore();
  }
  function shape(fill,line=6,stroke=ink){
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
  }
  function box(x,y,w,h,r,fill,l=6,shadow=0,stroke=ink){
    if(shadow)box(x+shadow,y+shadow,w,h,r,ink,l,0);
    c.beginPath();c.roundRect(x,y,w,h,r);shape(fill,l,stroke);
  }
  function dot(x,y,r,color,l=0,stroke=ink){
    c.beginPath();c.arc(x,y,r,0,pi*2);shape(color,l,stroke);
  }
  function path(points,fill,l=6,stroke=ink){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    if(fill)c.closePath();shape(fill,l,stroke);
  }
  const line=(points,l=6,color=ink)=>path(points,null,l,color);
  function text(str,x,y,size,maxWidth,fill=ink,weight=800,outline=0){
    c.save();c.textAlign='center';c.textBaseline='alphabetic';
    c.font=weight+' '+size+'px '+font;
    let m=c.measureText(str);
    if(m.width>maxWidth){
      size*=maxWidth/m.width;c.font=weight+' '+size+'px '+font;m=c.measureText(str);
    }
    const baseline=y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
    if(outline){c.lineWidth=outline;c.strokeStyle=ink;c.strokeText(str,x,baseline)}
    c.fillStyle=fill;c.fillText(str,x,baseline);c.restore();
    return {width:m.width,size};
  }
  function paper(bg=cream){
    c.fillStyle=bg;c.fillRect(0,0,c.canvas.width,c.canvas.height);
    c.fillStyle='#432f1920';c.beginPath();
    for(let x=20;x<c.canvas.width;x+=44)for(let y=20;y<c.canvas.height;y+=44){
      c.moveTo(x+2,y);c.arc(x,y,2,0,2*pi);
    }
    c.fill();
  }
  function spark(x,y,s,color=gold,angle=0){
    at(x,y,s,angle,()=>path([[0,-48],[12,-12],[44,0],[12,12],[0,48],[-12,12],[-44,0],[-12,-12]],color,5));
  }
  function check(x,y,s,color=ink){at(x,y,s,0,()=>line([[-35,-1],[-9,24],[36,-26]],14,color))}
  function glass(x,y,s,angle=0){
    at(x,y,s,angle,()=>{
      line([[32,38],[89,98]],36);line([[32,38],[89,98]],22,gold);
      dot(0,0,64,sky,9);dot(0,0,47,'#fff9',5);
      line([[-30,-9],[-23,-22],[-11,-28]],9,white);
    });
  }
  function wheel(x,y,s,rotation=0){
    at(x,y,s,rotation,()=>{
      dot(0,0,100,ink);dot(0,0,86,gold,5);dot(0,0,67,white,6);
      for(let j=0;j<6;j++)at(0,0,1,j*pi/3,()=>{
        line([[0,-22],[0,-64]],16);line([[0,-22],[0,-63]],7,sky);
        line([[-6,-91],[6,-94]],4,cream);
      });
      dot(0,0,25,blue,6);dot(0,0,8,white);
    });
  }
  function bot(x,y,s,t){
    at(x,y,s,0,()=>{
      line([[0,-41],[0,-82]],8);dot(0,-82,12,pink,6);
      box(-104,-23,208,57,18,gold,7);box(-85,-59,170,126,39,mint,7,6);
      box(-66,-34,132,76,27,ink,0);
      for(const dx of [-28,28])box(dx-8,-13+Math.sin(t*4)*3,16,Math.cos(t*2.8)>.99?5:30,8,white,0);
      line([[-7,16],[0,20],[7,16]],4,gold);
    });
  }
  function folder(x,y,s,color=gold,angle=0){
    at(x,y,s,angle,()=>{
      box(-88,-63,176,130,13,color,8,7);
      box(-88,-80,84,36,11,color,7);
      box(-72,-46,143,97,7,white,6);
      line([[-50,-27],[22,-27]],6);line([[-50,-12],[46,-12]],5);
      path([[-88,61],[-70,-5],[101,-5],[82,65],[-88,65]],color,7);
      line([[-56,16],[-12,16]],6);
    });
  }
  function pointer(x,y,s,angle=-.1){
    at(x,y,s,angle,()=>path([[0,0],[11,104],[36,76],[59,123],[84,110],[60,65],[100,65]],white,8));
  }
  function bolt(x,y,s){
    at(x,y,s,.12,()=>path([[9,-91],[-68,16],[-13,16],[-28,91],[63,-21],[13,-21],[43,-91]],gold,8));
  }
  function icon(kind,t){
    if(kind==='read')bot(0,0,.85,t);
    else if(kind==='search')glass(-14,-13,.8);
    else if(kind==='wheel')wheel(0,0,.81,t*1.2);
    else if(kind==='result'||kind==='check'){dot(0,0,72,mint,7);check(0,0,1.2)}
    else if(kind==='code')text('</>',0,0,86,175,white,900);
    else if(kind==='folder')folder(0,0,.8);
    else if(kind==='add'||kind==='remove'){
      dot(0,0,69,kind==='add'?mint:pink,7);
      line([[-36,0],[36,0]],15);if(kind==='add')line([[0,-36],[0,36]],15);
    }else bolt(0,0,.93);
  }
  function sticker(area,label,kind,age,left,style={}){
    if(!area||age<=0||left<=0||!label)return;
    const [x,y,w,h]=area,scale=Math.min(w/870,h/350);
    const k=impact(age)*(1-ease(-left,-.14,.14));
    const tilt=style.angle??-.058,fill=style.fill??gold;
    const drift=(1-ease(age,0,.23))*(tilt<0?-76:76);
    at(x+w/2+drift,y+h/2,scale*k,tilt*k,()=>{
      const badge=kind==='ratio',len=badge?550:Math.min(660,Math.max(355,148+[...label].length*106));
      const ax=-len/2+40;
      box(ax-11,-104,len+22,216,48,white,22,0,white);
      box(ax,-94,len,188,38,fill,8,10);
      const diameter=badge?210:185;
      at(ax+10,-9,1,-tilt*2,()=>{
        dot(6,9,diameter/2,ink,7);dot(0,0,diameter/2,kind==='code'?blue:white,8);
        icon(kind,age);
      });
      text(label,ax+len/2+48,0,badge?144:101,len-145,ink,900);
      at(ax+len-15,-110,.78,.3,()=>{
        for(let i=-1;i<=1;i++)line([[i*23,-9],[i*43,-46+Math.abs(i)*13]],10);
      });
    });
  }
  function ratio(value,t){
    if(!Number.isFinite(value)||value<0||value>100)throw Error('百分比越界');
    const u=ease(t,.05,.62),n=Math.round(value*u);
    at(0,-35,impact(t),-.045,()=>{
      box(-376,-226,752,452,58,white,8,15);
      text(n+'%',0,-40,238,636,blue,900);
      box(-315,116,630,62,26,cream,6);
      if(n>3)box(-309,122,618*n/100,50,22,mint,0);
      for(let j=1;j<10;j++)line([[-315+63*j,120],[-315+63*j,173]],4);
      spark(325,-215,1.45*impact(t-.45),gold,t*.42);
    });
  }
  function subtitle(label,area,size=50){
    if(!label)return;
    const [x,y,w,h]=area;
    c.font='600 '+size+'px '+font;
    const width=Math.ceil(c.measureText(label).width)+58;
    if(width>w)throw Error('请重新断句 '+label);
    const cx=x+w/2,cy=y+h/2;
    box(cx-width/2,cy-45,width,90,23,cream,4,6);
    text(label,cx,cy-1,size,width-52,ink,600);
    return [cx-width/2-2,cy-47,width+10,100];
  }
  function presenter(image,state){
    if(!state.weight||!image)return;
    const {box:b,crop,small,weight}=state;
    const [x,y,w,h]=b,r=52*small;
    c.save();c.globalAlpha=weight;
    if(small>.01)box(x,y,w,h,r,cream,6,10*small);
    c.beginPath();c.roundRect(x,y,w,h,r);c.clip();
    // Match aspect ratio exactly through the entire move.
    const z=Math.min(crop[2]/w,crop[3]/h);
    c.drawImage(image,crop[0]+(crop[2]-z*w)/2,crop[1]+(crop[3]-z*h)/2,z*w,z*h,x,y,w,h);
    c.restore();
    if(small>.01&&weight>.95)box(x,y,w,h,r,null,7*small);
  }
  return {at,box,dot,path,line,text,paper,spark,check,glass,wheel,bot,folder,pointer,bolt,sticker,ratio,subtitle,presenter};
}
