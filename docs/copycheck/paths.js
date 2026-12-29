'use strict';
// Compatibility hints are separate from strict path equality. Never fold
// two different names into one file while counting copies.
const CopyPaths=(()=>{
 const bytes=new TextEncoder();
 const reserved=/^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9]|lpt[0-9])(?:[. ]|$)/i;
 function key(s){return s.normalize('NFKC').toLowerCase().replace(/[. ]+$/u,'');}
 function inspect(path){
   const parts=path.split('/'),keys=parts.map(key),warnings=new Set();
   for(const [i,v] of keys.entries()){
     if(!v||/[\p{Cc}\p{Cf}\p{Cs}\\/:*?"<>|]/u.test(v)||reserved.test(v)||/[. ]$/u.test(parts[i].normalize('NFKC')))warnings.add('platform');
     if(/^[. ]/u.test(v))warnings.add('dot');
   }
   if(parts.length>10||bytes.encode(path).length>250)warnings.add('zipLimit');
   return {path,parts,keys,warnings};
 }
 // Prefix collisions include file-vs-folder conflicts between the two ends.
 // Case and normalization variants are shown even when contents agree.
 function examine(paths){
   const info=new Map();
   for(const path of paths)if(!info.has(path))info.set(path,inspect(path));
   // Recurse only into shared buckets, component by component. Lab/x and
   // lab/y can silently merge on a different volume despite distinct leaves.
   function visit(items,level){
     const groups=new Map();
     for(const x of items){
       const key=x.keys[level];
       if(!groups.has(key))groups.set(key,[]);
       groups.get(key).push(x);
     }
     for(const group of groups.values()){
       if(group.length<2)continue;
       const files=[],folders=[];
       for(const x of group)(x.keys.length===level+1?files:folders).push(x);
       if(files.length>1)for(const x of files)x.warnings.add('similar');
       if(files.length&&folders.length)for(const x of group)x.warnings.add('prefix');
       if(folders.length>1){
         if(folders.some(x=>x.parts[level]!==folders[0].parts[level]))
           for(const x of folders)x.warnings.add('folderCase');
         visit(folders,level+1);
       }
     }
   }
   visit([...info.values()],0);
   return info;
 }
 return {key,examine,inspect};
})();
if(typeof module==='object')module.exports=CopyPaths;
