'use strict';
// Deterministic stress cases for the slide recognizer. No local course files.
// Run with Playwright from the repository root, optional numeric seed.
const {chromium}=require('playwright');
const {mux}=require('./demo-cue.cjs');
const assert=require('node:assert/strict');

async function pageForTest(b){
 const p=await b.newPage();
 await p.route('http://127.0.0.1/cue',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
 await p.goto('http://127.0.0.1/cue');
 for(const s of ['replay/transcript','folio/vendor/pdfjs','folio/reader','cue/match','cue/indexer','cue/input']){
   await p.addScriptTag({path:'docs/'+s+'.js'});
 }
 return p;
}

function prepare(seed){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const draw=CueInput.canvas;
 const w=960,h=540;
 function slide(id,variant=false){
   const c=draw(w,h),g=c.getContext('2d');
   const kind=id%6;
   const ink=kind===1?'#e6ede8':'#122b33',paper=kind===1?'#123442':'#fffffa';
   const colors=['#5e76a8','#a8c48a','#cb6940','#395980','#438d70','#6b6385'];
   const accent=colors[kind];
   const text=(s,x,y,fs=24,color=ink)=>{g.fillStyle=color;g.font=fs+'px Arial';g.fillText(s,x,y);};
   const rect=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(x,y,a,b);};
   const word=()=>['sample','discrete','lecture','plot','wave','energy','pulse','frequency','model','variable','interval','table','loss','voltage','step','method','variance','state','measurement','result'][Math.floor(random()*20)];
   const line=n=>Array.from({length:n},word).join(' ');
   rect(0,0,w,h,paper);
   if(kind!==2){
     rect(0,0,w,70,accent);text('Introduction to signals    /    Chapter '+(kind+1),30,46,28,'white');
   }
   const y=kind===2?52:126;
   text(line(2+Math.floor(3*random())),49,y,36);
   text(String(variant?id+1:id),880,513,14);
   if(kind<=1){
     for(let j=0;j<5;j++){
       text('•  '+line(2+Math.floor(random()*5)),68,191+j*55,19+Math.floor(random()*9));
     }
   }else if(kind===2){
     for(let j=0;j<14;j++)text(line(6+Math.floor(random()*4)),55,102+28*j,18);
   }else if(kind===3){
     const factor=Math.floor(3+random()*16),shift=random()*4;
     for(let k=0;k<5;k++)rect(70,192+63*k,815,1,'#9ca4aa');
     for(let k=0;k<810;k++)rect(70+k,316+Math.sin(k/130*factor+shift)*108,2.5,7,accent);
   }else if(kind===4){
     for(let k=0;k<9;k++){
       const bar=random()*230+45;
       rect(74+k*90,468-bar,58,bar,colors[Math.floor(random()*6)]);
       text(String(Math.floor(bar)),74+k*90,457-bar,17);
     }
   }else{
     for(let j=0;j<7;j++)for(let k=0;k<5;k++){
       if(j%2===0)rect(64+k*164,164+j*42,162,40,'#eae7f3');
       text(k?(Math.floor(random()*500)/10).toFixed(1):word(),74+k*164,191+j*42,19);
     }
   }
   if(variant)text('x = 42',812,128,19);
   return c;
 }
 const pages=Array.from({length:72},(_,i)=>slide(i));
 for(let i=0;i<6;i++)pages.push(pages[60+i]);
 for(let i=0;i<6;i++){
   const c=draw(w,h),g=c.getContext('2d');
   g.drawImage(pages[66+i],0,0);g.fillStyle='#e95429';g.font='22px Arial';g.fillText('42',823,127);
   pages.push(c);
 }
 const read=CueInput.sampler(),features=pages.map(c=>read(c,0,0,w,h));
 const rows=[],masked=CueInput.sampler('br'),hidden=pages.map(c=>masked(c,0,0,w,h));
 function run(name,raw,expected,choices=features){
   const guess=SlideMatch.match(raw,choices);
   rows.push({name,expected,page:guess.page,kind:guess.kind,top:guess.picks[0]?.page??0,score:guess.score,margin:guess.margin});
 }
 for(let i=0;i<60;i++){
   const orig=pages[i],c=draw(w,h),g=c.getContext('2d',{willReadFrequently:true});
   const probe=()=>read(c,0,0,w,h);
   g.drawImage(orig,0,0);run('clean',probe(),i+1);
   g.filter='blur(1.25px)';g.drawImage(orig,-2,1,w+4,h-2);g.filter='none';
   run('shifted',probe(),i+1);
   g.drawImage(orig,0,0);
   g.fillStyle='#d55d17';g.beginPath();g.arc(130+random()*560,170+random()*240,10,0,2*Math.PI);g.fill();
   g.strokeStyle='#c85130';g.lineWidth=4;g.beginPath();g.ellipse(160+random()*640,155+random()*210,86,30,.2,0,2*Math.PI);g.stroke();
   run('annotated',probe(),i+1);
   g.drawImage(orig,0,0);g.fillStyle='#345775';g.fillRect(749,370,211,170);
   run('cover7pct',probe(),i+1);
   run('ignoreCorner',masked(c,0,0,w,h),i+1,hidden);
   g.fillStyle='#0f0d14';g.fillRect(0,0,w,h);g.drawImage(orig,112,52,704,396);
   run('crop',read(c,112,52,704,396),i+1);
   g.fillStyle='#0f0d14';g.fillRect(0,0,w,h);
   const r=SlideMatch.area([0,0,1,1],w,h,4/3,true);
   g.drawImage(orig,...r);run('bars',read(c,...r),i+1);
   const other=slide(i+180,true);
   run('unrelated',read(other,0,0,w,h),0);
   g.fillStyle='#fff';g.fillRect(0,0,w,h);
   g.fillStyle='#bbddcb';g.fillRect(20+random()*860,430,8,12);
   run('blank',probe(),0);
 }
 for(let i=60;i<72;i++)run(i<66?'duplicate':'nearTwin',features[i],0);
 globalThis.lab={draw,pages,w,h,features,random};
 return rows;
}
function summarize(rows){
 const group={};
 for(const x of rows){
   const stat=group[x.name]??={correct:0,held:0,wrong:0};
   if(!x.page)stat.held++;
   else if(x.page===x.expected)stat.correct++;
   else stat.wrong++;
 }
 console.log(group);
 const wrong=rows.filter(x=>x.page&&x.page!==x.expected);
 if(wrong.length)console.log(wrong.length,'automatic mismatches',wrong.slice(0,3));
 return group;
}

