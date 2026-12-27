'use strict';
const MotionInput=(()=>{
 const M=Motion;
 const lim=600*1024*1024;
 const canvas=(w,h)=>{
   const c=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(w,h));
   c.width=Math.round(w*scale)||1;c.height=Math.round(h*scale)||1;
   return c;
 };
 function sourceImage(image,src){
   const c=canvas(src.width,src.height);
   c.getContext('2d').drawImage(image,0,0,c.width,c.height);
   return c;
 }
 async function images(files,fps){
   const items=Array.from(files).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'variant'}));
   const size=items.reduce((s,f)=>s+f.size,0);
   if(items.length<2||items.length>600||size>lim)throw Error('请选择 2–600 张连续图片，总计不超过 600 MB');
   if(items.some(f=>!/(?:jpeg|webp|png)$/i.test(f.type)&&!/\.(?:jpe?g|webp|png)$/i.test(f.name)))throw Error('图片序列支持 JPG、PNG 和 WebP');
   const first=await createImageBitmap(items[0]);
   let src;
   try{src=M.source({type:'series',count:items.length,width:first.width,height:first.height,size,fps});}
   finally{first.close();}
   return {src,dispose:()=>{items.length=0;},async frame(request){
     const i=Math.max(0,Math.min(src.count-1,Math.round(request*fps/M.us)));
     const file=items[i],img=await createImageBitmap(file);
     try{
       if(img.width!==src.width||img.height!==src.height)throw Error('第 '+(i+1)+' 张图尺寸不一致，请使用相同尺寸的连续帧');
       const at=M.timeOf(i,fps);
       return {image:sourceImage(img,src),kind:'series',request:at,at,i};
     }finally{img.close();}
   }};
 }
 async function movie(file){
   if(file.size>lim)throw Error('请选择不超过 600 MB 的视频');
   const v=document.createElement('video'),url=URL.createObjectURL(file);
   v.preload='auto';v.muted=true;v.playsInline=true;v.setAttribute('aria-hidden','true');
   v.style.cssText='pointer-events:none;position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.001';
   document.body.append(v);
   const dispose=()=>{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url);v.remove();};
   let src;
   try{
     await new Promise((resolve,reject)=>{
       const timeout=setTimeout(()=>fail('读取视频超时'),15000);
       function fail(message){clearTimeout(timeout);reject(Error(message));}
       v.onloadeddata=()=>{clearTimeout(timeout);resolve();};
       v.onerror=()=>fail('无法解码。请尝试浏览器支持的 MP4、WebM，或导入图片序列。');
       v.src=url;
     });
     v.onloadeddata=v.onerror=null;
     src=M.source({type:'video',width:v.videoWidth,height:v.videoHeight,duration:Math.round(v.duration*M.us),size:file.size});
   }catch(err){dispose();throw err;}
   function frame(request){
     request=Math.round(Math.max(0,Math.min(src.duration-1,request)));
     return new Promise((resolve,reject)=>{
       let closed=false,ready=false,pts=null,frameCanvas=null,id,grace;
       const limit=setTimeout(()=>stop(Error('视频定位超时，请换个时刻或试试图片序列')),10000);
       function stop(err){
         if(closed)return;closed=true;
         clearTimeout(limit);clearTimeout(grace);
         if(id!==undefined)v.cancelVideoFrameCallback(id);
         v.onseeked=v.onerror=null;
         if(err){reject(err);return;}
         try{
           if(v.videoWidth!==src.width||v.videoHeight!==src.height)throw Error('视频分辨率中途改变，请改用尺寸一致的图片序列');
           // Fall back to a labelled playhead estimate when the browser does not
           // submit a new frame, e.g. after two seeks into the same frame.
           resolve({image:frameCanvas||sourceImage(v,src),kind:pts===null?'seek':'pts',at:pts??request,request});
         }catch(e){reject(e);}
       }
       v.onerror=()=>stop(Error('无法读取所选视频帧'));
       v.onseeked=()=>{
         ready=true;
         if(pts!==null||!v.requestVideoFrameCallback)stop();
         else grace=setTimeout(()=>stop(),240);
       };
       function submitted(_,meta){
         if(closed)return;
         const stamp=Math.round(meta.mediaTime*M.us);
         // Chrome can present the decoded frame just before dispatching seeked.
         // Keep its canvas and media timestamp together, then await both events.
         if(!Number.isSafeInteger(stamp)||stamp<0||stamp>src.duration||Math.abs(stamp-request)>500000){
           id=v.requestVideoFrameCallback(submitted);return;
         }
         try{
           frameCanvas=sourceImage(v,src);pts=stamp;
           if(ready)stop();else id=v.requestVideoFrameCallback(submitted);
         }catch(e){stop(e);}
       }
       try{
         v.currentTime=request/M.us;
         if(v.requestVideoFrameCallback)id=v.requestVideoFrameCallback(submitted);
       }catch(e){stop(e);}
     });
   }
   return {src,frame,dispose};
 }
 function demo(){
   const src=M.source({type:'demo',width:960,height:560,fps:10,count:9,size:0});
   const cfg={a:{x:96,y:505},b:{x:416,y:505},origin:{x:96,y:458},cm:100,along:false};
   const position=i=>({x:96+320*(.31+.26*i),y:458-320*(.45+.36*i-.049*i*i)});
   const points=Array.from({length:9},(_,i)=>{
     const pos=position(i);
     return {x:pos.x+[0,-.5,1,-1,.25,.6,-1.3,.5,0][i],y:pos.y+[1,-.5,.2,-1.5,.8,.1,.3,-.8,.6][i],
       kind:'demo',used:true,at:i*100000,request:i*100000};
   });
   return {src,cfg,points,dispose:()=>{},async frame(request){
     const i=Math.max(0,Math.min(8,Math.round(request/100000))),image=canvas(960,560),c=image.getContext('2d');
     const bg=c.createLinearGradient(0,0,0,560);
     bg.addColorStop(0,'#10273d');bg.addColorStop(1,'#20455c');c.fillStyle=bg;c.fillRect(0,0,960,560);
     for(let k=0;k<12;k++){
       c.fillStyle='#fff';c.globalAlpha=k%2?.048:.098;c.fillRect(16+k*80,0,1,459);
       if(k<6)c.fillRect(0,458-k*80,960,1);
     }
     c.globalAlpha=1;c.fillStyle='#122332';c.fillRect(0,459,960,105);
     c.fillStyle='#507589';c.fillRect(0,457,960,4);
     c.strokeStyle='#a1bbc3';c.lineWidth=2;
     for(let k=0;k<=50;k++){
       const x=96+k*16;
       c.fillStyle=k%5?'#7494a0':'#c0dce1';
       c.fillRect(x,488,2,k%5?8:16);
       if(!(k%5)){
         c.font='18px Segoe UI,sans-serif';c.textAlign='center';c.fillText((k/20).toFixed(2),x,538);
       }
     }
     c.textAlign='left';c.fillStyle='#aac8d5';c.font='600 20px Segoe UI,Microsoft YaHei,sans-serif';c.fillText('模拟实验　/　小球运动',36,49);
     c.fillStyle='#d8eff6';c.textAlign='right';c.font='600 24px Consolas,monospace';c.fillText('t = '+(i/10).toFixed(2)+' s',924,51);
     c.textAlign='left';c.font='18px Segoe UI,sans-serif';c.fillText('m',924,538);
     const {x,y}=position(i),shade=c.createRadialGradient(x-10,y-12,0,x,y,27);
     shade.addColorStop(0,'#fff8c0');shade.addColorStop(.28,'#ffdf76');shade.addColorStop(.71,'#ffa338');shade.addColorStop(1,'#b65a0e');
     c.beginPath();c.ellipse(x,459,30,6,0,0,Math.PI*2);c.fillStyle='#05101e77';c.fill();
     c.beginPath();c.arc(x,y,26,0,Math.PI*2);c.fillStyle=shade;c.fill();
     return {image,kind:'demo',request:i*100000,at:i*100000,i};
   }};
 }
 return {movie,images,demo};
})();
