'use strict';
// ZIP with STORE entries. Only read bytes once the user explicitly asks for an archive.
const Packet=(()=>{
 const table=Uint32Array.from({length:256},(_,x)=>{
   for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0);
   return x;
 });
 async function crc(file){
   let c=0xffffffff;
   for(let i=0;i<file.size;i+=524288){
     const part=new Uint8Array(await file.slice(i,i+524288).arrayBuffer());
     for(const b of part)c=(c>>>8)^table[(c^b)&255];
   }
   return (c^0xffffffff)>>>0;
 }
 function bin(...fields){
   const data=new Uint8Array(fields.reduce((s,f)=>s+(Array.isArray(f)?4:2),0));
   const v=new DataView(data.buffer);
   let i=0;
   for(const f of fields)if(Array.isArray(f)){v.setUint32(i,f[0],true);i+=4;}else{v.setUint16(i,f,true);i+=2;}
   return data;
 }
 async function pack(packed,progress=()=>{},folders=false,opc=false){
   if(!packed.length||packed.length>2000||packed.reduce((n,x)=>n+x.file.size,0)>256*1024*1024)throw Error('请检查打包数量和总大小');
   const parts=[],central=[],seen=new Set();
   let offset=0;
   for(const [i,x] of packed.entries()){
     const {file,name}=x,k=name.normalize('NFKC').toLowerCase();
     if(folders){
       const parts=name.split('/');
       if(parts.length>10||parts.some((part,n)=>{
         if(opc&&name==='_rels/.rels'&&n===1)return false;
         const v=part.normalize('NFKC');
         return !v||/^[. ]|[. ]$|[\p{Cc}\p{Cf}\p{Cs}\\/:*?"<>|]/u.test(v)||/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(v);
       })||[...seen].some(n=>k===n||k.startsWith(n+'/')||n.startsWith(k+'/')))throw Error('附件路径冲突或不兼容');
     }else if(!name||k.startsWith('.')||/[\\/:*?"<>|\x00-\x1F]/u.test(k)||seen.has(k))throw Error('文件名重复或不支持，请检查名单和材料名称');
     seen.add(k);
     const bytes=new TextEncoder().encode(name);
     if(bytes.length>250)throw Error('归档文件名过长，请缩短材料名称');
     const check=await crc(file);
     // Bit 11 (UTF-8), fixed 1980-01-01 timestamp, no file metadata or source path.
     const header=bin(20,0x800,0,0,33,[check],[file.size],[file.size],bytes.length,0);
     parts.push(bin([0x04034b50]),header,bytes,file);
     central.push(bin([0x02014b50],20),header,bin(0,0,0,[0],[offset]),bytes);
     offset+=30+bytes.length+file.size;
     progress(i+1,packed.length);
   }
   const len=central.reduce((s,v)=>s+v.length,0);
   return new Blob([...parts,...central,bin([0x06054b50],0,0,packed.length,packed.length,[len],[offset],0)],{type:'application/zip'});
 }
 // Existing collection tools always use the flat archive contract.
 const archive=(packed,progress)=>pack(packed,progress,false);
 const tree=(packed,progress)=>pack(packed,progress,true);
 // Only the internal Office package writer needs the root relationship
 // part. User-selected attachments still reject every leading dot.
 const office=(packed,progress)=>pack(packed,progress,true,true);
 return {archive,tree,office,crc};
})();
if(typeof module!=='undefined')module.exports=Packet;
