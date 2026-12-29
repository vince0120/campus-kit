'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),vm=require('node:vm');
const KitPack=require('../docs/kit/pack');
const src=fs.readFileSync(path.join(__dirname,'../docs/kit/fetch.js'),'utf8');
const chunk=512*1024,bytes=Buffer.from('课'.repeat(401111)+'\n'),cut=80000;
const item=b=>({name:'unit/lesson.js',size:b.length,hash:createHash('sha256').update(b).digest('hex')});
function run(handler){
 const requests=[],cache=new Map(),parts=new Map(),updates=[];
 const api=vm.runInNewContext(src+'\nKitFetch;',{URL,Blob,TextDecoder,AbortController,clearTimeout,setTimeout,KitPack,
  location:{href:'https://example.test/portal/?private=ABC#kit=unit'},
  fetch:async(url,opts)=>{
   a.equal(url,'https://example.test/portal/unit/lesson.js');
   a.equal(opts.referrerPolicy,'no-referrer');a.equal(opts.credentials,'omit');a.equal(opts.mode,'same-origin');
   const header=opts.headers.Range||'';
   requests.push(header);
   const [start,end]=header?header.slice(6).split('-').map(Number):[0,bytes.length-1];
   return handler({start,end,header,n:requests.length,signal:opts.signal});
  }
 });
 const collect=async(retry=false,signal=new AbortController().signal,expected=bytes)=>{
   const file=item(expected);
   const map=await api.collect({total:file.size,files:[file]},cache,signal,(...args)=>updates.push(args),retry,parts);
   return map.get(file.name);
 };
 return {collect,requests,cache,parts,updates};
}
function range({start,end},body=bytes,headers={}){
 return new Response(body.subarray(start,end+1),{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+body.length,...headers}});
}
function broken(b,stop){
 let first=true;
 return new Response(new ReadableStream({
   pull(control){
     if(first){first=false;control.enqueue(b);return;}
     stop?.();control.error(Error('connection lost'));
   }
 }));
}
test('Successful normal reads send no Range, keep no partials and verify once per dialog',async()=>{
 const r=run(()=>new Response(bytes));
 a.equal(await r.collect(),bytes.toString());a.equal(await r.collect(true),bytes.toString());
 a.deepEqual(r.requests,['']);a.equal(r.parts.size,0);a.equal(r.cache.size,1);
});
test('Resume starts at the raw byte offset, even inside a multibyte character',async()=>{
 const r=run(req=>req.n===1?broken(bytes.subarray(0,cut)):range(req));
 await a.rejects(r.collect(),/network/);a.equal(r.cache.size,0);
 a.equal(r.parts.get('unit/lesson.js').blob.size,cut);
 a.equal(await r.collect(true),bytes.toString());
 a.deepEqual(r.requests,['','bytes=80000-604287','bytes=604288-1128575','bytes=1128576-1203333']);
 a.equal(r.parts.size,0);a.deepEqual(r.updates.at(-1),[bytes.length,bytes.length,1,1]);
 a.ok(r.updates.every(([size,total])=>size>=0&&size<=total));
});
test('Servers may ignore Range, refuse it, send invalid offsets or change representation',async()=>{
 for(const what of ['ignore','416','encoding','offset','truncated','larger','wrong']){
   const r=run(req=>{
     if(req.n===1)return broken(bytes.subarray(0,cut));
     if(!req.header||what==='ignore')return new Response(bytes);
     if(what==='416')return new Response(null,{status:416});
     if(what==='offset')return range(req,bytes,{'Content-Range':'bytes 0-9/10'});
     if(what==='encoding')return range(req,bytes,{'Content-Encoding':'br'});
     if(what==='truncated'||what==='larger')return new Response(bytes.subarray(req.start,req.end+(what==='truncated'?0:2)),
       {status:206,headers:{'Content-Range':'bytes '+req.start+'-'+req.end+'/'+bytes.length}});
     const bad=Buffer.from(bytes);bad[req.start]=0;
     return range(req,bad);
   });
   await a.rejects(r.collect(),/network/);
   a.equal(await r.collect(true),bytes.toString(),what);
   a.equal(r.parts.size,0);a.equal(r.cache.size,1);
   a.equal(r.requests.filter(x=>!x).length,what==='ignore'?1:2);
 }
});
test('A corrupted prefix cannot enter the verified file cache, even if the full fallback fails',async()=>{
 const corrupt=Buffer.from(bytes);corrupt[0]=65;
 const r=run(req=>req.n===1?broken(corrupt.subarray(0,cut)):req.header?range(req):new Response(corrupt));
 await a.rejects(r.collect(),/network/);await a.rejects(r.collect(true),/version/);
 a.equal(r.requests.filter(x=>!x).length,2);a.equal(r.cache.size,0);a.equal(r.parts.size,0);
});
test('Canceled and interrupted transfers can advance the same prefix twice',async()=>{
 const c=new AbortController();
 const r=run(req=>{
   if(req.n===1)return broken(bytes.subarray(0,cut),()=>c.abort());
   if(req.n===3){
     const partial=broken(bytes.subarray(req.start,req.start+1000));
     return new Response(partial.body,{status:206,headers:{'Content-Range':'bytes '+req.start+'-'+req.end+'/'+bytes.length}});
   }
   return range(req);
 });
 await a.rejects(r.collect(false,c.signal),/abort/);a.equal(r.parts.size,1);
 await a.rejects(r.collect(true),/network/);
 a.equal(r.parts.get('unit/lesson.js').blob.size,cut+chunk+1000);
 a.equal(await r.collect(true),bytes.toString());
 a.ok(r.requests[3].startsWith('bytes=605288-'));
});
test('Refreshed manifests drop old partial bytes and previously verified unrelated content',async()=>{
 const newer=Buffer.from(bytes);newer.set(Buffer.from('题'),0);
 const r=run(req=>req.n===1?broken(bytes.subarray(0,cut)):range(req,newer));
 await a.rejects(r.collect(),/network/);r.cache.set('obsolete','old');
 a.equal(await r.collect(true,undefined,newer),newer.toString());
 a.equal(r.requests[1],'bytes=0-524287');a.equal(r.parts.size,0);a.equal(r.cache.size,1);
});
test('Small files restart normally and aborting before the request has no network side effects',async()=>{
 const c=new AbortController();c.abort();
 const text=Buffer.from('ready'),r=run(req=>req.n===1?broken(text.subarray(0,2)):new Response(text));
 await a.rejects(r.collect(false,c.signal,text),/abort/);a.equal(r.requests.length,0);
 await a.rejects(r.collect(false,undefined,text),/network/);a.equal(r.parts.size,0);
 a.equal(await r.collect(true,undefined,text),'ready');a.deepEqual(r.requests,['','']);
});
