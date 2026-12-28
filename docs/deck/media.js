'use strict';
/* Only standard external media on presentation slides can be embedded.
   Hyperlinks and web addresses are informational. No address is opened. */
const DeckMedia=((Z)=>{
 const {check,fail}=Z;
 const formats={
   mp4:['video','video/mp4'],m4a:['audio','audio/mp4'],mp3:['audio','audio/mpeg'],wav:['audio','audio/wav'],
   jpg:['image','image/jpeg'],jpeg:['image','image/jpeg'],png:['image','image/png']
 };
 function ext(name){
   return /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase()||'';
 }
 function address(target){
   const raw=String(target||'').trim();
   const web=/^(?:https?:|\/\/)/i.test(raw);
   const local=!web&&!!raw&&(/^(?:file:|[a-z]:[\\/]|\\\\)/i.test(raw)||!/^[a-z][\w+.-]*:/i.test(raw));
   let name=raw.split(/[?#]/,1)[0].split(/[\\/]/).pop()||'';
   try{name=decodeURIComponent(name);}catch{}
   name=name.split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}]/gu,'').trim();
   if(!local)name='';
   const suffix=ext(name);
   return {where:web?'web':local?'local':'other',name,suffix};
 }
 function kind(types,suffix){
   if(types.has('hyperlink'))return 'hyperlink';
   if(types.has('image'))return 'image';
   if(types.has('video'))return 'video';
   if(types.has('audio'))return 'audio';
   if(types.has('media'))return formats[suffix]?.[0]||'media';
   return 'object';
 }
 function format(item){
   const f=formats[item.suffix];
   return item.where==='local'&&f?.[0]===item.kind?f[1]:null;
 }
 function signature(header,suffix){
   if(header.length<12)return false;
   const tag=(first,size)=>String.fromCharCode(...header.subarray(first,first+size));
   const at=(...bytes)=>bytes.every((v,i)=>header[i]===v);
   switch(suffix){
     case 'mp4':case 'm4a':return tag(4,4)==='ftyp';
     case 'png':return at(137,80,78,71,13,10,26,10);
     case 'jpeg':case 'jpg':return at(255,216,255);
     case 'wav':return tag(0,4)==='RIFF'&&tag(8,4)==='WAVE';
     case 'mp3':return tag(0,3)==='ID3'||header[0]===255&&(header[1]&224)===224;
     default:return false;
   }
 }
 const matchName=s=>s.normalize('NFC').toLowerCase();
 async function verify(item,file){
   const mime=format(item);
   check(item.canFix&&mime,'unsupported');
   check(file?.size>0&&file.size<=160*Z.MiB,'mediaSize');
   const ex=ext(file.name||'');
   check(ex===item.suffix||formats[ex]?.[1]===mime&&mime==='image/jpeg','extension');
   const bytes=await Z.bytes(file.slice(0,20));
   check(signature(bytes,item.suffix),'signature');
   return mime;
 }
 // Group by exact address, not basename. Two teams can both send demo.mp4.
 function suggestions(items,files){
   const groups=new Map(),index=new Map(),matches=[];
   for(const file of files){
     const key=matchName(file.name);
     if(!index.has(key))index.set(key,[]);
     index.get(key).push(file);
   }
   for(const item of items){
     if(!item.canFix)continue;
     const k=matchName(item.name);
     if(!groups.has(k))groups.set(k,new Set());
     groups.get(k).add(item.ref);
   }
   for(const item of items){
     if(!item.canFix)continue;
     const k=matchName(item.name),candidates=index.get(k)||[];
     if(!candidates.length)continue;
     const unique=groups.get(k).size===1&&candidates.length===1;
     matches.push({item,file:unique?candidates[0]:null,ambiguous:!unique});
   }
   return matches;
 }
 function nextPath(suffix,occupied){
   check(Object.hasOwn(formats,suffix),'unsupported');
   for(let i=1;i<=10000;i++){
     const name='ppt/media/campus-'+i+'.'+suffix;
     if(!occupied.has(name)){occupied.add(name);return name;}
   }
   fail('size');
 }
 return {ext,address,kind,format,signature,verify,suggestions,nextPath,formats};
})(typeof module!=='undefined'?require('./package.js'):DeckPackage);
if(typeof module!=='undefined')module.exports=DeckMedia;
