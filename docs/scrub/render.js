'use strict';
const PhotoRender=(()=>{
 const limits={count:24,single:24*1024*1024,total:100*1024*1024,approved:140*1024*1024};
 async function bitmap(blob,info){
   let image;
   try{image=await createImageBitmap(blob,{imageOrientation:'from-image'});}
   catch{throw Error('无法解码当前图片，请转换为普通 JPEG 或 PNG');}
   const swap=info.orientation>=5;
   if(image.width!==(swap?info.height:info.width)||image.height!==(swap?info.width:info.height)){
     image.close();throw Error('浏览器显示方向与文件尺寸不一致，请先另存为正向图片');
   }
   return image;
 }
 function mark(ctx,w,h,settings){
   const label=settings.label.trim();
   if(!label)return;
   ctx.save();
   ctx.translate(w/2,h/2);ctx.rotate(-Math.PI/7);
   const size=Math.max(5,Math.round(Math.min(w,h)*.047));
   ctx.font='650 '+size+'px "Microsoft YaHei", sans-serif';
   ctx.fillStyle=settings.light?'#ffffff':'#082736';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.globalAlpha=settings.opacity/100;
   const radius=Math.hypot(w,h)/2;
   const width=Math.max(1,Math.min(ctx.measureText(label).width,w*.69,Math.max(w,h)*.65));
   const dx=Math.max(width+size*2,radius/8),dy=Math.max(size*4,radius/8);
   for(let y=-Math.ceil(radius/dy);y<=Math.ceil(radius/dy);y++){
     for(let x=-Math.ceil(radius/dx)-1;x<=Math.ceil(radius/dx);x++){
       ctx.fillText(label,(x+Math.abs(y%2)*.5)*dx,y*dy,width);
     }
   }
   ctx.restore();
 }
 function paint(image,state,settings,edge){
   const out=Binder.geometry(image.width,image.height,state,edge);
   const {outW:w,outH:h,matrix,masks}=out;
   if(Math.min(w,h)<2)throw Error('裁剪后的短边太小，请扩大选区');
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const ctx=c.getContext('2d',{alpha:false});
   ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
   ctx.save();ctx.setTransform(...matrix);ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0);ctx.restore();
   mark(ctx,w,h,settings);
   ctx.fillStyle='#18222d';
   for(const [x,y,width,height] of masks)ctx.fillRect(x,y,width,height);
   return c;
 }
 async function render(item,settings,edge=settings.edge){
   const image=await bitmap(item.blob,item.meta);
   try{return paint(image,item.state,settings,edge);}
   finally{image.close();}
 }
 async function encode(item,settings){
   const target=await render(item,settings);
   const type=settings.format==='JPEG'?'image/jpeg':'image/png';
   try{
     const raw=await new Promise(resolve=>target.toBlob(resolve,type,.94));
     if(!raw||raw.type!==type)throw Error('浏览器无法生成所选格式，请切换格式重试');
     const {output,info}=PhotoFields.finishCanvas(await raw.arrayBuffer(),settings.format,target.width,target.height);
     const file=new Blob([output],{type});
     const test=await bitmap(file,info);test.close();
     return {file,info};
   }finally{target.width=1;target.height=1;}
 }
 function filename(n,format){
   return 'CampusKit-'+String(n).padStart(3,'0')+(format==='JPEG'?'.jpg':'.png');
 }
 return {render,encode,bitmap,limits,filename};
})();
if(typeof module!=='undefined')module.exports=PhotoRender;
