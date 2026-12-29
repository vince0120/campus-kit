'use strict';
const LoopPaper=(()=>{
 const {dark,slate,lime,white,paper,canvas,rect,rule,label,id,qr}=LoopInk;
 const {groups,invalid:assert}=LoopRoute;
 const sizes={A4:[595.28,841.89,2036],Letter:[612,792,1864]};
 const kinds=['cards','poster','slips','key'];
 const count=(d,k,teams=6)=>k==='slips'?Math.ceil(teams/6):k==='poster'?d.items.length:Math.ceil(d.items.length/4);
 const center={align:'center'};
 const path=route=>[...route,route[0]].map(id).join(' → ');
 function card(c,d,i,h,en,marks){
   const a=d.items[d.heads[i]].a,q=d.items[i].q,at=i+1;
   rect(c,0,0,660,h,14,white,dark,3);
   rect(c,8,8,644,168,10,paper[i%6]);
   label(c,en?'ARRIVE HERE IF YOU GOT':'找到这个答案，就在本站答题',32,17,596,38,21,18,{color:slate});
   label(c,a,24,53,612,116,75,22,{...center,at});
   rule(c,1,185,659,185,slate,[10,8]);
   rect(c,26,211,106,78,10,dark);
   label(c,id(i),29,213,100,74,51,39,{...center,color:white});
   label(c,d.title,154,204,479,90,31,18,{at});
   label(c,q,32,314,596,h-568,47,20,{at,bold:600,top:true,spacing:1.36});
   rule(c,28,h-232,632,h-232,'#9db6b7');
   const built=!!d.preset;
   const tip=en?'Find the next card by your answer. Visit all '+d.items.length+' stops and return to your start.':
     '算出答案，找到写着它的下一站。走完 '+d.items.length+' 站，回到起点。';
   label(c,tip,32,h-218,built?353:596,140,26,19,{bold:500,at});
   label(c,built?(en?'Scan to play online →':'扫码从本站开始线上练习 →'):'CampusKit  /  Loop Cards',32,h-74,358,51,22,17,{color:slate});
   if(built){
     const url=LoopExamples.invite(d.preset,d.round,i,en);
     // Keep print codes on the pixel grid, including a twofold poster scale.
     const box=qr(c,url,412,h-227,213),m=c.getTransform();
     marks.push({...box,x:m.e+m.a*box.x,y:m.f+m.d*box.y,w:m.a*box.w});
   }
 }
 function key(c,d,page,en){
   const edge=56,h=(c.canvas.height-320)/4;
   rect(c,edge,55,1328,90,12,dark);
   label(c,en?'TEACHER KEY':'教师答案',80,59,280,82,35,29,{color:lime});
   label(c,d.title,368,59,985,82,35,21,{align:'right',color:white});
   label(c,path(d.order),edge,157,1328,93,31,21,{color:dark});
   for(let t=0;t<4;t++){
     const i=page*4+t;if(i>=d.items.length)break;
     const y=260+h*t,n=d.next[i],v=d.items[i],at=i+1;
     rect(c,edge,y,1328,h-18,11,white,slate);
     rect(c,edge+12,y+12,619,79,8,paper[i%6]);
     label(c,(en?'Stop ':'本站 ')+id(i)+'   →   '+(en?'Next ':'下一站 ')+id(n),85,y+12,580,79,36,24);
     label(c,v.a,715,y+8,628,86,39,18,{at});
     label(c,v.q,84,y+109,592,h-151,30,18,{bold:500,top:true,at});
     rule(c,690,y+108,690,y+h-47,'#99b1af');
     label(c,v.why||(en?'No explanation':'未填解析'),715,y+109,633,h-151,28,18,{bold:500,top:true,color:slate,at});
   }
 }
 function slip(c,d,g,start,y,h,en){
   const title=(en?'Group ':'第 ')+id(g)+(en?'   ·   Start at ':' 组   ·   起点 ')+id(start);
   const n=d.items.length+1,wide=Math.min(13,n);
   rule(c,48,y,1392,y,slate,[9,9]);label(c,title,62,y+9,444,66,32,22);
   label(c,d.title,514,y+10,854,65,27,16,{color:slate,align:'right'});
   const x=61,w=1318/wide,height=(h-141)/2;
   for(let i=0;i<n;i++){
     const left=x+(i%wide)*w,top=y+79+Math.floor(i/wide)*height;
     rect(c,left,top,w-6,height-5,5,i===0?paper[start%6]:white,slate);
     if(!i)label(c,id(start),left+3,top+1,w-12,height-7,40,26,center);
     if(i===n-1)label(c,'↩',left+w-38,top+1,30,36,23,17,{...center,color:slate});
   }
   label(c,en?'Write each stop number in order, including your return.':'按顺序填入站号，最后一格写返回的起点。',63,y+h-55,855,42,24,19,{color:slate});
   label(c,(en?'Team':'队名')+'  _____________________',930,y+h-55,436,42,24,18,{align:'right'});
 }
 function draw(d,options,page=0){
   const {kind='cards',size='A4',teams=6,en=false}=options,total=count(d,kind,teams);
   assert(kinds.includes(kind)&&Object.hasOwn(sizes,size),'format');
   assert(Number.isInteger(page)&&page>=0&&page<total,'start');
   const height=sizes[size][2],c=canvas(1440,height),marks=[];
   if(kind==='key')key(c,d,page,en);
   else if(kind==='slips'){
     const starts=groups(d.order,teams),h=Math.floor((height-110)/6);
     for(let i=0;i<6;i++){
       const g=page*6+i;if(g>=teams)break;
       slip(c,d,g,starts[g],54+h*i,h,en);
     }
   }else{
     const zoom=kind==='poster'?2:1,per=zoom===1?4:1,h=(height-132)/2;
     for(let k=0;k<per;k++){
       const i=page*per+k;if(i>=d.items.length)break;
       c.save();c.translate(zoom===1?48+k%2*684:60,zoom===1?53+Math.floor(k/2)*(h+22):66);
       c.scale(zoom,zoom);card(c,d,i,h,en,marks);c.restore();
     }
   }
   label(c,'CampusKit    /    '+(en?'Loop Cards':'解题接龙')+'    ·    '+(d.preset?'R'+d.round:en?'Custom':'自编')+
     '    ·    '+(page+1)+' / '+total,76,height-43,1288,37,20,16,{color:slate,...center});
   return {canvas:c.canvas,marks,total};
 }
 function blob(canvas,type='image/png'){
   return new Promise((ok,no)=>canvas.toBlob(v=>v?ok(v):no(Error('export')),type,.95));
 }
 async function pdf(d,options,progress=()=>{}){
   const {kind,teams,size}=options,[width,height]=sizes[size],n=count(d,kind,teams);
   const out=await PDFLib.PDFDocument.create({updateMetadata:false});
   for(let i=0;i<n;i++){
     progress(i+1,n);
     const {canvas}=draw(d,options,i);
     const bytes=await (await blob(canvas,'image/jpeg')).arrayBuffer();
     canvas.width=1;canvas.height=1;
     const img=await out.embedJpg(bytes);
     out.addPage([width,height]).drawImage(img,{width,height});
   }
   const bytes=await out.save(),read=await PDFLib.PDFDocument.load(bytes,{updateMetadata:false});
   assert(read.getPageCount()===n,'export');
   return bytes;
 }
 return {count,draw,blob,pdf,path};
})();
