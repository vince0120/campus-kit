'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const G=require('../docs/gap/plan.js'),W=require('../docs/gap/wave.js');
(async()=>{
 const dir=process.argv[2],pcm=fs.readFileSync(path.join(dir,'lecture.pcm'));
 const meta=JSON.parse(fs.readFileSync(path.join(dir,'info.json'),'utf8'));
 const src=await W.inspect(W.int16(new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2)));
 assert.equal(src.duration,meta.ms);
 const doc={cues:meta.cues.map(([a,b])=>({a,b}))};
 const notes=meta.markers.map(ms=>({ms}));
 const all={};
 for(const kind of ['fixed','auto','subtitles']){
   const protect=kind==='subtitles'?G.locks(src.duration,doc,notes):[];
   const result=G.pauses(src.env,src.duration,src.rate,kind==='fixed'?{threshold:-35,keep:600}:{},protect,src.stats);
   const flags={};
   if(kind==='fixed')for(const item of result.items)flags[item.key]=true;
   const {map}=G.select(src.duration,result.items,flags);
   const record=all[kind]={edits:map.cuts.map(({a,b})=>[a,b]),review:map.length};
   if(kind!=='fixed')record.risk=result.items.filter(c=>c.risk).length;
   if(kind==='subtitles'){
     record.labels=doc.cues.map(c=>c.a).concat(meta.markers).map(t=>{
       const q=map.forward(t);
       assert.equal(q.cut,null);
       return [t,q.ms,map.back(q.ms).ms];
     });
   }
 }
 process.stdout.write(JSON.stringify(all));
})().catch(e=>{console.error(e);process.exitCode=1;});
