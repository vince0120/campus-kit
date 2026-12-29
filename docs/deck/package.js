'use strict';
/* A bounded OPC package reader for ordinary, single-volume PPTX files.
   Keep unchanged media compressed. Never unpack to the filesystem. */
const DeckPackage=((P)=>{
 const MiB=1048576,MAX_FILE=320*MiB,MAX_PART=8*MiB,MAX_XML=64*MiB,MAX_FILES=9000;
 const encoder=new TextEncoder();
 const fail=code=>{throw Object.assign(new Error(code),{code});};
 const check=(value,code='zip')=>{if(!value)fail(code);};
 const decode=bytes=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('encoding');}};
 const bytes=async part=>new Uint8Array(await part.arrayBuffer());
 function view(arr){
   const v=new DataView(arr.buffer,arr.byteOffset,arr.byteLength);
   return [i=>v.getUint16(i,true),i=>v.getUint32(i,true)];
 }
 function valid(name,repository=false){
   const p=name.endsWith('/')?name.slice(0,-1):name;
   return !!p&&name.length<=768&&!/[\x00-\x1f\\:\x7f]/.test(p)&&(repository||!/[?#]/.test(p))&&p.split('/').every(x=>x&&x!=='.'&&x!=='..');
 }
 function relative(owner,target){
   if(!target||/^(?:[a-z][\w+.-]*:|\/\/|\\\\)/i.test(target))return null;
   const parts=target.startsWith('/')?[]:owner.split('/').slice(0,-1);
   for(const item of target.split('#')[0].split('/')){
     if(!item||item==='.')continue;
     if(item==='..'){if(!parts.length)return null;parts.pop();continue;}
     if(/[\\\x00-\x1f]/.test(item))return null;
     parts.push(item);
   }
   const output=parts.join('/');
   return valid(output)?output:null;
 }
 function relsPath(owner){
   const path=owner.split('/'),part=path.pop();
   return [...path,'_rels',part+'.rels'].join('/');
 }
 function lookup(dir,owner,target){
   const raw=relative(owner,target);
   if(!raw||dir.has(raw))return raw;
   try{
     const decoded=decodeURIComponent(raw);
     if(valid(decoded)&&dir.has(decoded))return decoded;
   }catch{}
   return raw;
 }
 const binary=(...fields)=>{
   const out=new Uint8Array(fields.reduce((s,k)=>s+(Array.isArray(k)?4:2),0)),v=new DataView(out.buffer);
   let i=0;
   for(const f of fields){
     if(Array.isArray(f)){v.setUint32(i,f[0],true);i+=4;}else{v.setUint16(i,f,true);i+=2;}
   }
   return out;
 };
 async function inflate(file,size){
   check(typeof DecompressionStream==='function','browser');
   let reader;
   try{reader=file.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();}
   catch{fail('browser');}
   const result=new Uint8Array(size);let pos=0;
   try{
     for(;;){
       const {value,done}=await reader.read();
       if(done)break;
       if(pos+value.byteLength>size){await reader.cancel();fail('zip');}
       result.set(value,pos);pos+=value.byteLength;
     }
   }catch{fail('zip');}
   check(pos===size);
   return result;
 }
 // Project ZIPs keep case-distinct Git paths and literal ?/# names. OPC rules stay strict.
 async function open(file,{repository=false}={}){
   check(file?.size>=22);
   check(file.size<=MAX_FILE,'size');
   const end=await bytes(file.slice(Math.max(0,file.size-65557)));
   const [u16,u32]=view(end);
   let at=end.length-22;
   while(at>=0&&(u32(at)!==0x06054b50||at+22+u16(at+20)!==end.length))at--;
   check(at>=0&&!u16(at+4)&&!u16(at+6)&&u16(at+8)===u16(at+10));
   const count=u16(at+10),length=u32(at+12),offset=u32(at+16);
   check(count>0&&count<=MAX_FILES&&length<=6*MiB&&offset+length===file.size-end.length+at);
   const central=await bytes(file.slice(offset,offset+length)),[short,long]=view(central);
   const entries=new Map(),caseNames=new Set(),positions=new Set();
   let pos=0;
   for(let i=0;i<count;i++){
     check(pos+46<=length&&long(pos)===0x02014b50&&!short(pos+34));
     const flags=short(pos+8),method=short(pos+10),crc=long(pos+16),size=long(pos+20),raw=long(pos+24);
     const len=short(pos+28),step=46+len+short(pos+30)+short(pos+32),local=long(pos+42);
     check(pos+step<=length&&len>0&&len<=2048&&local+30+size<=offset&&!positions.has(local));
     check(!(flags&0x41)&&(method===0||method===8)&&raw!==0xffffffff&&size!==0xffffffff,'compression');
     const name=decode(central.subarray(pos+46,pos+46+len));
     const key=repository?name:name.normalize('NFC').toLowerCase();
     check(valid(name,repository)&&!caseNames.has(key));
     if(repository){
       const type=(long(pos+38)>>>16)&0xf000;
       check(!type||type===0x8000||type===0x4000,'special');
     }
     if(method===0)check(size===raw);
     entries.set(name,{name,method,crc,size,raw,local});caseNames.add(key);positions.add(local);
     pos+=step;
   }
   check(pos===length);
   const sorted=[...entries.values()].sort((a,b)=>a.local-b.local);
   for(const [i,e] of sorted.entries())e.next=sorted[i+1]?.local??offset;
   let budget=0;
   async function compressed(e){
     const cap=Math.min(e.next,e.local+2078);
     const header=await bytes(file.slice(e.local,cap));
     check(header.length>=30);
     const [s,l]=view(header);
     check(l(0)===0x04034b50&&s(8)===e.method&&!(s(6)&0x41));
     const n=s(26),start=e.local+30+n+s(28);
     check(n&&header.length>=30+n&&start+e.size<=e.next&&decode(header.subarray(30,30+n))===e.name);
     return file.slice(start,start+e.size);
   }
   async function read(name,limit=MAX_PART){
     const e=entries.get(name);check(e,'missing');
     check(e.raw<=limit&&e.size<=limit+65536,'size');
     const body=await compressed(e);
     const data=e.method===0?await bytes(body):await inflate(body,e.raw);
     check(await P.crc(new Blob([data]))===e.crc,'crc');
     return data;
   }
   async function text(name){
     const e=entries.get(name);check(e,'missing');
     budget+=e.raw;check(budget<=MAX_XML,'size');
     return decode(await read(name));
   }
   // Only new or deliberately edited parts are stored uncompressed. The
   // original raw deflate streams for all other entries remain unchanged.
   async function rebuild(edits,progress=()=>{}){
     const names=[...new Set([...entries.keys(),...edits.keys()])];
     check(names.length<=MAX_FILES&&names.length>0,'size');
     const out=[],directory=[],seen=new Set();let cursor=0,idx=0;
     for(const name of names){
       const key=name.normalize('NFC').toLowerCase();
       check(valid(name)&&!seen.has(key));seen.add(key);
       const original=entries.get(name);
       let method,crc,size,raw,body;
       if(edits.has(name)){
         body=edits.get(name);
         check(body instanceof Blob);
         raw=size=body.size;method=0;crc=await P.crc(body);
       }else{
         ({method,crc,size,raw}=original);
         body=await compressed(original);
       }
       const path=encoder.encode(name);
       check(cursor+size+30+path.byteLength<=MAX_FILE,'size');
       const core=binary(20,0x800,method,0,33,[crc],[size],[raw],path.length,0);
       out.push(binary([0x04034b50]),core,path,body);
       directory.push(binary([0x02014b50],20),core,binary(0,0,0,[0],[cursor]),path);
       cursor+=30+size+path.length;
       progress(++idx,names.length);
     }
     const cdSize=directory.reduce((s,p)=>s+p.byteLength,0);
     check(cursor+cdSize+22<=MAX_FILE&&cdSize<=6*MiB,'size');
     return new Blob([...out,...directory,binary([0x06054b50],0,0,names.length,names.length,[cdSize],[cursor],0)],
       {type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
   }
   async function stored(name){
     const entry=entries.get(name);
     check(entry?.method===0,'verify');
     return compressed(entry);
   }
   if(repository)return {entries,read};
   return {file,entries,read,text,rebuild,stored};
 }
 return {open,valid,relative,relsPath,lookup,fail,check,bytes,MiB,MAX_FILE};
})(typeof module!=='undefined'?require('../collect/zip.js'):Packet);
if(typeof module!=='undefined')module.exports=DeckPackage;
