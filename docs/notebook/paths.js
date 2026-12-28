'use strict';
// Notebook file operations use '/' in the generated archive. No paths are
// opened or resolved against the machine running this page.
const BookPaths=(()=>{
 const MiB=1048576,MAX_BOOK=16*MiB,MAX_DATA=128*MiB,MAX_FILES=120;
 const encoder=new TextEncoder();
 const check=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
 const fail=code=>check(false,code);
 const bytes=s=>encoder.encode(s).length;
 function safeSegment(s){
   if(!s||s.length>128||/[\p{Cc}\p{Cf}\p{Cs}\\/:*?#"<>|]/u.test(s)||/^[. ]|[. ]$/.test(s))return false;
   const norm=s.normalize('NFKC');
   return !(/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(norm)||/^[. ]|[. ]$|[\\/:*?#"<>|]/.test(norm));
 }
 const bare=s=>s.split(/[\\/]/).at(-1)||'';
 const canon=s=>s.normalize('NFKC').toLowerCase();
 const extension=name=>/\.([A-Za-z0-9]{1,10})$/.exec(name)?.[1].toLowerCase()||'';
 const dataTypes=new Set(('csv tsv txt dat json jsonl ndjson xls xlsx ods parquet feather npz npy mat arff sav dta h5 hdf5 nc bin xml geojson yaml yml zip gz bz2 jpg jpeg png gif webp tif tiff bmp wav flac mp3 mp4 webm pdf').split(' '));
 function safe(path){
   const parts=path.split('/');
   return path.length<=220&&bytes(path)<=240&&parts.length<=10&&parts.every(safeSegment);
 }
 const local=s=>s.split('/').filter(v=>v&&v!=='.').join('/');
 function parents(path){
   const parts=local(path).split('/');
   let up=0;while(parts[up]==='..')up++;
   return {up,tail:parts.slice(up).join('/')};
 }
 function classify(path){
   if(typeof path!=='string'||!path||path.length>1024||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(path))return 'unknown';
   if(/^(?:[a-z][a-z+.-]+:|\/\/)/i.test(path))return 'remote';
   if(/[?*<>|"]/.test(path)||/[\x00-\x1f]/.test(path)||/[\\/]$/.test(path))return 'unknown';
   if(!dataTypes.has(extension(path))||!safeSegment(bare(path)))return 'manual';
   if(/^(?:[a-z]:|[\\/~])/i.test(path)||path.includes('\\'))return 'move';
   if(path.split('/').includes('..')){
     const {up,tail}=parents(path);
     return up>0&&up<=6&&safe(tail)?'parent':'manual';
   }
   return safe(local(path))?'relative':'manual';
 }
 function decodeLiteral(token){
   const found=/^([rRuU]?)("""|'''|"|')/.exec(token);
   if(!found||token.length>4096)return null;
   const [,prefix,quote]=found;
   if(!token.endsWith(quote)||token.length<found[0].length+quote.length)return null;
   const raw=token.slice(found[0].length,-quote.length);
   if(prefix.toLowerCase()==='r')return raw;
   const specials={'\\':'\\',"'":"'",'"':'"',n:'\n',r:'\r',t:'\t',a:'\x07',b:'\b',f:'\f',v:'\v','\n':''};
   let value='';
   for(let i=0;i<raw.length;i++){
     if(raw[i]!=='\\'){value+=raw[i];continue;}
     const c=raw[++i];
     if(!c)return null;
     if(Object.hasOwn(specials,c)){value+=specials[c];continue;}
     if(c==='N')return null;
     if(/[0-7]/.test(c)){
       const part=raw.slice(i).match(/^[0-7]{1,3}/)[0];
       value+=String.fromCodePoint(parseInt(part,8));i+=part.length-1;continue;
     }
     if('xuU'.includes(c)){
       const n=c==='x'?2:c==='u'?4:8;
       const digits=raw.slice(i+1,i+1+n);
       if(digits.length!==n||!/^[0-9a-f]+$/i.test(digits))return null;
       const point=parseInt(digits,16);
       if(point>0x10ffff)return null;
       value+=String.fromCodePoint(point);i+=n;continue;
     }
     value+='\\'+c;
   }
   return value;
 }
 function join(values){
   if(!values.length||values.some(v=>typeof v!=='string'))return null;
   let out='';
   for(const v of values){
     if(/^(?:[a-z]:|[\\/])/i.test(v)&&out)return null;
     out+=out&&!out.endsWith('/')?'/'+v:v;
     if(out.length>1024)return null;
   }
   return out;
 }
 function extMatches(name,dest){
   const key=s=>extension(s).replace(/^jpeg$/,'jpg').replace(/^tiff$/,'tif');
   return !!key(name)&&key(name)===key(dest);
 }
 function conflict(path,used){
   const x=canon(path);
   return [...used].some(k=>k===x||k.startsWith(x+'/')||x.startsWith(k+'/'));
 }
 return {check,fail,decodeLiteral,canon,extension,safe,safeSegment,bare,join,extMatches,conflict,local,parents,classify,dataTypes,
    MAX_DATA,MAX_FILES,MAX_BOOK,MiB,bytes};
})();
if(typeof module!=='undefined')module.exports=BookPaths;
