'use strict';
// Original weekly schedule rendered as a raster. The same detector and OCR
// process this canvas and imported images. Course strings are never passed
// to the form, calendar generator or recognition engine.
const GridSample=(()=>{
 const bells=['08:00-08:45','08:55-09:40','10:00-10:45','10:55-11:40','14:00-14:45','14:55-15:40',
   '16:00-16:45','16:55-17:40','19:00-19:45','19:55-20:40','20:50-21:35','21:40-22:25'];
 function make(en=false){
   const {canvas,ctx:g}=ScanFiles.make(1520,1216);
   const t=(zh,english)=>en?english:zh;
   const family='"Segoe UI","Microsoft YaHei","PingFang SC",sans-serif';
   function rect(x,y,w,h,c,r=0){
     g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
   }
   function label(s,x,y,size,color,bold=500,align='left',max=999){
     g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
     g.font=bold+' '+size+'px '+family;g.fillText(s,x,y,max);
   }
   const ink='#20314a',sub='#6a7889';
   rect(0,0,1520,1216,'#fbfaf6');
   label(t('周课表','Week 03'),48,62,53,ink,720);
   label(t('第 3 周','Spring term'),en?290:252,67,33,sub,600);
   label('2027  /  03',1460,64,36,ink,600,'right');
   const left=144,top=232,dx=268,dy=118;
   rect(left,top,5*dx,8*dy,'#f0efea',19);
   for(let j=1;j<5;j++)rect(left+j*dx-1,top,3,8*dy,'#fbfaf6');
   for(let j=1;j<8;j++)rect(left,top+j*dy-2,5*dx,3,'#fbfaf6');
   for(let i=0;i<5;i++){
     const x=left+dx*(i+.5);
     label(t('周'+'一二三四五'[i],['Mon','Tue','Wed','Thu','Fri'][i])+'  '+(15+i),x,177,36,ink,650,'center');
   }
   for(let i=0;i<8;i++){
     const y=top+dy*(i+.5);
     label(String(i+1),76,y-33,30,ink,700,'center');
     label(bells[i].split('-')[0],76,y+2,26,sub,500,'center');
     label(bells[i].split('-')[1],76,y+34,26,sub,500,'center');
   }
   const colors=[
     ['#9ee1ce','#133f3f'],['#feedad','#613c16'],['#c9d9fc','#233c76'],
     ['#f6bda5','#562d25'],['#d8c9f1','#382560'],['#a5dbe9','#133950']
   ];
   const classes=[
     [1,1,'光学实验','Optics Lab','B305',0],
     [3,1,'线性代数','Algebra','A103',2],
     [5,1,'大学英语','English','C402',4],
     [2,3,'数据结构','Algorithms','D206',3],
     [4,3,'材料力学','Mechanics','E207',1],
     [1,5,'概率统计','Statistics','A208',2],
     [4,5,'大学英语','English','C402',4],
     [2,7,'体育选修','Tennis','P302',5],
     [5,7,'数据结构','Algorithms','D206',3]
   ];
   for(const [day,first,cn,eng,room,color] of classes){
     const x=left+dx*(day-1),y=top+dy*(first-1);
     const [bg,fg]=colors[color];
     rect(x+9,y+9,dx-18,dy*2-18,bg,21);
     label(t(cn,eng),x+dx/2,y+100,en?39:46,fg,700,'center',222);
     label(room,x+dx/2,y+158,36,fg,560,'center',212);
   }
   return canvas;
 }
 return {make,bells};
})();
