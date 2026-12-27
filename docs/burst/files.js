'use strict';
const BurstFiles=((G)=>{
 const {limits,check,fail}=G;
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 async function digest(input){
   if(!crypto.subtle)return '';
   const hash=await crypto.subtle.digest('SHA-256',input);
   return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
 }
 async function inspect(file,index){
   check(file.size>0&&file.size<=limits.one,'size',G.label(index));
   const input=await file.arrayBuffer();
   let meta,img;
   try{
     meta=PhotoFields.parse(input);
     img=await PhotoRender.bitmap(file,meta);
   }catch{fail('image',G.label(index));}
   try{
     const w=img.width,h=img.height;
     check(Math.max(w,h)/Math.min(w,h)<=12,'aspect',G.label(index));
     const k=Math.min(1,640/Math.max(w,h)),W=Math.max(2,Math.round(w*k)),H=Math.max(2,Math.round(h*k));
     const work=canvas(W,H),ctx=work.getContext('2d',{alpha:false,willReadFrequently:true});
     ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,W,H);
     const {output}=PhotoFields.finishCanvas(await (await jpeg(work,.8)).arrayBuffer(),'JPEG',W,H);
     const clean=new Blob([output],{type:'image/jpeg'});
     const thumb=await base64(clean);
     const sig=G.signature(G.reduce(ctx.getImageData(0,0,W,H).data,W,H),w,h);
     work.width=work.height=1;
     return {w,h,meta,thumb,preview:clean,blob:file,name:file.name,size:file.size,digest:await digest(input),sig};
   }finally{img.close();}
 }
 async function load(files,tick){
   check(files.length>0&&files.length<=limits.count,'count');
   check(files.reduce((sum,f)=>sum+f.size,0)<=limits.total,'total');
   const out=[];
   for(const file of files){
     await tick(out.length,files.length);
     out.push(await inspect(file,out.length));
   }
   return out;
 }
 async function jpeg(canvas,quality=.94){
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   check(blob?.type==='image/jpeg','encode');return blob;
 }
 const base64=blob=>new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(Error('encode'));
   reader.readAsDataURL(blob);
 });
 async function bitmap(item){
   try{return await PhotoRender.bitmap(item.blob,item.meta);}
   catch{fail('decode');}
 }
 const filename=(i,k)=>String(k+1).padStart(2,'0')+'-CK'+G.label(i)+'.jpg';
 function manifest(s,items,GROUPS,withNames=false){
   const {status,ratings}=BurstChoices.stats(s,GROUPS);
   const rows=[['number','suggested_group','status','role','rank','votes','copy','width','height','identical_to',...(withNames?['local_name']:[])]];
   const twins=G.duplicateOf(items);
   items.forEach((it,i)=>{
     const k=s.picks.indexOf(i);
     rows.push([i+1,GROUPS.findIndex(group=>group.includes(i))+1,status[i],s.roles[i],k<0?'':k+1,ratings[i],k<0?'':filename(i,k),it.w,it.h,twins[i]<0?'':twins[i]+1,...(withNames?[it.name]:[])]);
   });
   return '\ufeff'+rows.map(row=>row.map(x=>{
     const txt=String(x).replace(/[\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069]/g,' ');
     return '"'+(/^[\s\ufeff]*[=+@−\-\uff1d\uff0b\uff0d\uff20]/.test(txt)?"'":'')+txt.replaceAll('"','""')+'"';
   }).join(',')).join('\r\n')+'\r\n';
 }
 async function pack(items,s,edge,tick){
   check(s.picks.length&&s.picks.length<=limits.chosen,'empty');
   check([1600,2560,4096,12288].includes(edge),'encode');
   const entries=[];
   let bytes=0;
   for(const [k,i] of s.picks.entries()){
     await tick(k,s.picks.length);
     const item={...items[i],state:Binder.start()};
     let f;
     try{
       f=await PhotoRender.encode(item,{label:'',edge,format:'JPEG'});
     }catch{fail('encode',G.label(i));}
     bytes+=f.file.size;check(bytes<=limits.zip,'zip');
     entries.push({file:f.file,name:filename(i,k)});
   }
   await tick(entries.length,entries.length);
   return Packet.archive(entries);
 }
 // Fresh RGB canvases only. Numbered contact sheets omit names, votes and
 // selection status, so a reviewer can judge all frames independently.
 async function sheets(items,key,en,tick){
   const pages=[],batch=12;
   for(let start=0;start<items.length;start+=batch){
     const paper=canvas(1500,2080),c=paper.getContext('2d',{alpha:false});
     c.fillStyle='#fff';c.fillRect(0,0,1500,2080);c.textBaseline='middle';
     const text=(s,x,y,color,size,weight=500)=>{
       c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';c.fillText(s,x,y);
     };
     text(en?'Photo ballot':'活动选片',40,60,'#103f37',49,700);
     text('CampusKit   /   '+key.slice(-5)+'   /   '+(start/batch+1)+' of '+Math.ceil(items.length/batch),970,60,'#50796e',28);
     text(en?'Tick the photos you recommend. Share only the sheet code and numbers.':'勾选推荐的照片。回复时请带上右上角的批次号和照片编号。',42,126,'#365b50',29);
     for(let i=start;i<Math.min(start+batch,items.length);i++){
       await tick(i,items.length);
       const img=new Image();img.src=items[i].thumb;await img.decode();
       const x=40+((i-start)%3)*480,y=183+Math.floor((i-start)/3)*450;
       const k=Math.min(452/img.width,349/img.height);
       const w=k*img.width,h=k*img.height;
       c.fillStyle='#eff3f1';c.fillRect(x,y,452,349);
       c.drawImage(img,x+(452-w)/2,y+(349-h)/2,w,h);
       c.strokeStyle='#2c564b';c.lineWidth=3;c.strokeRect(x+4,y+374,30,30);
       text('#'+G.label(items[i].index),x+54,y+390,'#113e34',32,650);
       c.strokeStyle='#bdcec8';c.lineWidth=2;c.beginPath();c.moveTo(x+167,y+405);c.lineTo(x+452,y+405);c.stroke();
     }
     text(en?'Private proof sheet • Get permission before sharing.':'内部选片用。请先征得相应许可再分享。',40,2026,'#5b746d',25);
     pages.push({width:1500,height:2080,bytes:new Uint8Array(await (await jpeg(paper,.91)).arrayBuffer())});
     paper.width=paper.height=1;
   }
   return Binder.pdf(pages,'portrait',false);
 }
 return {load,inspect,bitmap,jpeg,manifest,pack,sheets,canvas};
})(BurstGroup);
