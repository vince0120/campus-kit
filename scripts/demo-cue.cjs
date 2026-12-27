'use strict';
// Make an original five-page vector PDF and a silent 36-second recording.
// Requires Playwright and Chromium with VP8 VideoEncoder. No remote requests.
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path');
const {PDFDocument,StandardFonts,rgb}=require(path.resolve('docs/handout/vendor/pdf-lib.js'));
const toRgb=h=>rgb(...h.match(/../g).map(n=>parseInt(n,16)/255));
const w=960,h=540,duration=36000;
const scenes=[[0,1],[5000,2],[11500,3],[18000,0],[24000,2],[30000,4]];
async function deck(){
 const d=await PDFDocument.create();
 const fixed=new Date('2026-01-01T00:00:00Z');
 d.setCreationDate(fixed);d.setModificationDate(fixed);
 d.setProducer('CampusKit');d.setCreator('CampusKit');d.setTitle('Signals 01 - Reading samples');
 const heading=await d.embedFont(StandardFonts.HelveticaBold);
 const body=await d.embedFont(StandardFonts.Helvetica);
 const mono=await d.embedFont(StandardFonts.CourierBold);
 const C={ink:'152f31',gray:'4f706e',dim:'c7e4d9',lime:'d8f88a',green:'13745c',warm:'e87843',sand:'fbf3e5',pale:'e3f4ed',paper:'fcfdf8'};
 for(let n=1;n<=5;n++){
   const p=d.addPage([w,h]);
   const text=(s,x,y,size,c=C.ink,font=body)=>p.drawText(s,{x,y:h-y,size,color:toRgb(c),font});
   const line=(x,y,a,b,c,size=2)=>p.drawLine({start:{x,y:h-y},end:{x:a,y:h-b},thickness:size,color:toRgb(c)});
   const rect=(x,y,a,b,c)=>p.drawRectangle({x,y:h-y-b,width:a,height:b,color:toRgb(c)});
   const dot=(x,y,r,c)=>p.drawCircle({x,y:h-y,size:r,color:toRgb(c)});
   const graph=(x,y,width,amp,rate,ink,alias=false)=>{
     const point=(t,f=3)=>[x+t*width,y-amp*Math.cos(t*2*Math.PI*f)];
     for(let k=0;k<=12;k++){
       const a=x+width*k/12;
       line(a,y-amp-14,a,y+amp+14,ink===C.lime?'355052':'cadfd7',1.25);
     }
     line(x,y,x+width,y,ink===C.lime?'94b6ac':'9eb9b0',1.5);
     const curve=(f,c,t)=>{
       for(let i=1;i<=216;i++)line(...point((i-1)/216,f),...point(i/216,f),c,t);
     };
     curve(3,ink,4);
     if(alias)curve(1,C.warm,5);
     if(rate)for(let k=0;k<=rate;k++){
       const [a,b]=point(k/rate);
       line(a,y,a,b,C.ink,1.5);dot(a,b,8,C.paper);dot(a,b,6.5,C.ink);
     }
   };
   const dark=n===1||n===4;
   rect(0,0,w,h,dark?C.ink:C.paper);
   text('SIGNALS    /    01',52,53,20,dark?C.lime:C.green,mono);
   text('0'+n+'   /   05',790,53,20,dark?C.dim:C.gray,mono);
   if(n===1){
     text('Reading samples',49,155,70,C.paper,heading);
     text('A cosine wave at 3 Hz',53,210,32,C.dim);
     graph(58,357,844,85,0,C.lime);
     text('0 s',52,495,20,C.dim,mono);text('1 s',874,495,20,C.dim,mono);
   }else if(n===2){
     text('12 samples per second',49,132,53,C.ink,heading);
     text('Every fourth measurement returns to a peak.',52,180,26,C.gray);
     rect(52,218,854,221,C.pale);
     graph(91,328,775,75,12,C.green);
     text('0 s',74,472,18,C.gray,mono);text('1 s',852,472,18,C.gray,mono);
     text('3 Hz   /   4 samples per cycle',286,493,22,C.green,mono);
   }else if(n===3){
     text('One set of points. Two waves.',49,132,51,C.ink,heading);
     rect(52,165,856,238,C.sand);
     graph(91,284,775,77,4,'77a89e',true);
     line(56,458,92,458,'77a89e',6);text('3 Hz original',106,465,23,C.ink,heading);
     line(312,458,348,458,C.warm,6);text('1 Hz alias',362,465,23,C.ink,heading);
     dot(609,458,7,C.ink);text('4 samples per second',632,465,23,C.ink,heading);
   }else if(n===4){
     text('Avoiding aliasing',49,145,62,C.paper,heading);
     text('Start with a band-limited signal.',52,203,30,C.dim);
     rect(52,259,855,135,C.lime);
     text('Sampling rate > 2 x highest frequency',92,338,39,C.ink,heading);
     text('For a 3 Hz cosine, choose a rate above 6 Hz.',52,469,27,C.paper);
   }else{
     text('Try it yourself',49,150,58,C.ink,heading);
     rect(52,224,355,238,C.sand);
     text('5 Hz',90,327,71,C.ink,heading);text('Source',94,385,26,C.gray);
     text('Sample at 8 Hz.',470,292,35,C.green,heading);
     text('Which slower wave fits',470,361,31);
     text('the same points?',470,405,31);
   }
 }
 return Buffer.from(await d.save({useObjectStreams:false}));
}