async function main(){
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const page=await pageForTest(b);
   const rows=await page.evaluate(prepare,Number(process.argv[2]||38171));
   const summary=summarize(rows);
   assert.equal(summary.duplicate.held,6);
   assert.equal(summary.blank.held,60);
   await timing(page);
 }finally{await b.close();}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={prepare,pageForTest,summarize};


// One seekable VP8 recording. Timings are on a 100 ms video grid, with
// nonconsecutive revisits, a skip, outside-deck intervals and a blank.
async function timing(p){
 const script=await p.evaluate(async()=>{
   const {pages,w,h,draw,random}=lab;
   const order=[4,7,3,0,27,4,21,5,23,10,54,12,44,8,0,24,34,24,45,16,27,30,18,57,0,6,49,50,45,23,1,48,22,47,52,32];
   const encoded=[],truth=[];
   let failure,t=0;
   const out=new VideoEncoder({
     output(chunk){
       const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);
       const data=btoa(Array.from(bytes,k=>String.fromCharCode(k)).join(''));
       encoded.push({time:chunk.timestamp/1000,key:chunk.type==='key',data});
     },error(e){failure=e;}
   });
   out.configure({codec:'vp8',width:768,height:432,framerate:10,bitrate:240000,hardwareAcceleration:'prefer-software'});
   const c=draw(768,432),g=c.getContext('2d');
   for(const [i,n] of order.entries()){
     truth.push({at:t,n});
     const frames=23+Math.floor(random()*16);
     for(let k=0;k<frames;k++,t+=100){
       if(n){
         g.drawImage(pages[n-1],0,0,w,h,0,0,c.width,c.height);
         g.fillStyle='#d46b3f';g.beginPath();g.arc(115+8*k,60+i*8,6,0,2*Math.PI);g.fill();
       }else{
         g.fillStyle=i===14?'#fff':'#112e22';g.fillRect(0,0,c.width,c.height);
         if(i!==14){
           g.fillStyle='white';g.font='italic 46px Georgia';g.fillText('cos(t) + cos(3t)',60,199);
         }
       }
       const f=new VideoFrame(c,{timestamp:t*1000,duration:100000});
       out.encode(f,{keyFrame:k===0||k===11});f.close();
       while(out.encodeQueueSize>=10&&!failure)await new Promise(r=>setTimeout(r,5));
       if(failure)throw failure;
     }
   }
   await out.flush();out.close();
   return {encoded,truth,t};
 });
 const video=mux(script.encoded,768,432,script.t,100);
 const result=await p.evaluate(async({data,truth})=>{
   const f=new File([Uint8Array.from(atob(data),k=>k.charCodeAt(0))],'lecture.webm');
   const source=await CueInput.movie(f);
   const models={pages:lab.features.map(vector=>({vector})),aspect:16/9};
   const read=CueInput.reader(source,models,[0,0,1,1],true);
   const index=await CueIndex.scan(source.duration,2000,read);
   const rows=CueIndex.validate(index.rows,models.pages.length,source.duration);
   const errors=[],held=[];
   const total={correct:0,wrong:0,held:0,unmatched:0};
   for(let i=0;i<truth.length;i++){
     const item=truth[i],next=truth[i+1]?.at||source.duration;
     const row=rows[CueIndex.at(rows,Math.floor((item.at+next)/2))];
     if(!item.n&&!row.page)total.unmatched++;
     else if(!row.page){
       total.held++;
       const top=row.picks[0];
       held.push([item.n,top?.page,Number(row.score.toFixed(3)),Number((row.score-(row.picks[1]?.score||0)).toFixed(3)),top?.support,top?.coverage,top?.changed]);
     }
     else if(row.page===item.n)total.correct++;
     else total.wrong++;
     if(i)errors.push(Math.min(...rows.slice(1).map(r=>Math.abs(r.a-item.at))));
   }
   source.dispose();
   errors.sort((a,b)=>a-b);
   return {duration:source.duration,truth:truth.length,segments:rows.length,probes:index.samples+index.extra,total,held,
     boundaries:errors.length,medianMs:errors[Math.floor(errors.length/2)],maxMs:errors.at(-1)};
 },{data:video.toString('base64'),truth:script.truth});
 console.log('Independent timeline and browser seek test',result);
 assert.equal(result.total.wrong,0);assert.ok(result.total.correct>=25);assert.equal(result.total.unmatched,3);
}
