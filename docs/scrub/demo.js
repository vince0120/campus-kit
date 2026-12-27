'use strict';
// A fictional event pass and synthetic metadata. No personal photos or locations.
const PhotoDemo=(()=>{
 const bytes=s=>new TextEncoder().encode(s);
 function combine(...parts){
   const out=new Uint8Array(parts.reduce((n,v)=>n+v.length,0));
   let i=0;
   for(const part of parts){out.set(part,i);i+=part.length;}
   return out;
 }
 function segment(marker,payload){
   const n=payload.length+2;
   return combine([255,marker,n>>8,n&255],payload);
 }
 function tiff(orientation=1,le=true){
   const data=new Uint8Array(224),v=new DataView(data.buffer);
   const short=(i,x)=>v.setUint16(i,x,le),long=(i,x)=>v.setUint32(i,x,le);
   const tag=(i,id,type,n,value)=>{
     short(i,id);short(i+2,type);long(i+4,n);
     if(type===3&&n===1)short(i+8,value);else long(i+8,value);
   };
   data.set(bytes(le?'II':'MM'));short(2,42);long(4,8);
   short(8,4);tag(10,0x010f,2,12,182);tag(22,0x0112,3,1,orientation);
   tag(34,0x0132,2,20,200);tag(46,0x8825,4,1,64);
   short(64,5);
   tag(66,0,1,4,0);data.set([2,3,0,0],74);
   tag(78,1,2,2,0);data[86]=78;
   tag(90,2,5,3,132);
   tag(102,3,2,2,0);data[110]=69;
   tag(114,4,5,3,156);
   for(let i=132;i<180;i+=8){long(i,0);long(i+4,1);}
   data.set(bytes('DEMO-CAMERA\0'),182);data.set(bytes('2026:04:18 15:00:00\0'),200);
   return data;
 }
 function tagged(jpeg,orientation=1,le=true){
   return combine(jpeg.subarray(0,2),segment(0xe1,combine(bytes('Exif\0\0'),tiff(orientation,le))),
     segment(0xfe,bytes('DEMO-COMMENT-NOT-FOR-EXPORT')),jpeg.subarray(2));
 }
 async function make(){
   const c=document.createElement('canvas');c.width=1400;c.height=860;
   const g=c.getContext('2d');
   const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
   const circle=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
   const poly=(points,color)=>{g.fillStyle=color;g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fill();};
   function text(s,x,y,size,color,bold=600){
     g.fillStyle=color;g.font=bold+' '+size+'px "Segoe UI", "Microsoft YaHei", sans-serif';g.fillText(s,x,y);
   }
   const sky=g.createLinearGradient(0,0,0,680);sky.addColorStop(0,'#c3e6ed');sky.addColorStop(1,'#f8edc9');
   rect(0,0,1400,860,sky);circle(758,241,124,'#f5a261');
   poly([[0,438],[182,361],[252,390],[382,316],[670,407],[827,349],[980,366],[980,668],[0,655]],'#91bbb0');
   poly([[0,515],[211,487],[438,521],[695,443],[855,455],[999,438],[996,695],[0,664]],'#588d82');
   rect(0,606,980,254,'#347987');
   for(let i=0;i<36;i++)rect((i*73)%900,643+(i*43)%216,26+(i*7)%80,4,'#67abb0');
   const deep='#123f46',paper='#fdf9ec',gold='#d99756';
   for(let side=0;side<2;side++){
     const x=side===0?149:573;
     rect(x,426,238,159,'#f7d799');rect(x,428,238,18,gold);
     poly([[x-30,428],[x+40,394],[x+188,394],[x+268,428]],deep);
     for(let i=0;i<5;i++)for(let j=0;j<2;j++)rect(x+23+i*43,456+j*60,23,39,'#285b60');
   }
   rect(342,382,270,205,paper);rect(322,368,310,25,gold);
   poly([[298,375],[476,288],[652,375]],deep);
   poly([[350,356],[476,300],[601,356]],'#fff4cd');
   circle(476,332,17,deep);circle(476,332,11,'#faaf5a');
   for(let i=0;i<4;i++){rect(373+i*57,437,38,146,'#326469');circle(392+i*57,437,19,'#326469');}
   rect(107,583,746,17,'#fff1ce');rect(57,600,836,20,deep);
   for(const [x,y,r] of [[60,510,90],[135,533,52],[874,484,80],[784,520,60],[295,535,46]]){
     rect(x-5,y,10,95,deep);circle(x,y,r,'#25625c');circle(x-13,y-18,r*.72,'#408273');
   }
   text('海岸摄影社',66,114,66,deep,750);
   text('春日校园漫步',66,193,46,deep,500);text('CAMPUS   PHOTO   WALK',68,251,24,deep,650);
   text('04.18',65,781,79,paper,700);text('15:00   /   湖畔广场',310,779,41,paper,500);
   rect(966,0,434,860,paper);
   g.lineWidth=4;g.strokeStyle='#7ea49a';g.setLineDash([12,14]);g.beginPath();g.moveTo(966,0);g.lineTo(966,860);g.stroke();
   g.setLineDash([]);text('入场凭条',1023,115,55,deep);text('MEMBER  PASS',1026,158,24,'#538079');
   rect(1024,208,322,3,'#bad1c3');text('集合地点',1025,302,31,'#557575',500);text('湖畔广场',1025,369,46,deep);
   text('签到口令',1025,519,31,'#557575',500);
   rect(1015,550,337,106,'#deeadb');text('BAY-204',1033,627,65,deep,750);
   for(let i=0;i<31;i++)rect(1022+i*10,724,i%3===0?7:3,44,deep);
   text('虚构示例   /   DEMO',1026,811,25,'#527776',500);
   const encoded=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94));
   const blob=new Blob([tagged(new Uint8Array(await encoded.arrayBuffer()))],{type:'image/jpeg'});
   return {blob,mask:{x:1010/1400,y:545/860,w:347/1400,h:116/860}};
 }
 return {make,tagged,tiff,combine,segment};
})();
if(typeof module!=='undefined')module.exports=PhotoDemo;
