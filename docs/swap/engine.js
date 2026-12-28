'use strict';
// This build of Emscripten reads instantiateWasm but ignores wasmBinary.
// Compile bytes locally without fetching any files, even on file://.
async function openSwapEngine(encoded,factory){
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 const bin=await WebAssembly.compile(bytes);
 return factory()({instantiateWasm:(imports,done)=>done(new WebAssembly.Instance(bin,imports))});
}
function startSwapWorker(){
 let waiting;
 self.onmessage=async event=>{
   try{
     if(event.data.begin){
       const {people,config,seconds}=event.data;
       const seed=core.solve(people,config);
       if(seed.exact){
         self.postMessage({answer:seed});return;
       }
       waiting={people,config,seed,seconds};
       self.postMessage({seed});return;
     }
     const {people,config,seed,seconds}=waiting;
     const highs=await openSwapEngine(event.data.encoded,localHighsFactory);
     const answer=createSwapMIP(core).result(highs,people,config,seed,seconds);
     self.postMessage({answer});
   }catch{
     self.postMessage({failed:true});
   }
 };
}
function runSwap(people,config,{seconds=6,progress=()=>{},signal}={}){
 return new Promise((resolve,reject)=>{
   const source=[createSwapSolver.toString(),createSwapMIP.toString(),
     typeof localHighsFactory==='function'?localHighsFactory.toString():'',
     openSwapEngine.toString(),'const core=createSwapSolver('+DeltaMatch.assign.toString()+');',
     '('+startSwapWorker.toString()+')();'].join('\n');
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
   let worker,timer,seed,closed=false;
   function complete(value,code){
     if(closed)return;
     closed=true;
     signal?.removeEventListener('abort',cancel);
     clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url);
     if(code)reject(Error(code));
     else resolve(value);
   }
   function cancel(){complete(null,'cancel');}
   function fallback(){
     if(seed)complete({...seed,fallback:true});
     else complete(null,'worker');
   }
   if(signal?.aborted){cancel();return;}
   signal?.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(fallback,(seconds+12)*1000);
   try{
     worker=new Worker(url);
     worker.onerror=e=>{e.preventDefault();fallback();};
     worker.onmessageerror=fallback;
     worker.onmessage=({data})=>{
       if(data.seed){
         seed=data.seed;
         if(typeof SwapWasm!=='string'){fallback();return;}
         progress(seed.moves);
         if(!closed)worker.postMessage({encoded:SwapWasm});
       }else if(data.answer)complete(data.answer);
       else fallback();
     };
     worker.postMessage({begin:true,people,config:{limit:400,...config},seconds});
   }catch{fallback();}
 });
}
if(typeof module!=='undefined')module.exports=openSwapEngine;
