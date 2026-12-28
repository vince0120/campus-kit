'use strict';
// An original four-sheet cartography notebook drawn as vector PDF content.
const SpreadSample=(()=>{
 async function create(){
   const {PDFDocument,StandardFonts,rgb}=PDFLib;
   const doc=await PDFDocument.create();
   const fonts=[];
   for(const font of [StandardFonts.Helvetica,StandardFonts.HelveticaBold,StandardFonts.TimesRomanBold,StandardFonts.Courier])
     fonts.push(await doc.embedFont(font));
   doc.setTitle('Field studies / Mapping a hill');
   doc.setCreator('CampusKit');
   const color=s=>rgb(...[0,2,4].map(a=>parseInt(s.slice(a,a+2),16)/255));
   const ink='13373B',green='287961',orange='D45D32',light='F9F5E8',lemon='F3DB78',gray='577471',white='FFFFFF';
   let page;
   const rect=(x,y,w,h,c)=>page.drawRectangle({x,y,width:w,height:h,color:color(c)});
   const path=(v,c,width=1)=>{for(let i=1;i<v.length;i++)page.drawLine({start:{x:v[i-1][0],y:v[i-1][1]},end:{x:v[i][0],y:v[i][1]},thickness:width,color:color(c)});};
   const line=(x,y,u,v,c,width=1)=>path([[x,y],[u,v]],c,width);
   const text=(s,x,y,size,k=0,c=ink)=>page.drawText(s,{x,y,size,font:fonts[k],color:color(c)});
   const wave=(x,y,w,h,c,seed=0)=>{
     const rows=Array.from({length:81},(_,i)=>[x+w*i/80,y+h*(.6+.25*Math.sin(i*.125+seed)+.1*Math.sin(i*.315-.4*seed))]);
     page.drawSvgPath('M '+x+' 0 '+rows.map(([x1,y1])=>'L '+x1+' '+(y-y1)).join(' ')+' L '+(x+w)+' 0 Z',{x:0,y,color:color(c)});
   };
   const grid=(x,y,w,h,color)=>{
     for(let i=1;i<10;i++)line(x+w*i/10,y,x+w*i/10,y+h,color,.7);
     for(let i=1;i<7;i++)line(x,y+h*i/7,x+w,y+h*i/7,color,.7);
   };
   function map(x,y,w,h){
     rect(x,y,w,h,'D6E5CC');grid(x,y,w,h,'B7D0B6');
     const cx=x+w*.49,cy=y+h*.55;
     for(let n=0;n<7;n++){
       const f=1-n*.126;
       const points=Array.from({length:85},(_,i)=>{
         const a=i*Math.PI/42,k=f*(1+.105*Math.sin(3*a)+.042*Math.cos(5*a));
         return [cx+w*(.416*k*Math.cos(a)-.03*f),cy+h*(.418*k*Math.sin(a)+.053*Math.cos(a)*k)];
       });
       if(n%2===0)page.drawSvgPath('M '+points.map(([a,b])=>a+' '+(-b)).join(' L ')+' Z',{x:0,y:0,color:color(['B4D2A1','92BF92','72A682','4D8A71'][n/2])});
       path(points,green,1.5);
     }
     line(x+11,cy,x+w-11,cy,white,4);
     for(let i=14;i<w-15;i+=9)line(x+i,cy,x+i+5,cy,orange,2.4);
     for(const [dx,t] of [[13,'A'],[w-13,'B']]){
       page.drawCircle({x:x+dx,y:cy,size:5,color:color(orange)});
       text(t,x+dx-4,cy+12,13,1);
     }
     text('N',x+w-25,y+h-24,13,1);
     line(x+w-20,y+h-47,x+w-20,y+h-29,ink,1.7);
     path([[x+w-25,y+h-35],[x+w-20,y+h-29],[x+w-15,y+h-35]],ink,1.7);
   }
   const values=[5,12,26,49,59,72,62,54,34,20,9];
   function profile(x,y,w,h){
     rect(x,y,w,h,'E0EEE9');
     grid(x,y,w,h,'C1DAD4');
     const pts=values.map((v,i)=>[x+18+(w-36)*i/10,y+25+(h-47)*v/80]);
     page.drawSvgPath('M '+(x+18)+' 0 L '+pts.map(([a,b])=>a+' '+(y+20-b)).join(' L ')+' L '+(x+w-18)+' 0 Z',
       {x:0,y:y+20,color:color('A2CDA9')});
     line(x+18,y+20,x+w-18,y+20,green,1.3);
     path(pts,green,3);
     pts.forEach(([u,v],i)=>{
       page.drawCircle({x:u,y:v,size:3.7,color:color(i===5?orange:ink)});
       if(i===0||i===10||i===5)text(['A','72 m','B'][i/5],u-(i===5?16:5),v+13,14,1,i===5?orange:ink);
     });
   }
   function title(x,w,n,title,series){
     text('FIELD NOTES   /   '+series,x,576,13,1,green);
     line(x,562,x+w,562,'A9B9A7',1.2);
     text(title,x,505,42,2);
     line(x,64,x+w,64,'A9B9A7');
     text('MAP STUDIES',x,39,12,1,gray);text(n,x+w-22,38,15,1);
   }
   page=doc.addPage([460,640]);rect(0,0,460,640,ink);
   text('FIELD STUDIES     /     01',42,574,15,1,lemon);
   text('Mapping',40,465,70,2,light);text('a hill',40,397,70,2,light);
   wave(0,55,460,327,'2B7466',.55);wave(0,45,460,244,'66AD85',2.2);
   wave(0,37,460,140,'AECC8D',4);rect(0,0,460,49,'AECC8D');
   text('CAMPUSKIT   /   SAMPLE',40,33,13,1);
   page=doc.addPage([960,640]);rect(0,0,960,640,light);
   const gutter=507;
   for(let n=34;n>=1;n--){
     const v=249-Math.round(61*((35-n)/34)**3);
     page.drawRectangle({x:gutter-n,y:0,width:2*n,height:640,color:rgb(v/255,(v-5)/255,(v-17)/255)});
   }
   rect(gutter-3,0,6,640,'887253');
   title(46,408,'12','Contour lines','TERRAIN');
   title(550,368,'13','A trail profile','SECTION');
   map(46,225,408,242);
   profile(550,225,368,242);
   text('01    Follow the dashed line',46,180,19,1);
   text('02    Find the summit',550,180,19,1);
   text('Walk from A to B. Mark the crossings',46,142,18);
   text('between the path and each contour.',46,115,18);
   text('Which points lie above 50 metres?',550,142,18);
   text('Use the next sheet to check.',550,115,18);
   page=doc.addPage([960,640]);rect(0,0,960,640,white);
   for(let side=0;side<2;side++){
     const x=side*480+42;
     title(x,396,side?'15':'14',side?'Field sketch':'Observations',side?'DRAWING':'MEASURES');
     if(!side){
       rect(x,434,396,34,ink);
       text('POINT',x+16,446,14,1,white);text('HEIGHT / m',x+219,446,14,1,white);
       values.forEach((v,i)=>{
         const y=409-i*30;if(i%2===0)rect(x,y-7,396,29,'F2F6F0');
         text(i===0?'A':i===10?'B':String(i),x+16,y,16,3);
         text(String(v),x+220,y,16,1,v>50?orange:green);
       });
     }else{
       text('Sketch the hill from the side.',x,445,18);
       rect(x,190,396,223,'F1F5EC');grid(x,190,396,223,'CBD8CD');
       text('A',x,165,16,1);text('B',x+383,165,16,1);
       text('Give your sketch a vertical scale.',x,122,17);
     }
   }
   page=doc.addPage([960,480]);rect(0,0,960,480,ink);
   wave(0,55,960,299,'21635A',.35);wave(0,46,960,237,green,1.75);
   wave(0,37,960,174,'91BE89',3.1);rect(0,0,960,46,'91BE89');
   text('THE LONG VIEW',51,410,16,1,lemon);
   text('A single panoramic drawing',48,342,48,2,white);
   text('FIELD NOTES   /   CAMPUSKIT',47,42,14,1);
   return new File([await doc.save()],'Field-notes.pdf',{type:'application/pdf'});
 }
 return {create};
})();
