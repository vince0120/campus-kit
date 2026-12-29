'use strict';
// Local reference run on real 44.1 kHz stereo WAVs. Annotation content
// is never loaded here. A generated SRT carries sequence numbers only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const G=require('../docs/gap/plan.js'),W=require('../docs/gap/wave.js'),T=require('../docs/sync/timing.js');
(async()=>{
 const root=process.argv[2];
 const src=await W.inspect(await W.fromFile(await fs.openAsBlob(path.join(root,'input.wav'))));
 assert.equal(src.rate,44100);assert.equal(src.channels,2);
 const times=JSON.parse(fs.readFileSync(path.join(root,'times.json'),'utf8'));
 const doc=T.parse(times.map(([a,b],i)=>(i+1)+'\n'+T.clock(a,true,',')+' --> '+T.clock(b,true,',')+'\nLine '+(i+1)).join('\n\n'));
 const out={duration:src.duration,stats:src.stats,frames:src.frames};
 for(const mode of ['fixed','auto','protected']){
   const r=G.pauses(src.env,src.duration,src.rate,mode==='fixed'?{threshold:-35,keep:600}:{},
    mode==='protected'?G.locks(src.duration,doc,[]):[],src.stats);
   const choices=mode==='fixed'?Object.fromEntries(r.items.map(x=>[x.key,true])):{};
   const {map}=G.select(src.duration,r.items,choices);
   const report=out[mode]={cuts:map.cuts.map(({a,b})=>[a,b]),ms:map.saved,
     held:r.items.length-map.cuts.length,gate:r.gate,edges:r.keep};
   if(mode==='protected'){
     const cues=T.parse(G.captions(doc,map)).cues;
     report.shifted=cues.map(({a,b})=>[a,b]);
     assert.deepEqual(cues.map(({a,b})=>[map.back(a).ms,map.back(b).ms]),times);
   }
 }
 process.stdout.write(JSON.stringify(out));
})().catch(e=>{console.error(e);process.exitCode=1;});
