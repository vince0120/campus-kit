'use strict';
// A fictional chalkboard with two foreground silhouettes. Both photos
// below use the same board coordinates. No personal photos are bundled.
const BoardDemo=(()=>{
 function canvas(w,h){
   const c=document.createElement('canvas');c.width=w;c.height=h;return c;
 }
 function classroom(){
   const board=canvas(1680,840),c=board.getContext('2d');
   let seed=777;
   const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   const fill=c.createRadialGradient(760,230,60,790,310,1030);
   fill.addColorStop(0,'#28534f');fill.addColorStop(1,'#102e2d');c.fillStyle=fill;c.fillRect(0,0,1680,840);
   c.lineCap='round';c.lineJoin='round';
   for(let i=0;i<280;i++){
     c.save();c.translate(rand()*1700,rand()*840);
     c.rotate(rand()*.36-.18);c.fillStyle='rgba(211,231,208,'+(rand()*.018)+')';
     c.fillRect(-120,-20,rand()*295,rand()*60);c.restore();
   }
   const white='#f2f5e7',gold='#ffda7d',blue='#9ddceb';
   function label(str,x,y,font,color=white,rotate=0){
     c.save();c.translate(x,y);c.rotate(rotate);c.fillStyle=color;c.font=font;c.fillText(str,0,0);c.restore();
   }
   function line(pts,color=white,width=5){
     c.beginPath();
     pts.forEach(([x,y],i)=>{
       if(!i)c.moveTo(x,y);
       else{
         const [a,b]=pts[i-1],n=Math.ceil(Math.hypot(x-a,y-b)/8);
         for(let j=1;j<n;j++)c.lineTo(a+(x-a)*j/n+rand()*1.3,b+(y-b)*j/n+rand()*1.3);
         c.lineTo(x,y);
       }
     });
     c.strokeStyle=color;c.lineWidth=width;c.stroke();
   }
   const math=n=>'italic '+n+'px "Cambria Math", "Times New Roman", serif';
   label('01',80,118,'bold 45px "Segoe UI",sans-serif',gold);
   line([[72,138],[138,135]],gold,4);
   label('Area under a curve',181,116,math(72),white,-.018);
   line([[80,177],[719,174]],'#6b9a8c',3);
   const x=162,y=611,w=508,amp=280;
   function graph(t){return [x+t*w,y-amp*Math.sin(t*Math.PI)];}
   for(let i=0;i<42;i++){
      const [u,v]=graph((i+.6)/42);line([[u,v+2],[u,y-2]],'rgba(134,202,224,.47)',4);
   }
   line([[91,y],[740,y]],white);line([[720,y-10],[740,y],[720,y+10]]);
   line([[x,665],[x,238]],white);line([[x-10,257],[x,238],[x+10,257]]);
   line(Array.from({length:181},(_,i)=>graph(i/180)),gold,8);
   line([[x-8,y-amp],[x+8,y-amp]]);
   for(let i=0;i<9;i++)line([[x+14+i*26,y-amp],[x+25+i*26,y-amp]],'#94b4a9',3);
   label('0',114,674,math(50));label('1',104,345,math(46));
   label('π',653,677,math(54));label('x',737,660,math(47));label('y',112,247,math(47));
   label('y = sin x',438,289,math(57),gold,-.03);label('A',382,511,math(82),white);
   label('0 ≤ x ≤ π',250,761,math(56),blue,.021);
   line([[807,79],[803,764]],'rgba(202,225,209,.53)',3);
   label('A  =',887,227,math(86));label('∫',1072,264,math(164),gold);
   label('π',1178,108,math(52),gold);label('0',1144,309,math(45),gold);
   label('sin x dx',1210,227,math(88));
   label('=  [ −cos x ]',948,409,math(83),white,-.016);
   label('π',1434,339,math(50),gold);label('0',1435,439,math(47),gold);
   label('=  1 − (−1)',949,565,math(85),blue,.009);
   label('A = 2',1048,735,math(103),gold,-.025);
   line([[984,615],[1385,609],[1390,768],[978,777],[984,615]],gold,4);
   line([[1440,702],[1467,731],[1543,640]],blue,9);
   const pix=c.getImageData(0,0,1680,840);
   for(let i=0;i<pix.data.length;i+=4){
     const chalk=pix.data[i]>135;
     const v=(rand()-.55)*(chalk?27:9);
     const shade=chalk&&rand()<.07 ? .68 : 1;
     for(let j=0;j<3;j++)pix.data[i+j]=pix.data[i+j]*shade+v;
   }
   return pix;
 }
 function photo(board,id,quad){
   const width=1600,height=940;
   const surface=canvas(width,height),c=surface.getContext('2d');
   const back=c.createLinearGradient(0,0,width,height);
   back.addColorStop(0,'#c9c0ac');back.addColorStop(1,'#f2ead7');c.fillStyle=back;c.fillRect(0,0,width,height);
   const transform=BoardPixels.matrix(quad),inv=BoardPixels.invert(transform);
   const pts=quad.map(([x,y])=>[x*width,y*height]);
   c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
   c.lineJoin='round';c.strokeStyle='#6b6258';c.lineWidth=30;c.stroke();
   c.strokeStyle='#acaba1';c.lineWidth=19;c.stroke();
   const raw=c.getImageData(0,0,width,height),out=raw.data;
   const left=id===0 ? .695 : .235;
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     const [u,v]=BoardPixels.project(inv,(x+.5)/width,(y+.5)/height);
     if(u<0||u>1||v<0||v>1)continue;
     const a=4*(y*width+x),b=4*(Math.floor(v*board.height)*board.width+Math.floor(u*board.width));
     for(let ch=0;ch<3;ch++)out[a+ch]=board.data[b+ch]+(id?4:0);
   }
   c.putImageData(raw,0,0);
   // A simple, anonymous foreground shape, with its head and shoulders
   // drawn through the same calibration as the chalkboard.
   const pos=(u,v)=>{
     const [x,y]=BoardPixels.project(transform,left+u,v);
     return [width*x,height*y];
   };
   c.beginPath();c.moveTo(...pos(-.124,1.3));
   c.lineTo(...pos(-.117,.78));
   c.bezierCurveTo(...pos(-.112,.66),...pos(-.04,.68),...pos(-.028,.604));
   c.lineTo(...pos(-.029,.57));
   c.bezierCurveTo(...pos(-.086,.48),...pos(-.064,.264),...pos(.004,.271));
   c.bezierCurveTo(...pos(.077,.257),...pos(.076,.478),...pos(.027,.57));
   c.lineTo(...pos(.031,.622));
   c.bezierCurveTo(...pos(.094,.672),...pos(.11,.667),...pos(.117,.789));
   c.lineTo(...pos(.122,1.3));c.closePath();
   const coat=c.createLinearGradient(0,230,40,height);
   coat.addColorStop(0,'#191e2a');coat.addColorStop(1,'#33425c');
   c.fillStyle=coat;c.fill();
   const data=c.getImageData(0,0,width,height).data;
   surface.width=surface.height=1;
   const safeQuad=[[.003,.006],[.997,.006],[.997,.994],[.003,.994]].map(p=>BoardPixels.project(transform,...p));
   return {width,height,data,quad:safeQuad,masks:[[left-.13,.23,left+.13,1]],reviewed:true};
 }
 function frames(){
   const board=classroom();
   return [
     photo(board,0,[[.083,.116],[.923,.052],[.953,.926],[.038,.851]]),
     photo(board,1,[[.041,.065],[.941,.156],[.924,.845],[.056,.948]])
   ];
 }
 return {frames};
})();
if(typeof module!=='undefined')module.exports=BoardDemo;