// Minimal, seekable WebM mux for a single constant-rate VP8 video stream.
function mux(frames,w,h,duration,period){
 const cat=Buffer.concat;
 function size(n){
   for(let i=1;i<=4;i++){
     const start=2**(7*i);
     if(n<start-1){const buf=Buffer.alloc(i);buf.writeUIntBE(start+n,0,i);return buf;}
   }
   throw Error('size');
 }
 function element(hex,data){
   const b=Array.isArray(data)?cat(data):data;
   return cat([Buffer.from(hex,'hex'),size(b.length),b]);
 }
 function number(hex,n,bytes=1){
   const buf=Buffer.alloc(bytes);buf.writeUIntBE(n,0,bytes);
   return element(hex,buf);
 }
 const string=(hex,s)=>element(hex,Buffer.from(s,'utf8'));
 const header=element('1a45dfa3',[number('4286',1),number('42f7',1),number('42f2',4),number('42f3',8),string('4282','webm'),number('4287',2),number('4285',2)]);
 const len=Buffer.alloc(8);len.writeDoubleBE(duration);
 const info=element('1549a966',[number('2ad7b1',1000000,3),element('4489',len),string('4d80','CampusKit'),string('5741','CampusKit')]);
 const tracks=element('1654ae6b',[element('ae',[
   number('d7',1),number('73c5',1),number('83',1),number('9c',0),string('86','V_VP8'),
   number('23e383',period*1000000,4),element('e0',[number('b0',w,2),number('ba',h,2)])
 ])]);
 const clusters=[];
 for(const f of frames){
   if(f.key)clusters.push({t:f.time,blocks:[number('e7',f.time,4)]});
   const cluster=clusters.at(-1),head=Buffer.from([129,0,0,f.key?128:0]);
   head.writeInt16BE(f.time-cluster.t,1);
   cluster.blocks.push(element('a3',[head,Buffer.from(f.data,'base64')]));
 }
 const data=clusters.map(g=>element('1f43b675',g.blocks));
 function cues(offset){
   return element('1c53bb6b',clusters.map(({t},i)=>{
     const entry=element('bb',[number('b3',t,4),element('b7',[number('f7',1),number('f1',offset,4)])]);
     offset+=data[i].length;return entry;
   }));
 }
 const index=cues(info.length+tracks.length+cues(0).length);
 return cat([header,element('18538067',[info,tracks,index,...data])]);
}
async function capture(page,pdf){
 return page.evaluate(async({pdf,w,h,duration,scenes})=>{
   const file=new Blob([Uint8Array.from(atob(pdf),c=>c.charCodeAt(0))],{type:'application/pdf'});
   const source=await Reader.open(file);
   const slides=[];
   for(let i=1;i<=source.numPages;i++){
     const page=await source.getPage(i),canvas=document.createElement('canvas');
     canvas.width=w;canvas.height=h;
     await page.render({canvasContext:canvas.getContext('2d'),viewport:page.getViewport({scale:1})}).promise;
     slides.push(canvas);page.cleanup();
   }
   await Reader.close(source);
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const ctx=c.getContext('2d'),frames=[];
   let error;
   const encoder=new VideoEncoder({
     output(chunk){
       const b=new Uint8Array(chunk.byteLength);chunk.copyTo(b);
       const data=btoa(Array.from(b,k=>String.fromCharCode(k)).join(''));
       frames.push({time:Math.round(chunk.timestamp/1000),key:chunk.type==='key',data});
     },
     error(e){error=e;}
   });
   encoder.configure({codec:'vp8',width:w,height:h,framerate:8,bitrate:280000,hardwareAcceleration:'prefer-software'});
   for(let t=0;t<duration;t+=125){
     const [start,n]=scenes.findLast(row=>row[0]<=t);
     if(n){
       ctx.drawImage(slides[n-1],0,0);
       const phase=(t-start)/1000;
       const x=110+Math.min(750,phase*130);
       const y=n===2||n===3?(n===2?328:284)-75*Math.cos((x-91)*6*Math.PI/775):236+18*Math.sin(phase);
       ctx.fillStyle='#fb8c49';ctx.strokeStyle='#fff9';ctx.lineWidth=3;
       ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();ctx.stroke();
       if(start===24000){
         ctx.strokeStyle='#e26337';ctx.lineWidth=5;
         ctx.beginPath();ctx.ellipse(349,258,42,34,0,0,Math.min(Math.PI*2,.3+phase*3.8));ctx.stroke();
       }
     }else{
       ctx.fillStyle='#213540';ctx.fillRect(0,0,w,h);
       ctx.fillStyle='#b9dec9';ctx.font='bold 27px monospace';ctx.fillText('BOARD    /    04',70,75);
       ctx.font='italic 62px Georgia,serif';ctx.fillStyle='#f7f5df';
       ctx.fillText('4 Hz  −  3 Hz  =  1 Hz',115,240);
       ctx.strokeStyle='#ffd793';ctx.lineWidth=5;
       ctx.beginPath();ctx.moveTo(565,265);ctx.lineTo(565+Math.min(185,(t-start)/12),270);ctx.stroke();
       if(t>=start+2500){
         ctx.font='italic 43px Georgia,serif';ctx.fillText('cos(3πn / 2)  =  cos(πn / 2)',115,386);
       }
     }
     const f=new VideoFrame(c,{timestamp:t*1000,duration:125000});
     encoder.encode(f,{keyFrame:t%4000===0||start===t});f.close();
     if(error)throw error;
     while(encoder.encodeQueueSize>7)await new Promise(resolve=>setTimeout(resolve,5));
   }
   await encoder.flush();encoder.close();
   return frames;
 },{pdf,w,h,duration,scenes});
}
async function build(target='docs/cue/sample.js'){
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();
   await p.route('http://127.0.0.1/cue-demo',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
   await p.goto('http://127.0.0.1/cue-demo');
   for(const path of ['docs/folio/vendor/pdfjs.js','docs/folio/reader.js'])await p.addScriptTag({path});
   const pdf=(await deck()).toString('base64');
   const frames=await capture(p,pdf);
   if(frames.length!==duration/125)throw Error('Missing demo frames');
   const video=mux(frames,w,h,duration,125).toString('base64');
   const source="// Original silent demo. Regenerate with node scripts/demo-cue.cjs\nconst CueSample="+JSON.stringify({pdf,video})+";\n";
   await fs.writeFile(target,source);
   console.log('Synthetic PDF and VP8 frames',frames.length,source.length,'bytes');
 }finally{await b.close();}
}
if(require.main===module)build(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={deck,mux,scenes,duration,build};
