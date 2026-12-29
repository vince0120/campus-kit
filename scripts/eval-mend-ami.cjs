'use strict';
// Read only the first 190 s of each aligned AMI speech pair. No audio exports.
const fs=require('node:fs'),path=require('node:path');
const W=require('../docs/gap/wave'),L=require('../docs/mend/align');
function read(id,track,from,to,holes=false){
 const name=path.join(process.argv[2],id+'.'+track+'.wav');
 const fd=fs.openSync(name,'r');
 const data=Buffer.alloc(44+190*32000);
 try{if(fs.readSync(fd,data)!==data.length)throw Error('need 190 seconds');}
 finally{fs.closeSync(fd);}
 if(data.toString('ascii',0,4)!=='RIFF'||data.readUInt16LE(20)!==1||
   data.readUInt16LE(22)!==1||data.readUInt32LE(24)!==16000||
   data.readUInt16LE(34)!==16||data.toString('ascii',36,40)!=='data')throw Error('format');
 const samples=new Int16Array(data.buffer,data.byteOffset+44+32000*from,(to-from)*16000);
 if(holes)for(const t of [40,80,120])samples.fill(0,t*16000,(t+3)*16000);
 return W.inspect(W.int16(samples));
}
const P=require('../docs/gap/plan');
const standardOnly=process.argv.includes('--standard');
const compare=(a,b)=>L.fit(a,b,{standardOnly});
async function measure(id,track,holes){
 const other=track==='Mix-Headset'?'Array1-01':'Mix-Headset';
 const a=await read(id,track,10,190,holes);
 const b=await read(id,other,3,183);
 const {map,anchors,why,extended}=compare(a,b);
 const used=anchors.filter(p=>p.used).length;
 const details={id,track,holes,used,why,extended};
 if(process.env.DETAIL){
   console.log(a.stats,b.stats);
   console.log(anchors.map(p=>[p.a,p.b-p.a,+p.r.toFixed(2),+p.margin.toFixed(2)]));
 }
 if(!map){console.log(JSON.stringify(details));return;}
 const error=t=>L.toB(map,t)-t-7000;
 const patches=L.suggest(a,b,map);
 const inside=t=>patches.reduce((s,p)=>s+Math.max(0,Math.min(1000*t+3000,p.end)-Math.max(1000*t,p.start)),0);
 console.log(JSON.stringify({...details,drift:L.ppm(map),delta:[0,173000].map(t=>+error(t).toFixed(1)),
   candidates:patches.length,
   outside:patches.filter(p=>![40,80,120].some(t=>p.start<t*1000+3000&&p.end>t*1000)).length,
   selected:[40,80,120].map(inside)}));
}
async function control(id,track,wrong){
 const other=track==='Mix-Headset'?'Array1-01':'Mix-Headset';
 const a=await read(id,track,10,190,true);
 const b=await read(id,other,3,185);
 const c=await read(wrong,other,3,183);
 const env=new Float32Array(18000);
 env.set(b.env.subarray(0,9000));
 env.set(b.env.subarray(9200),9000);
 const mixed={env,duration:180000,stats:P.levels(env)};
 const out={id,track};
 for(const [key,target] of [['jump',mixed],['wrong',c]]){
   const r=compare(a,target);
   out[key]=r.map?(r.extended?'extended':'standard'):r.why;
 }
 console.log(JSON.stringify(out));
}
(async()=>{
 const ids=process.argv.slice(3).filter(s=>s!=='--standard');
 for(const id of ids){
   if(!/^[A-Z]{2}[0-9]{4}[a-d]$/.test(id))throw Error('id');
   for(const track of ['Mix-Headset','Array1-01']){
     for(const holes of [false,true])await measure(id,track,holes);
     if(ids.length>1)await control(id,track,ids[(ids.indexOf(id)+1)%ids.length]);
   }
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
