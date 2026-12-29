'use strict';
// Schedule short chunks of the same virtual audio that is written to WAV.
// Once queued, each starts exactly where the preceding buffer ends.
const GapPlayer=(()=>{
 function create(tick,ended,error){
   let ac=null,active=null,raf=0;
   const playing=()=>!!active;
   function position(run){
     const elapsed=Math.max(0,ac.currentTime-run.start);
     return Math.min(run.endMs,run.origin+Math.round(elapsed*1000));
   }
   function halt(){
     const run=active;
     if(!run)return;
     active=null;
     run.cancel.abort();
     cancelAnimationFrame(raf);clearTimeout(run.timer);
     for(const node of run.nodes){node.onended=null;try{node.stop();}catch{}node.disconnect();}
     if(ac?.state==='running')ac.suspend().catch(()=>{});
   }
   function pause(){
     if(active&&active.start!==null)tick(position(active));
     halt();
   }
   function failed(run,e){
     if(active!==run)return;
     halt();error(e);
   }
   function animate(run){
     if(active!==run)return;
     tick(position(run));
     raf=requestAnimationFrame(()=>animate(run));
   }
   async function queue(run){
     if(active!==run||run.busy||run.cursor>=run.last)return;
     run.busy=true;
     const {render,first,last,cursor}=run,rate=render.rate;
     const end=Math.min(cursor+rate*5,last);
     const samples=await render.block(cursor,end,run.cancel.signal);
     if(active!==run)return;
     const data=ac.createBuffer(render.channels,end-cursor,rate);
     for(let c=0;c<render.channels;c++)data.copyToChannel(samples[c],c);
     const node=ac.createBufferSource();
     node.buffer=data;node.connect(ac.destination);
     if(run.start===null)run.start=ac.currentTime+.027;
     let when=run.start+(cursor-first)/rate;
     if(when<ac.currentTime){
       // Background tabs and slow storage can delay scheduling.
       // Wait for the next block instead of losing speech.
       const delay=ac.currentTime+.025-when;
       run.start+=delay;when+=delay;
     }
     run.cursor=end;run.nodes.add(node);
     node.onended=()=>{
       node.disconnect();run.nodes.delete(node);
       if(active!==run)return;
       if(end>=last){
         const ms=run.endMs;halt();tick(ms);ended();
       }else if(!run.nodes.size)queue(run).catch(e=>failed(run,e));
     };
     node.start(when);
     run.busy=false;
     if(end<last){
       clearTimeout(run.timer);
       const wait=Math.max(0,1000*(when+(end-cursor)/rate-ac.currentTime-3));
       run.timer=setTimeout(()=>queue(run).catch(e=>failed(run,e)),wait);
     }
   }
   async function play(render,from,to){
     halt();
     const first=Math.round(from*render.rate/1000),last=Math.min(Math.round(to*render.rate/1000),render.frames);
     if(first>=last){tick(to);ended();return;}
     const run=active={render,first,last,cursor:first,endMs:to,origin:from,nodes:new Set(),
       busy:false,timer:0,start:null,cancel:new AbortController()};
     try{
       ac??=new AudioContext();
       await ac.resume();
       if(active!==run)return;
       await queue(run);
       if(active===run)animate(run);
     }catch(e){failed(run,e);}
   }
   return {play,pause,halt,playing};
 }
 return {create};
})();
