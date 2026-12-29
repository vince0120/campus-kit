'use strict';
// Decode only small local PNG/JPEG files after checking signatures and dimensions.
// No network destinations or executable documents are inserted into the page.
const ShelfPreview=((U)=>{
 const {t}=U;
 const cap=6*1048576;
 function header(bytes){
   const a=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   if(a.byteLength>=33&&a.getUint32(0)===0x89504e47&&a.getUint32(4)===0x0d0a1a0a&&
      a.getUint32(8)===13&&a.getUint32(12)===0x49484452){
     return {type:'image/png',w:a.getUint32(16),h:a.getUint32(20)};
   }
   if(a.byteLength>=12&&a.getUint16(0)===0xffd8){
     let pos=2;
     while(pos+9<=bytes.length&&bytes[pos]===255){
       if(bytes[pos+1]===255){pos++;continue;}
       const marker=bytes[pos+1],n=a.getUint16(pos+2);
       if(n<2||pos+2+n>bytes.length)break;
       if(n>=8&&[0xc0,0xc1,0xc2].includes(marker))return {type:'image/jpeg',w:a.getUint16(pos+7),h:a.getUint16(pos+5)};
       if(marker===0xda||marker===0xd9)break;
       pos+=n+2;
     }
   }
   return {};
 }
 async function decode(entry){
   if(!entry||entry.raw>cap)throw Error('preview');
   const data=await entry.read(cap),{type,w,h}=header(data);
   if(!type||!w||!h||Math.max(w,h)>4096)throw Error('preview');
   let bitmap;
   try{
     bitmap=await createImageBitmap(new Blob([data],{type}));
     const ratio=Math.min(1,880/Math.max(bitmap.width,bitmap.height));
     const c=document.createElement('canvas');
     c.width=Math.max(1,Math.round(ratio*bitmap.width));c.height=Math.max(1,Math.round(ratio*bitmap.height));
     c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
     return {canvas:c,w,h};
   }catch{throw Error('preview');}
   finally{bitmap?.close();}
 }
 function candidate(report,path,holder){
   if(!holder)return;
   holder.replaceChildren();holder.hidden=true;
   if(!/\.(png|jpe?g)$/i.test(path))return;
   const project=report.work.project,entry=project.files.get(path);
   if(!entry||entry.raw>cap)return;
   holder.hidden=false;
   const go=document.createElement('button');
   go.className='soft';go.id='preview';go.textContent=t('查看本地图片','Preview image');
   holder.append(go);
   async function show(){
     go.disabled=true;
     try{
       const result=await decode(entry);
       if(go.parentElement!==holder)return;
       const caption=document.createElement('span');
       caption.textContent=ShelfPaths.base(path)+' · '+result.w+' × '+result.h;
       result.canvas.setAttribute('role','img');result.canvas.setAttribute('aria-label',caption.textContent);
       holder.replaceChildren(result.canvas,caption);
     }catch{
       if(go.parentElement===holder)go.textContent=t('无法预览，请打开原文件核对','Cannot preview. Check the original.');
     }
   }
   go.onclick=show;
   if(project.source.type==='demo')show();
 }
 return {header,candidate};
})(typeof module!=='undefined'?{}:ShelfUI);
if(typeof module!=='undefined')module.exports=ShelfPreview;
