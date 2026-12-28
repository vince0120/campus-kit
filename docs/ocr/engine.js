'use strict';
// The code and language data are fixed inputs to the offline build. A PDF,
// an image or text from a file is never passed to a script or used as a URL.
const ScanEngine=(()=>{
 const check=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
 async function inflate(b64){
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
   return new Uint8Array(await new Response(stream).arrayBuffer());
 }
 // Runs in a disposable dedicated worker. Only PNGs re-encoded by our
 // canvas are sent to the native image decoder, never an input file.
 function recognize(){
   let T,api;
   self.onmessage=async({data})=>{
     try{
       if(data.wasm){
         T=await TesseractCore({wasmBinary:data.wasm,print:()=>{},printErr:()=>{}});
         for(const [k,bytes] of Object.entries(data.models))T.FS.writeFile('/'+k+'.traineddata',bytes);
         T.FS.writeFile('/params','user_defined_dpi 250\n');
         api=new T.TessBaseAPI();
         if(api.Init(null,data.lang,1,'/params')!==0)throw Error();
         self.postMessage({ok:true});return;
       }
       T.FS.writeFile('/input',data.png);
       api.SetVariable('tessedit_pageseg_mode',String(data.psm));
       if(api.SetImageFile(1,0)!==0||api.Recognize(null)!==0)throw Error();
       const tsv=api.GetTSVText();
       api.Clear();T.FS.unlink('/input');
       if(typeof tsv!=='string'||tsv.length>3200000)throw Error();
       self.postMessage({ok:true,tsv});
     }catch{self.postMessage({ok:false});}
   };
 }
 function start(){
   let pending=null,worker=null,language='',stopped=false;
   function close(){
     stopped=true;
     if(worker)worker.terminate();
     worker=null;pending?.(false,'cancel');
   }
   function call(data,transfer){
     check(!stopped,'cancel');check(worker&&!pending,'engine');
     return new Promise((resolve,reject)=>{
       const timer=setTimeout(()=>pending?.(false,'timeout'),90000);
       const finish=pending=(ok,value)=>{
         pending=null;clearTimeout(timer);
         if(ok)resolve(value);else reject(Object.assign(Error(value),{code:value}));
       };
       worker.onerror=e=>{e.preventDefault();finish(false,'engine');};
       worker.onmessageerror=()=>finish(false,'engine');
       worker.onmessage=e=>finish(e.data.ok,e.data.ok?e.data.tsv:'engine');
       try{worker.postMessage(data,transfer);}catch{finish(false,'engine');}
     });
   }
   async function boot(lang='chi_sim+eng'){
     check(!stopped,'cancel');
     check(['chi_sim+eng','eng','chi_sim'].includes(lang),'language');
     if(worker&&language===lang)return;
     if(worker)worker.terminate();worker=null;language='';
     check(typeof WebAssembly!=='undefined'&&typeof DecompressionStream!=='undefined'&&typeof Worker!=='undefined','compat');
     const parts=lang.split('+');
     try{
       const [code,wasm,...files]=await Promise.all([ScanPack.js,ScanPack.wasm,...parts.map(k=>ScanPack[k])].map(inflate));
       check(!stopped,'cancel');
       const url=URL.createObjectURL(new Blob([code,'\n;(',recognize.toString(),')();'],{type:'text/javascript'}));
       try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
       const models=Object.fromEntries(parts.map((k,i)=>[k,files[i]]));
       await call({wasm,models,lang},[wasm.buffer,...files.map(v=>v.buffer)]);
       language=lang;
     }catch(e){if(stopped)throw {code:'cancel'};throw e?.code?e:{code:'engine'};}
   }
   async function read(c,psm){
     check([3,6,7,11].includes(psm),'layout');check(!stopped,'cancel');
     const blob=await new Promise(res=>c.toBlob(res,'image/png'));
     check(blob&&blob.type==='image/png','image');
     const png=new Uint8Array(await blob.arrayBuffer());
     return call({png,psm},[png.buffer]);
   }
   return {boot,read,close};
 }
 return {start};
})();
