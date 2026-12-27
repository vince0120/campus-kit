'use strict';
// Original illustrated campus festival. Deliberate changes in framing,
// focus, print and ribbon position make repeatable comparison targets.
const BurstDemo=(()=>{
 const {canvas,jpeg}=BurstFiles;
 const W=1600,H=1080,tau=2*Math.PI;
 function scene(id,i){
   const paper=canvas(W,H),c=paper.getContext('2d');
   let seed=2183807+id*59;
   const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
   const gradient=(x,y,u,v,...colors)=>{
     const g=c.createLinearGradient(x,y,u,v);
     colors.forEach((color,j)=>g.addColorStop(j/(colors.length-1),color));return g;
   };
   function line(pt,color,w,dash=[]){
     c.beginPath();pt.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));
     c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash);c.stroke();c.setLineDash([]);
   }
   function shape(pt,color){
     c.beginPath();pt.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
   }
   function dot(x,y,r,color){
     c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
   }
   function word(s,x,y,size,color,weight=800){
     c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+size+'px "Arial","Microsoft YaHei",sans-serif';c.fillText(s,x,y);
   }
   function block(x,y,w,h,angle,fn){
     c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);fn();c.restore();
   }
   function star(x,y,r,color){
     shape(Array.from({length:8},(_,j)=>[x+Math.cos(Math.PI*j/4)*r*(j%2?.31:1),y+Math.sin(Math.PI*j/4)*r*(j%2?.31:1)]),color);
   }
   function ribbon(x,y,len,color,n=12){
     const pts=Array.from({length:n+1},(_,j)=>[x+len*j/n,y+80*Math.sin(Math.PI*j/n)]);
     line(pts,'#4e443f',3);
     pts.slice(1).forEach(([u,v],k)=>{
       const [a,b]=pts[k];
       shape([[a+6,b],[u-6,v],[(u+a)/2-12,(b+v)/2+75]],color[k%color.length]);
     });
   }
   const red='#e95132',blue='#115765',yellow='#ffcc4c',paperWhite='#fff2d2';
   function kite(x,y,k,angle,main=false){
     block(x,y,k,k,angle,()=>{
       const top=[0,-318],right=[253,-60],bottom=[0,334],left=[-253,-60],mid=[0,-60];
       let px=0,py=300;
       for(let j=0;j<48;j++){
         const u=Math.sin(j*.14+i*.2)*Math.min(j,15)*4,v=py+13;
         line([[px,py],[u,v]],'#6e4e39',2.5);
         if(j%7===3)shape([[u-30,v-14],[u+29,v+14],[u+25,v-13],[u-23,v+19]],j%2===0?red:yellow);
         px=u;py=v;
       }
       const shapes=[[top,left,mid],[right,top,mid],[mid,left,bottom],[mid,right,bottom]];
       shapes.forEach((t,j)=>shape(t,(main?[yellow,red,red,blue]:[red,paperWhite,blue,yellow])[j]));
       for(let j=1;j<20;j++){
         const t=j/20;
         line([[-253*t,-318+258*t],[0,-318+258*t],[253*t,-318+258*t]],'#fff8d836',1.7);
         line([[-253*t,334-394*t],[0,334-394*t],[253*t,334-394*t]],'#ffefd32e',1.4);
       }
       const frame=[left,top,right,bottom,left];
       line(frame,'#fff3c8',7);
       line(frame.map(([u,v])=>[u*.956,v*.956]),'#6b382b90',2.1,[6,4]);
       line([left,right],'#fff3c6',4);line([top,bottom],'#fff6d7',4);
       if(main){
         for(let j=0;j<24;j++){
           const a=tau*j/24;
           line([[108*Math.cos(a),108*Math.sin(a)-33],[126*Math.cos(a),126*Math.sin(a)-33]],'#ffe7ac',5);
         }
         dot(0,-33,101,'#ffeeca');dot(0,-33,92,blue);
         word('K I T E   C L U B',0,-85,14,'#fff5d9');
         word(i===3?'17':'07',0,-26,83,'#fff4d0');
         word('2 0 2 6',0,21,15,yellow);
         star(-163,-102,31,paperWhite);star(159,-33,29,paperWhite);
         star(7,185,37,yellow);
       }
     });
   }
   c.lineJoin=c.lineCap='round';
   const tx=[0,27,-16,8][i],ty=[0,-14,20,3][i];
   c.translate(tx,ty);
   if(id===0){
     rect(-70,-50,1750,1220,gradient(100,-50,240,1160,'#207894','#5bb6c2','#f7d491','#ffaf69'));
     const glow=c.createRadialGradient(300,656,25,300,656,503);
     glow.addColorStop(0,'#ffedafdd');glow.addColorStop(1,'#ffe3a300');
     rect(-80,50,1100,1020,glow);dot(305,668,90,'#fff2bf');
     for(let j=0;j<18;j++){
       const x=rand()*1780-110,y=rand()*650+75,w=rand()*205+58;
       c.fillStyle='#fffbd42e';c.beginPath();c.ellipse(x,y,w,w*.09,-.078,0,tau);c.fill();
     }
     for(let j=0;j<46;j++){
       const x=j*45-110,w=38+rand()*49,y=740+rand()*136;
       rect(x,y,w,420,'#647e79');
       for(let k=0;k<4;k++)for(let r=0;r<5;r++)rect(x+5+k*(w-9)/4,y+16+r*22,5,10,rand()<.6?'#9cb192':'#ffcf8299');
     }
     for(let j=0;j<54;j++)dot(j*36-100,900+rand()*87,60+rand()*36,'#315c57');
     for(let j=0;j<48;j++)dot(j*40-110,990+rand()*99,56+rand()*70,'#184b47');
     ribbon(-40,8,635,[yellow,paperWhite,red,blue],7);ribbon(1110,-62,590,[red,yellow,paperWhite],6);
     kite(280,388,.32,-.34);kite(1380,577,.45,.34);
     kite(1134,264,.15,.21);
     kite(802,515,1.12,.176+i*.004,true);
     for(let j=0;j<27;j++)dot(80+rand()*1560,927+rand()*140,6+rand()*9,'#ffdc7988');
   }else if(id===1){
     rect(-80,-60,1800,1240,gradient(0,0,170,1050,'#fee3a2','#dc8651','#9b452e'));
     for(let j=0;j<45;j++)line([[-100,24*j],[1700,24*j+148]],'#9b4c321e',2+rand()*2);
     function badge(x,y,k,angle,title,tone,text,sub){
       block(x,y,k,k,angle,()=>{
         c.shadowColor='#43150c80';c.shadowBlur=29;c.shadowOffsetY=24;dot(0,0,310,paperWhite);
         c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent';dot(0,0,290,tone);
         for(let j=0;j<60;j++){
           const a=tau*j/60;
           dot(Math.sin(a)*267,Math.cos(a)*267,j%5?3:6,text);
         }
         word(title,0,-143,38,text);
         star(0,-49,67,text);
         word(sub,0,87,110,text);
         word('★   ★   ★',0,180,26,text);
         c.fillStyle='#ffffff15';c.beginPath();c.ellipse(-73,-111,203,108,-.57,0,tau);c.fill();
       });
     }
     badge(1276,125,.995,.31,'FILM',blue,'#faf1bf','01');
     badge(200,940,.96,-.19,'MUSIC',red,paperWhite,'03');
     badge(1408,922,.8,.27,'ART',yellow,blue,'05');
     badge(780+i*4,525,1.2,-.14+i*.02,'C A M P U S',paperWhite,blue,i===2?'FEST.':'FEST');
   }else{
     rect(-100,-90,1850,1300,gradient(40,0,150,1160,'#0d2049','#154b70','#933b69'));
     for(let j=0;j<230;j++)dot(rand()*1720-60,rand()*970-30,1.8+rand()*2.6,'#ffe9c9aa');
     for(let j=0;j<7;j++){
       const x=62+j*240,dx=rand()*680-290;
       shape([[x-35,974],[x+35,974],[x+dx+159,-90],[x+dx-146,-90]],'#7ceef91e');
     }
     dot(800,508,341,'#ff9861');dot(800,508,316,'#faca83');
     for(let j=0;j<7;j++)rect(453,543+j*43,697,4+j*3,'#e78e71');
     block(824,485,1,1,-.12+i*.009,()=>{
       word('OPEN AIR',0,-101,63,blue);
       word('NIGHT',0,66,191,'#143547');
       word('•   1 9 : 3 0   •',0,204,43,'#fff6d3');
     });
     for(let j=0;j<49;j++)star(rand()*1760-70,rand()*1100,3+rand()*15,'#ffe4ac');
     for(let j=0;j<29;j++){
       const x=j*67-100;
       line([[x,1230],[x-65,810+130*rand()]],['#96efdd','#ffc55d','#e975a6'][j%3],14);
     }
   }
   c.resetTransform();
   const frame=canvas(W,H),p=frame.getContext('2d');
   if(i===0)p.filter='blur(3px)';
   if(i===2)p.filter='brightness(.91) saturate(.9)';
   p.drawImage(paper,0,0);p.filter='none';paper.width=paper.height=1;
   const vignette=p.createRadialGradient(790,490,315,790,490,1040);
   vignette.addColorStop(0,'#061f2600');vignette.addColorStop(1,'#052d383d');
   p.fillStyle=vignette;p.fillRect(0,0,W,H);
   return frame;
 }
 async function all(){
   const out=[];
   for(const [id,n] of [[0,4],[1,3],[2,3]]){
     for(let j=0;j<n;j++){
       const work=scene(id,j);
       const blob=await jpeg(work,.93);
       out.push(new File([blob],'Club-'+BurstGroup.label(out.length)+'.jpg',{type:'image/jpeg'}));
       work.width=work.height=1;
     }
   }
   return out;
 }
 return {all,scene};
})();
