'use strict';
// A small vector practice slide. All timetable entries are fictional.
const RowDemo=(()=>{
 const bus=[['A','21:20','21:38','#0d705f'],['B','21:30','21:48','#3753a1'],['C','21:35','21:52','#b36022']];
 const region=()=>({x:.545,y:.326,w:.398,h:.405});
 function create(en,image=false){
   const t=(a,b)=>en?b:a;
   const w=960,h=540,runs=[],paint=[];
   function text(s,x,y,em,color='#172c36',weight=500,extent=100,align='left'){
     paint.push(g=>{
       g.font=weight+' '+em+'px "Segoe UI","Microsoft YaHei",sans-serif';g.fillStyle=color;g.textAlign=align;
       g.fillText(s,x,y);
     });
     runs.push({text:s,x:(align==='left'?x:x-extent)/w,y:(y-em*.86)/h,w:extent/w,h:em*1.17/h,em});
   }
   function box(x,y,width,height,color,r=0){
     paint.push(g=>{
       g.fillStyle=color;
       g.beginPath();g.roundRect(x,y,width,height,r);g.fill();
     });
   }
   function line(x1,y1,x2,y2,color,width=1,dash=[]){
     paint.push(g=>{
       g.beginPath();g.lineWidth=width;g.strokeStyle=color;
       g.setLineDash(dash);g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.setLineDash([]);
     });
   }
   function point(x,y,fill,rad){
     paint.push(g=>{
       g.beginPath();g.fillStyle=fill;g.arc(x,y,rad,0,2*Math.PI);g.fill();
     });
   }
   box(0,0,w,h,'#fffefa');
   box(46,39,34,7,'#057361',3);
   text(t('校园出行   /   夜间班车','CAMPUS TRANSIT   /   NIGHT SERVICE'),92,49,16,'#225f52',650,en?315:195);
   text(t('虚构时刻表','PRACTICE'),913,49,15,'#41546b',650,en?77:83,'right');
   text(t('从图书馆到东门','Library to East Gate'),43,111,43,'#14343e',700,en?425:311);
   text(t('需在 21:50 前到达','Arrive before 21:50'),910,106,25,'#a24621',650,en?231:217,'right');
   line(46,141,914,141,'#c4d1cb');
   text(t('三趟夜班车','Three departures'),48,195,23,'#162f34',650,en?201:117);
   text(t('发车','Leave'),120,224,14,'#50676d',500,en?40:31);
   text(t('抵达','Arrive'),452,224,14,'#50676d',500,en?43:33,'right');
   for(const [i,record] of bus.entries()){
     const y=257+52*i,x1=[128,224,272][i],x2=[301,397,435][i];
     text(record[0],51,y+8,22,record[3],700,23);
     line(124,y,454,y,'#dee4e6',2,[4,5]);
     line(x1,y,x2,y,record[3],6);
     point(x1,y,record[3],7);point(x2,y,record[3],7);point(x1,y,'#fffefa',3);
   }
   line(416,236,416,385,'#b95228',2,[4,4]);
   text('21:50',398,407,14,'#98431a',650,42);
   box(509,181,402,211,'#eaf1ee',14);
   const cols=[538,648,766],heads=[t('线路','Route'),t('发车','Departure'),t('到达东门','At East Gate')];
   for(const [i,s] of heads.entries())text(s,cols[i],215,15,'#2c504b',650,[53,88,104][i]);
   for(const [i,r] of bus.entries()){
     const y=262+i*48;
     line(535,y-29,885,y-29,'#cddbd6');
     for(let j=0;j<3;j++)text(r[j],cols[j],y,14,j?'#172f2f':r[3],650,j?51:16);
   }
   box(47,449,864,57,'#123f39',12);
   text(t('练习　最晚可以搭哪一趟？','Practice    Which is the last bus you can take?'),73,486,22,'white',600,en?463:301);
   text('A    B    C',886,487,25,'#d8f88b',700,109,'right');
   return {kind:'demo',w,h,runs:image?[]:runs,skipped:0,practice:true,image,
     supplied:region(),draw:g=>paint.forEach(p=>p(g))};
 }
 return {create,bus,region};
})();
