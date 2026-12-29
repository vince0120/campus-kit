'use strict';
const GapWave=(()=>{
 const Plan=typeof module==='undefined'?GapPlan:require('./plan.js');
 const fail=k=>{throw Error(k);};
 const check=(cond,k)=>{if(!cond)fail(k);};
 const sampleRates=[8000,11025,12000,16000,22050,24000,32000,44100,48000,88200,96000];
 const abort=signal=>{if(signal?.aborted)fail('cancel');};
 const slice=(src,ms)=>Math.min(src.frames,Math.round(ms*src.rate/1000));
 const duration=(n,rate)=>Math.ceil(1000*n/rate);
 const length=(src,map)=>src.frames-Math.round(map.saved*src.rate/1000);
 const headerSize=44;
 const bytes=(src,map)=>headerSize+2*src.channels*length(src,map);
 const limit=1536*1024*1024;
 const next=()=>new Promise(done=>setTimeout(done,0));
 function source(rate,channels,frames,read){
   check(sampleRates.includes(rate)&&[1,2].includes(channels),'pcm');
   check(Number.isSafeInteger(frames)&&frames>=rate*.1&&frames<=rate*10800,'length');
   return {rate,channels,frames,duration:duration(frames,rate),read};
 }
 function riff(head,size){
   const v=new DataView(head.buffer,head.byteOffset,head.byteLength);
   const name=(i,n=4)=>String.fromCharCode(...head.subarray(i,i+n));
   const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
   if(name(0)!=='RIFF'||name(8)!=='WAVE')return null;
   let fmt=null;
   check(u32(4)+8<=size&&u32(4)+8>=12,'wave');
   const end=u32(4)+8;
   for(let i=12;i+8<=Math.min(end,head.length);){
     const id=name(i),n=u32(i+4),a=i+8;
     check(a+n<=end,'wave');
     if(id==='fmt '){
       check(!fmt&&n>=16&&a+n<=head.length,'wave');
       const channels=u16(a+2),rate=u32(a+4),step=u16(a+12),bits=u16(a+14);
       let kind=u16(a);
       if(kind===65534){
         check(n>=40&&u16(a+16)>=22&&u16(a+18)===bits,'pcm');
         const std=[0,0,16,0,128,0,0,170,0,56,155,113];
         check(std.every((b,j)=>head[a+28+j]===b),'pcm');
         kind=u32(a+24);
       }
       check((kind===1&&[8,16,24,32].includes(bits))||(kind===3&&bits===32),'pcm');
       check([1,2].includes(channels)&&step===bits/8*channels&&u32(a+8)===rate*step,'pcm');
       fmt={channels,rate,step,bits,kind};
     }
     if(id==='data'){
       check(fmt&&n>0&&n%fmt.step===0,'wave');
       return {...fmt,offset:a,frames:n/fmt.step};
     }
     i=a+n+(n%2);
   }
   fail('wave');
 }
 function unpack(buffer,f){
   const count=buffer.byteLength/f.step;
   check(Number.isInteger(count),'wave');
   const v=new DataView(buffer),pieces=Array.from({length:f.channels},()=>new Float32Array(count));
   let a=0;
   for(let i=0;i<count;i++)for(let c=0;c<f.channels;c++){
     let value;
     if(f.kind===3){
       value=v.getFloat32(a,true);
       check(Number.isFinite(value),'pcm');
       value=Math.max(-1,Math.min(1,value));
     }else if(f.bits===16)value=v.getInt16(a,true)/32768;
     else if(f.bits===24)value=(v.getInt16(a+1,true)*256+v.getUint8(a))/8388608;
     else if(f.bits===8)value=(v.getUint8(a)-128)/128;
     else value=v.getInt32(a,true)/2147483648;
     pieces[c][i]=value;a+=f.bits/8;
   }
   return pieces;
 }
 function int16(input,rate=16000){
   return source(rate,1,input.length,async(a,b)=>[Float32Array.from(input.subarray(a,b),x=>x/32768)]);
 }
 // Supported PCM WAVs stay on disk. Decode only a block at a time for
 // inspection, playback or export, even for a multi-hour recording.
 async function fromFile(file,signal){
   check(file?.size>0&&file.size<=limit,'size');
   const head=new Uint8Array(await file.slice(0,1048576).arrayBuffer());
   abort(signal);
   const fmt=riff(head,file.size);
   if(fmt){
     return source(fmt.rate,fmt.channels,fmt.frames,async(a,b)=>{
       check(0<=a&&a<=b&&b<=fmt.frames,'range');
       const bytes=await file.slice(fmt.offset+a*fmt.step,fmt.offset+b*fmt.step).arrayBuffer();
       check(bytes.byteLength===(b-a)*fmt.step,'wave');
       return unpack(bytes,fmt);
     });
   }
   check(file.size<=100*1024*1024,'compressed');
   check(/\.(?:mp3|m4a|aac|ogg|oga|opus|flac|webm)$/i.test(file.name),'file');
   await probe(file,signal);
   abort(signal);
   const ctx=new OfflineAudioContext(2,1,24000);
   let buffer;
   try{buffer=await ctx.decodeAudioData(await file.arrayBuffer());}
   catch{fail('decode');}
   abort(signal);
   check(buffer.duration<=5400.1,'compressed');
   const src=source(buffer.sampleRate,buffer.numberOfChannels,buffer.length,async(a,b)=>
     Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i).subarray(a,b)));
   src.converted=true;
   return src;
 }
 async function probe(file,signal){
   const test=document.createElement('audio');
   const url=URL.createObjectURL(file);
   let timer,onabort;
   try{
     const sec=await new Promise((resolve,reject)=>{
       const error=k=>reject(Error(k));
       onabort=()=>error('cancel');
       signal?.addEventListener('abort',onabort,{once:true});
       test.onloadedmetadata=()=>resolve(test.duration);
       test.onerror=()=>error('decode');
       timer=setTimeout(()=>error('decode'),12000);
       test.preload='metadata';test.src=url;
     });
     check(sec>0&&Number.isFinite(sec)&&sec<=5400.1,'compressed');
   }finally{
     clearTimeout(timer);signal?.removeEventListener('abort',onabort);
     test.onloadedmetadata=test.onerror=null;
     test.removeAttribute('src');test.load();URL.revokeObjectURL(url);
   }
 }
 // Maximum per-channel RMS over 10 ms. Opposite-polarity stereo channels
 // may cancel in mono even while the class is plainly audible.
 function measure(block,rate){
   const n=block[0].length,count=Math.ceil(100*n/rate);
   const env=new Float32Array(count);
   for(let i=0;i<count;i++){
     const a=Math.floor(i*rate/100),b=Math.min(n,Math.floor((i+1)*rate/100));
     let power=0;
     for(const samples of block){
       let sum=0;
       for(let j=a;j<b;j++)sum+=samples[j]*samples[j];
       power=Math.max(power,sum/(b-a));
     }
     env[i]=10*Math.log10(Math.max(power,1e-12));
   }
   return env;
 }
 async function inspect(src,{signal,progress=()=>{}}={}){
   const env=new Float32Array(Math.ceil(src.duration/10));
   const step=src.rate*15;
   for(let a=0;a<src.frames;a+=step){
     abort(signal);
     const b=Math.min(a+step,src.frames);
     const part=await src.read(a,b);
     abort(signal);
     env.set(measure(part,src.rate),a/step*1500);
     progress(b/src.frames);
     if(b<src.frames)await next();
   }
   return {...src,env,stats:Plan.levels(env)};
 }
 function renderPlan(src,map){
   check(src.duration===map.duration,'duration');
   const regions=map.segments.map(({a,b,u})=>{
     const start=slice(src,a),end=slice(src,b),out=slice(src,u);
     return {start,end,out,stop:out+end-start};
   });
   check(regions.at(-1).stop===length(src,map),'grid');
   const fade=Math.max(1,Math.round(src.rate*.004));
   // Return a bounded piece of the virtual recording. Work in sample
   // offsets after rounding once at each join. Playback and export share it.
   async function block(a,b,signal){
     check(a>=0&&b<=length(src,map)&&b>=a,'range');
     const dest=Array.from({length:src.channels},()=>new Float32Array(b-a));
     const index=Math.max(0,Plan.index(regions,'out',a));
     for(let i=index;i<regions.length;i++){
       const r=regions[i];
       if(r.out>=b)break;
       const lo=Math.max(0,a-r.out),hi=Math.min(r.stop,b)-r.out;
       if(lo>=hi)continue;
       abort(signal);
       const values=await src.read(r.start+lo,r.start+hi);
       abort(signal);
       for(let c=0;c<src.channels;c++){
         const z=dest[c],pos=r.out+lo-a;
         z.set(values[c],pos);
         if(i>0)for(let k=lo;k<Math.min(hi,fade);k++)z[pos+k-lo]*=k/fade;
         if(i+1<regions.length){
           const n=r.end-r.start;
           for(let k=Math.max(lo,n-fade);k<hi;k++)z[pos+k-lo]*=(n-1-k)/fade;
         }
       }
     }
     return dest;
   }
   return {regions,block,frames:regions.at(-1).stop,rate:src.rate,channels:src.channels};
 }
 function header(rate,channels,frames){
   const data=new Uint8Array(44),v=new DataView(data.buffer),step=channels*2,n=frames*step;
   const text=(i,s)=>{for(const c of s)data[i++]=c.charCodeAt(0);};
   const l=(i,x)=>v.setUint32(i,x,true),s=(i,x)=>v.setUint16(i,x,true);
   check(n>=0&&n<4294967260,'size');
   text(0,'RIFF');l(4,n+36);text(8,'WAVEfmt ');l(16,16);s(20,1);
   s(22,channels);l(24,rate);l(28,rate*step);s(32,step);s(34,16);
   text(36,'data');l(40,n);
   return data;
 }
 function encode(parts){
   const bytes=new Uint8Array(parts.length*parts[0].length*2),v=new DataView(bytes.buffer);
   let k=0;
   for(let i=0;i<parts[0].length;i++)for(const samples of parts){
     v.setInt16(k,Math.max(-32768,Math.min(32767,Math.round(samples[i]*32768))),true);
     k+=2;
   }
   return bytes;
 }
 async function write(src,map,append,{signal,progress=()=>{}}={}){
   const output=renderPlan(src,map);
   const {frames,rate,channels}=output;
   abort(signal);
   await append(header(rate,channels,frames));
   for(let a=0;a<frames;a+=rate*15){
     const b=Math.min(frames,a+rate*15);
     const parts=await output.block(a,b,signal);
     abort(signal);
     await append(encode(parts));
     progress(b/frames);
     if(b<frames)await next();
   }
   abort(signal);
 }
 async function wav(src,map,options){
   check(bytes(src,map)<=384*1024*1024,'large');
   const chunks=[];
   await write(src,map,buf=>chunks.push(new Blob([buf])),options);
   return new Blob(chunks,{type:'audio/wav'});
 }
 // This matches an edit sheet to an analyzed waveform and its decoded
 // sample dimensions. It does not authenticate the underlying recording.
 async function identity(src){
   check(globalThis.crypto?.subtle,'secure');
   const len=new TextEncoder().encode([src.rate,src.frames,src.channels].join(','));
   const data=new Uint8Array(len.length+src.env.length);
   data.set(len);data.set(Uint8Array.from(src.env,x=>Math.round(-x)),len.length);
   const hash=await crypto.subtle.digest('SHA-256',data);
   return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 }
 return {source,fromFile,int16,unpack,measure,inspect,riff,header,renderPlan,encode,wav,write,length,bytes,slice,identity};
})();
if(typeof module!=='undefined')module.exports=GapWave;
