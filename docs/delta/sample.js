'use strict';
// Original demonstration material, generated on the device. Both decks
// deliberately include the same section card twice.
const DeltaSample=(()=>{
 const library=typeof module!=='undefined'?require('../handout/vendor/pdf-lib.js'):PDFLib;
 const rows={
   start:['Reading signals','Meet a signal before we digitize it','Time is horizontal. Amplitude is vertical.'],
   sample:['Sampling rate','Samples per second','A sample is a value measured at one instant.'],
   change:['Sample spacing','8 samples per second','Distance between samples   =   1 / 8 s'],
   update:['Sample spacing','12 samples per second','Distance between samples   =   1 / 12 s'],
   old:['Lab room','Room E-401, Wednesday','Bring a ruled notebook for the practical.'],
   new:['Lab checklist','USB cable + laptop','Open the data file and check the time column.'],
   quiet:['Pause','Discuss with a partner',''],
   noise:['Noise floor','Compare a quiet and a noisy signal','Noise adds variation to the measured amplitude.'],
   smooth:['Averaging','Three-point moving average','Use equal weights for neighboring measurements.'],
   quiz:['A short exercise','When can two signals look alike?','Mark the sample times and compare the values.']
 };
 const old=['start','sample','change','quiet','noise','old','smooth','quiet'];
 const next=['start','new','sample','update','quiet','smooth','noise','quiz','quiet'];
 const colors=code=>{
   const n=parseInt(code,16);
   return library.rgb((n>>16)/255,((n>>8)&255)/255,(n&255)/255);
 };
 function paint(p,key,font,bold){
   const [title,note,foot]=rows[key];
   const ink='102f38',brand='136651',orange='d27b35',white='ffffff';
   const ocean='247f91';
   const rect=(x,y,w,h,color)=>p.drawRectangle({x,y,width:w,height:h,color:colors(color)});
   // Quantize computed coordinates so small engine-specific differences
   // in trigonometric functions cannot change the sample PDF bytes.
   const coord=v=>Math.round(v*1000)/1000;
   const line=(x1,y1,x2,y2,color,thickness=1)=>p.drawLine({start:{x:coord(x1),y:coord(y1)},end:{x:coord(x2),y:coord(y2)},color:colors(color),thickness});
   const text=(s,x,y,size=19,c=ink,heavy=false)=>p.drawText(s,{x,y,size,font:heavy?bold:font,color:colors(c)});
   const dot=(x,y,s,c)=>p.drawCircle({x:coord(x),y:coord(y),size:s,color:colors(c)});
   rect(0,0,800,480,'fdfcf7');rect(0,463,800,17,brand);
   text('SIGNALS     /     LAB 01',45,415,14,brand,true);
   rect(700,414,51,15,'ddf193');rect(710,414,3,15,brand);
   if(key==='quiet'){
     rect(0,0,800,480,ink);text('SIGNALS     /     LAB 01',45,415,14,'ddf193',true);
     text(title,44,230,72,white,true);text(note,47,172,24,'ddf193');
     for(let i=0;i<4;i++)rect(525+i*45,115+i*22,21,190-i*28,i%2?white:'ddf193');
     return;
   }
   text(title,43,343,44,ink,true);text(note,46,300,23,brand,true);
   line(45,83,755,83,'d9dfd8');text(foot,46,43,18);
   if(['new','old'].includes(key)){
     for(let i=0;i<3;i++){
       rect(46+i*235,120,208,132,i===1?'e2ebfb':'e3f2e9');
       if(key==='new'){
         const x=105+i*235;
         line(x,186,x+27,158,brand,6);line(x+27,158,x+80,213,brand,6);
       }else text(['E','4','01'][i],115+235*i,165,50,ink,true);
     }
     return;
   }
   const f=x=>185+53*Math.sin(x*Math.PI*4);
   for(let i=0;i<=4;i++)line(50,115+i*35,748,115+i*35,'dce5e3');
   for(let k=0;k<=8;k++)line(50+k*87,112,50+k*87,258,'e3e6de');
   line(48,185,752,185,'94aaa6',1.6);
   const curve=value=>{
     const v=f(value);
     if(key==='noise')return v+11*Math.sin(101*value)+10*Math.sin(229*value);
     if(key==='smooth')return 185+.78*(v-185);
     if(key==='start')return 185+59*Math.cos(19*value);
     if(key==='quiz')return 183+40*Math.cos(31*value);
     return v;
   };
   for(let k=0;k<176;k++)line(50+696*k/176,curve(k/176),50+696*(k+1)/176,curve((k+1)/176),ocean,3.4);
   const n=key==='change'?8:key==='update'?12:key==='sample'?16:0;
   if(n)for(let k=0;k<n;k++){
     const x=50+696*k/n,y=f(k/n);
     line(x,114,x,y,orange,1.5);dot(x,y,6.6,white);dot(x,y,5.3,orange);
   }
 }
 async function bytes(keys){
   const pdf=await library.PDFDocument.create({updateMetadata:false});
   const font=await pdf.embedFont(library.StandardFonts.Helvetica);
   const bold=await pdf.embedFont(library.StandardFonts.HelveticaBold);
   keys.forEach(key=>paint(pdf.addPage([800,480]),key,font,bold));
   return pdf.save({useObjectStreams:true});
 }
 async function pair(){
   const files=[];
   for(const [i,keys] of [old,next].entries()){
     files.push(new File([await bytes(keys)],i?'Signals-B.pdf':'Signals-A.pdf',{type:'application/pdf'}));
   }
   return files;
 }
 return {pair,bytes,old,next};
})();
if(typeof module!=='undefined')module.exports=DeltaSample;
