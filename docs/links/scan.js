'use strict';
function LinkScanner(current){
 const {$}=Kit,{tr,explain}=LinkCopy;
 const canvas=$('scan'),output=$('result'),ctx=canvas.getContext('2d');
 let photo=null,box=null,start=null,last=null,found=null,error='',serial=0;
 const clip=n=>Math.min(1,Math.max(n,0));
 function paint(){
   $('emptyPhoto').hidden=!!photo;canvas.hidden=!photo;$('erasePhoto').disabled=$('full').disabled=!photo;
   if(!photo)return;
   const w=canvas.width,h=canvas.height;
   ctx.drawImage(photo,0,0,w,h);
   ctx.lineWidth=Math.max(3,w/220);
   if(box){
     const [a,b,c,d]=box;ctx.fillStyle='#0e222e77';ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(a*w,b*h,(c-a)*w,(d-b)*h);
     ctx.fill('evenodd');ctx.strokeStyle='#d3fc7d';ctx.strokeRect(a*w,b*h,(c-a)*w,(d-b)*h);
   }
   if(found){
     ctx.beginPath();
     for(const [i,[a,b]] of found.entries())if(i)ctx.lineTo(a*w,b*h);else ctx.moveTo(a*w,b*h);
     ctx.closePath();ctx.strokeStyle='#e9852d';ctx.stroke();
   }
 }
 function refresh(){
   const {data,index}=current();
   const card=data?.cards[index];
   $('expected').textContent=card?LinkArt.digits(index+1)+' · '+card.title+' · '+card.host:'';
   output.hidden=true;output.className='note';
   if(error){
     output.className='error';output.hidden=false;output.textContent=error;return;
   }
   if(!data||!photo||!last)return;
   output.hidden=false;
   if(!last.read){
     output.className='error';
     output.textContent=tr('未读出。请框选一个正向黑白码，四周留白，避免反光。','No code read. Drag around one dark-on-light code with a white border. Avoid glare.');
     return;
   }
   const hits=LinkCards.lookup(last.read,data.cards);
   if(hits.includes(index)){
     output.textContent=tr('橙框内的码与当前卡片网址逐字节一致。','The outlined code matches this card’s URL byte for byte.');
     if(hits.length>1)output.textContent+=tr(' 这些卡使用相同地址。',' The matching cards are ')+hits.map(i=>LinkArt.digits(i+1)).join(', ');
   }else{
     output.className='error';
     output.textContent=hits.length?tr('当前卡不匹配。橙框内的码对应卡号 ','Different card. The outlined code belongs to ')+hits.map(i=>LinkArt.digits(i+1)).join(', '):
       tr('读到了二维码，但内容与本组全部网址都不一致。','A code was read. It does not match any address in this deck.');
   }
 }
 function scan(){
   if(!photo)return;
   const [x,y,r,b]=box||[0,0,1,1];
   const rw=(r-x)*photo.width,rh=(b-y)*photo.height;
   const tmp=document.createElement('canvas'),g=tmp.getContext('2d',{willReadFrequently:true});
   found=null;error='';last={read:null};
   try{
     for(const bound of [1450,820]){
       const k=Math.min(2,bound/Math.max(rw,rh));
       const w=tmp.width=Math.round(rw*k),h=tmp.height=Math.round(rh*k);
       if(Math.min(w,h)<32)continue;
       g.imageSmoothingEnabled=k<=1;g.imageSmoothingQuality='high';
       g.drawImage(photo,x*photo.width,y*photo.height,rw,rh,0,0,w,h);
       const read=LinkCards.decode({rgba:g.getImageData(0,0,w,h).data,w,h});
       if(!read)continue;
       last={read};
       found=['topLeftCorner','topRightCorner','bottomRightCorner','bottomLeftCorner'].map(key=>{
         const p=read.location[key];return [x+(r-x)*p.x/w,y+(b-y)*p.y/h];
       });
       break;
     }
   }catch{error=explain(Error('photo'));}
   finally{tmp.width=tmp.height=1;}
   paint();refresh();
 }
 function clear(){
   serial++;photo?.close();
   photo=box=found=last=start=null;error='';canvas.width=canvas.height=1;paint();refresh();
 }
 async function load(file){
   if(!file)return;
   const id=++serial;
   let bitmap;
   try{
     if(file.size>24*1048576)throw Error('photo');
     bitmap=await PhotoRender.bitmap(file,PhotoFields.parse(new Uint8Array(await file.arrayBuffer())));
     if(Math.min(bitmap.width,bitmap.height)<32)throw Error('photo');
     if(id!==serial){bitmap.close();return;}
     photo?.close();photo=bitmap;box=start=null;
     const k=Math.min(1,1450/Math.max(photo.width,photo.height));
     canvas.width=Math.round(photo.width*k);canvas.height=Math.round(photo.height*k);
     scan();
   }catch{
     bitmap?.close();if(id===serial){clear();error=explain(Error('photo'));refresh();}
   }
 }
 function pos(e){
   const b=canvas.getBoundingClientRect();return [clip((e.clientX-b.x)/b.width),clip((e.clientY-b.top)/b.height)];
 }
 canvas.onpointerdown=e=>{
   if(!photo||!e.isPrimary||e.button!==0)return;
   start=pos(e);canvas.setPointerCapture(e.pointerId);found=null;last=null;refresh();
 };
 function move(e){
   if(!start||!e.isPrimary)return;
   const p=pos(e);
   box=[Math.min(start[0],p[0]),Math.min(start[1],p[1]),Math.max(start[0],p[0]),Math.max(start[1],p[1])];paint();
 }
 canvas.onpointermove=move;
 canvas.onpointerup=e=>{
   if(!start||!e.isPrimary)return;
   move(e);start=null;
   if((box[2]-box[0])*canvas.width<12||(box[3]-box[1])*canvas.height<12)box=null;
   scan();
 };
 canvas.onpointercancel=()=>{start=box=null;paint();};
 $('full').onclick=()=>{box=null;scan();};
 $('photo').onclick=()=>$('file').click();
 $('file').onchange=e=>{const file=e.target.files[0];e.target.value='';load(file);};
 return {refresh,paint,clear,load};
}
