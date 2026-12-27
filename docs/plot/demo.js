'use strict';
// A wholly synthetic, slightly oblique chart. Both series use known values.
// Draw in the same projective coordinates the student sees on the page.
function plotExample(){
 const w=1360,h=820,doc=document.createElement('canvas');
 doc.width=w;doc.height=h;
 const g=doc.getContext('2d');
 const image={id:'CampusKit-signal-demo-1',w,h};
 const cal={quad:[[.122,.174],[.915,.12],[.945,.818],[.14,.871]],x:[0,10,'linear'],y:[0,100,'linear']};
 const m=PlotMath.calibrate(cal,w,h),xy=(x,y)=>{const p=m.project(x/10,1-y/100);return [p[0]*w,p[1]*h];};
 const pen='#263e48',gray='#516970',sea='#108177',amber='#d85b25';
 function path(points,c,size=2){
   g.strokeStyle=c;g.lineWidth=size;g.beginPath();
   points.forEach(([x,y],i)=>i?g.lineTo(...xy(x,y)):g.moveTo(...xy(x,y)));g.stroke();
 }
 function text(s,x,y,size,c=pen,align='center',bold=false,angle=-.041){
   g.save();g.translate(...xy(x,y));g.rotate(angle);g.textAlign=align;
   g.textBaseline='middle';g.fillStyle=c;g.font=(bold?'bold ':'')+size+'px Arial, sans-serif';
   g.fillText(s,0,0);g.restore();
 }
 function dot(x,y,r,fill,stroke){
   g.beginPath();g.arc(...xy(x,y),r,0,Math.PI*2);g.fillStyle=fill;g.fill();
   g.strokeStyle=stroke;g.lineWidth=3;g.stroke();
 }
 g.fillStyle='#fffefa';g.fillRect(0,0,w,h);
 text('Fig. 3     Signal response',-.49,114,34,pen,'left',true);
 text('t  (s)',5,-14,28,pen,'center',true);
 text('U  (mV)',-.97,50,28,pen,'center',true,-Math.PI/2-.04);
 for(let j=0;j<=10;j++){
   path([[j,0],[j,100]],j%2?'#eff1ed':'#dbe1dd');
   if(j%2===0){path([[j,0],[j,-1.6]],gray,3);text(j+'',j,-5.8,27,gray);}
   path([[0,j*10],[10,j*10]],j%2?'#eff1ed':'#dbe1dd');
   if(j%2===0){path([[0,j*10],[-.085,j*10]],gray,3);text(j*10+'',-.17,j*10,27,gray,'right');}
 }
 path([[0,0],[0,100],[10,100],[10,0],[0,0]],gray,3);
 const rows=[[0,9,5,12],[1,34,29,39],[2,53,47,58],[3,65,60,69],[4,74,67,79],[5,80,75,86],[6,84,78,88],[7,87,81,92],[8,89,84,93],[9,90,85,95],[10,91,86,96]];
 path(rows,sea,5);
 for(const [x,y,lo,hi] of rows){
   path([[x,lo],[x,hi]],sea,4);
   for(const r of [lo,hi])path([[x-.118,r],[x+.118,r]],sea,4);
   dot(x,y,10,sea,'#fffefa');
 }
 const curve=Array.from({length:301},(_,i)=>[i/30,6+57*(1-Math.exp(-i/137))]);
 path(curve,amber,6);
 for(const [x,name,color] of [[7.92,'A',sea],[9.18,'B',amber]]){
   path([[x,110],[x+.55,110]],color,6);
   if(name==='A')dot(x+.275,110,9,sea,'#fffefa');
   text(name,x+.68,110,27,pen,'left',true);
 }
 const points=[2,4,6].map((i,k)=>{
   const [x,y,lo,hi]=rows[i];
   return {id:k+1,series:'A',p:m.at(x,y),up:m.at(x,hi),down:m.at(x,lo)};
 });
 const state={type:'ck-plot-1',image,cal,next:4,source:'CampusKit · Fig. 3 (demo)',xlabel:'t (s)',ylabel:'U (mV)',meaning:'unknown',points,checks:[]};
 return {doc,state,sample:m.at(5,curve[150][1])};
}
