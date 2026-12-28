'use strict';
// Two original optics cards rendered to JPEG. There is no text layer.
// The demonstration selects the four body lines below the illustration.
const ScanSample=(()=>{
 const body=english=>english?[
   ['Parallel rays pass through a thin converging lens.',
    'They meet at a point on the far side of the lens.',
    'The focal length is the distance from the lens to that point.',
    'A more powerful lens has a shorter focal length.'],
   ['Move the screen until a distant object looks sharp.',
    'Measure the distance between the lens and the screen.',
    'Repeat the measurement and take the mean.',
    'The mean is an estimate of the focal length.']
 ]:[
   ['平行于主光轴的光线穿过凸透镜。',
    '这些光线会在透镜另一侧的焦点会聚。',
    '从光心到焦点的距离叫作焦距。',
    '透镜会聚光线的能力越强，焦距越短。'],
   ['将透镜对准远处的景物，移动光屏。',
    '像最清晰时，量出透镜到光屏的距离。',
    '重复三次，取测量结果的平均值。',
    '这个平均值可以作为焦距的估计值。']
 ];
 const zone=[.04,.568,.965,.953];
 async function make(en,i){
   const {canvas:c,ctx:g}=ScanFiles.make(1600,1270);
   const ink='#172c4a',violet='#474985',teal='#007a6f',coral='#d35437';
   function text(x,y,value,size,weight=400,color=ink,family='"Segoe UI","Microsoft YaHei",sans-serif'){
     g.fillStyle=color;g.font=weight+' '+size+'px '+family;g.fillText(value,x,y);
   }
   function stroke(x,y,u,v,width,color){
     g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=color;g.stroke();
   }
   function arrow(x,y,u,v,color,w=6,point=.62){
     stroke(x,y,u,v,w,color);
     const dx=u-x,dy=v-y;
     g.save();g.translate(x+point*dx,y+point*dy);g.rotate(Math.atan2(dy,dx));
     g.fillStyle=color;g.beginPath();g.moveTo(15,0);g.lineTo(-15,-14);g.lineTo(-15,14);g.fill();g.restore();
   }
   const title=en?(i?'Measuring the distance':'A converging lens'):(i?'光屏上的像':'凸透镜与焦点');
   g.fillStyle='#fffdf4';g.fillRect(0,0,c.width,c.height);
   g.fillStyle=teal;g.fillRect(98,65,32,32);
   text(152,94,'LAB  04    /    OPTICS',34,700,teal);
   text(1431,94,'0'+(i+1),34,700,teal);stroke(96,129,1504,129,3,'#c0cfc7');
   text(93,232,title,en?83:82,700,ink,en?'Georgia,serif':'"Microsoft YaHei",sans-serif');
   g.save();g.beginPath();g.roundRect(96,285,1408,396,26);g.clip();
   g.fillStyle='#e6f2ef';g.fillRect(96,285,1408,396);
   for(let k=0;k<34;k++)stroke(107+k*44,285,107+k*44,681,1.8,'#d2e5e3');
   for(let k=0;k<10;k++)stroke(96,307+k*44,1504,307+k*44,1.8,'#d2e5e3');
   const axis=479,L=694,F=1084;
   g.setLineDash([14,12]);stroke(132,axis,1470,axis,4,'#527c8c');g.setLineDash([]);
   g.beginPath();g.moveTo(L,306);g.bezierCurveTo(L+72,390,L+72,570,L,652);
   g.bezierCurveTo(L-72,570,L-72,390,L,306);g.fillStyle='#b5dcec';g.fill();g.strokeStyle=violet;g.lineWidth=6;g.stroke();
   for(const off of [-125,0,125]){
     if(!off&&i)continue;
     const color=off<0?coral:off>0?violet:teal;
     arrow(171,axis+off,L,axis+off,color);
     arrow(L,axis+off,i?F:1434,axis+(i?0:off*(1-(1434-L)/(F-L))),color,6,i?.58:.29);
   }
   if(i){
     stroke(F+8,330,F+8,628,14,ink);stroke(F-33,635,F+49,635,14,ink);
     text(1135,376,en?'Screen':'光屏',40,600,violet);
     stroke(L+42,590,F-20,590,3,teal);
     text(832,643,'d',55,600,teal,'Georgia');
   }
   g.beginPath();g.arc(F,axis,13,0,2*Math.PI);g.fillStyle=ink;g.fill();
   text(L-69,448,'O',46,600,ink,'Georgia');text(F+26,457,'F',46,600,ink,'Georgia');
   g.restore();
   for(const [j,row] of body(en)[i].entries())text(105,808+j*112,row,en?45:53);
   stroke(96,1186,1504,1186,3,'#c0cfc7');
   text(101,1240,'CAMPUSKIT     /     FIELD LAB',26,600,teal);
   const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));
   ScanFiles.free(c);
   return new File([blob],'Optics-0'+(i+1)+'.jpg',{type:'image/jpeg'});
 }
 return {zone,make};
})();
