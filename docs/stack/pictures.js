'use strict';
const StackPhotos=(()=>{
 const E=typeof module==='undefined'?ExamSheet:require('../changes/workbook.js');
 const S=typeof module==='undefined'?StackTable:require('./table.js');
 const P=typeof module==='undefined'?CardPackage:require('./package.js');
 const MiB=1048576;
 function check(signal){if(signal?.aborted)throw Error('cancel');}
 function target(base,to,kind){
   // Resolve only local package parts, even when the browser is online.
   if(!to||/[\\?#:\x00-\x1f%]/.test(to)||to.startsWith('//'))return null;
   const parts=to.startsWith('/')?[]:base.split('/').slice(0,-1);
   for(const part of to.split('/')){
     if(part==='.'||!part)continue;
     if(part==='..'){
       if(parts.length<=1)return null;
       parts.pop();
     }else parts.push(part);
   }
   const path=parts.join('/');
   return (kind==='drawing'?/^xl\/drawings\/[^/]+\.xml$/i:/^xl\/media\/[^/]+\.(png|jpg|jpeg|webp)$/i).test(path)?path:null;
 }
 const direct=(el,key)=>el&&[...el.children].find(e=>e.localName===key);
 const all=(el,key)=>Array.from(el.getElementsByTagNameNS('*',key));
 const attr=(el,key)=>el&&[...el.attributes].find(a=>a.localName===key)?.value;
 async function links(zip,path,kind){
   const i=path.lastIndexOf('/')+1;
   const name=path.slice(0,i)+'_rels/'+path.slice(i)+'.rels';
   const map=new Map();
   if(!zip.has(name))return map;
   const root=E.xml(await zip.read(name),'Relationships');
   for(const el of root.children){
     if(el.localName!=='Relationship')continue;
     const id=el.getAttribute('Id'),mode=el.getAttribute('TargetMode');
     if(!id||map.has(id))throw Error('part');
     const type=el.getAttribute('Type');
     map.set(id,(!mode||mode==='Internal')&&type?.endsWith('/'+kind)?target(path,el.getAttribute('Target'),kind):null);
   }
   return map;
 }
 function marker(el,key){
   const s=direct(el,key)?.textContent.trim();
   return s&&/^\d+$/.test(s)?Number(s):-1;
 }
 function locate(anchor,rels,zip){
   if(!['oneCellAnchor','twoCellAnchor'].includes(anchor.localName))return null;
   const from=direct(anchor,'from'),to=direct(anchor,'to');
   const line=marker(from,'row')+1,col=marker(from,'col');
   if(line<1||line>1048576||col<0||col>=120)return null;
   const spans=!!to&&(marker(to,'row')>line||marker(to,'row')===line&&marker(to,'rowOff')!==0);
   const place={line,col,spans};
   const pic=direct(anchor,'pic');
   if(!pic)return null;
   const blips=all(pic,'blip'),blip=blips[0];
   const id=attr(blip,'embed'),path=rels.get(id);
   // Embedded files often contain the original, uncropped photo. Do not
   // extract it when the displayed shape may obscure part of the picture.
   const changed=all(pic,'srcRect').some(e=>[...e.attributes].some(a=>Number(a.value)!==0))||
     all(pic,'fillRect').some(e=>[...e.attributes].some(a=>Number(a.value)!==0))||
     all(pic,'xfrm').some(e=>['rot','flipH','flipV'].some(k=>!['0','false',null].includes(e.getAttribute(k))))||
     all(pic,'prstGeom').some(e=>e.getAttribute('prst')!=='rect')||all(pic,'custGeom').length||
     all(pic,'cNvPr').some(e=>['true','1'].includes(e.getAttribute('hidden')))||
     all(pic,'tile').length||!!blip&&[...blip.children].some(e=>e.localName!=='extLst');
   if(changed)return {...place,reason:'altered'};
   if(blips.length!==1||attr(blip,'link')||!id||!path||!zip.has(path))return {...place,reason:'linked'};
   return {...place,path};
 }
 // Excel in-cell images occupy error-typed cells with a value metadata
 // pointer. Every lookup is indexed independently. Multiple cells can
 // refer to the same image, including across worksheets.
 async function richPictures(raw,zip){
   const cells=raw.richCells.filter(c=>!raw.hiddenRows.has(c.line)&&!raw.hiddenCols.has(c.col));
   if(!cells.length)return [];
   if(cells.length>1900)throw Error('size');
   const metaPath='xl/metadata.xml',prefix='xl/richData/',relsPath=prefix+'richValueRel.xml';
   const dataPath=prefix+'rdrichvalue.xml',structurePath=prefix+'rdrichvaluestructure.xml';
   if(![metaPath,dataPath,structurePath,relsPath].every(name=>zip.has(name)))return [];
   const index=v=>/^\d{1,8}$/.test(v)?Number(v):-1;
   const elements=(node,key)=>node?[...node.children].filter(e=>e.localName===key):[];
   const meta=E.xml(await zip.read(metaPath),'metadata');
   const kinds=elements(direct(meta,'metadataTypes'),'metadataType');
   const future=elements(meta,'futureMetadata').find(e=>attr(e,'name')==='XLRICHVALUE');
   if(!future)return [];
   const pointers=elements(future,'bk').map(b=>index(attr(all(b,'rvb')[0],'i')));
   const values=elements(direct(meta,'valueMetadata'),'bk').map(b=>{
     const rc=elements(b,'rc').find(e=>attr(kinds[index(attr(e,'t'))-1],'name')==='XLRICHVALUE');
     return rc?pointers[index(attr(rc,'v'))]:null;
   });
   const structures=elements(E.xml(await zip.read(structurePath),'rvStructures'),'s').map(s=>{
     if(attr(s,'t')!=='_localImage')return null;
     const names=elements(s,'k').map(k=>attr(k,'n'));
     return {id:names.indexOf('_rvRel:LocalImageIdentifier'),origin:names.indexOf('CalcOrigin')};
   });
   const paths=await links(zip,relsPath,'image');
   const media=elements(E.xml(await zip.read(relsPath),'richValueRels'),'rel').map(el=>paths.get(attr(el,'id')));
   const entries=elements(E.xml(await zip.read(dataPath),'rvData'),'rv').map(rv=>{
     const def=structures[index(attr(rv,'s'))];
     if(!def||def.id<0)return null;
     const values=elements(rv,'v').map(v=>v.textContent.trim());
     // Only static, stored local images. Do not use formula-generated
     // rich values, linked pictures, URLs or unknown image types.
     if(def.origin>=0&&!['5','6'].includes(values[def.origin]))return null;
     return media[index(values[def.id])];
   });
   const rows=new Map(raw.rows.map(r=>[r.line,r.cells]));
   const result=[];
   for(const {line,col,vm} of cells){
     const path=entries[values[index(vm)-1]];
     if(!path||!zip.has(path)||!rows.has(line))continue;
     rows.get(line)[col]='';
     raw.bad.set(line,raw.bad.get(line).filter(c=>c!==col));
     result.push({line,col,path,inCell:true});
   }
   return result;
 }
 async function sheet(book,index){
   const page=book.sheets[index];
   if(!page||page.hidden)throw Error('hidden');
   const raw=await book.read(index),{zip}=book,pictures=await richPictures(raw,zip);
   let ignored=0;
   if(raw.drawings.length>1)throw Error('drawings');
   if(raw.drawings.length){
     const path=(await links(zip,page.path,'drawing')).get(raw.drawings[0]);
     if(!path||!zip.has(path))throw Error('drawings');
     const root=E.xml(await zip.read(path),'wsDr'),rels=await links(zip,path,'image');
     if(root.children.length>1800)throw Error('size');
     for(const el of root.children){
       const pic=locate(el,rels,zip);
       if(!pic){ignored++;continue;}
       if(!raw.hiddenRows.has(pic.line)&&!raw.hiddenCols.has(pic.col))pictures.push(pic);
     }
   }
   if(pictures.length>1900)throw Error('size');
   return S.visible({...raw,pictures,ignored,zip});
 }
 function pool(){
   const media=new Map(),choices=[],seen=new Set();
   let bytes=0;
   async function add(file,label,signal){
     check(signal);
     const name=await P.mediaName(await file.arrayBuffer(),file.type==='image/png'?'png':'jpg');
     if(!media.has(name)){
       if(bytes+file.size>80*MiB||media.size>=1900)throw Error('size');
       bytes+=file.size;media.set(name,file);
     }
     const key=JSON.stringify([name,label]);
     if(label&&!seen.has(key)){choices.push({name,label});seen.add(key);}
     return name;
   }
   return {media,choices,add};
 }
 async function pixels(bitmap,long=1600,quality=.9){
   const k=Math.min(1,long/Math.max(bitmap.width,bitmap.height));
   const c=Sheets.canvas(Math.max(2,Math.round(bitmap.width*k)),Math.max(2,Math.round(bitmap.height*k)));
   try{
     const ctx=c.getContext('2d',{alpha:false});
     ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
     ctx.imageSmoothingQuality='high';
     ctx.drawImage(bitmap,0,0,c.width,c.height);
     const raw=await Sheets.jpeg(c,quality);
     const data=PhotoFields.finishCanvas(raw,'JPEG',c.width,c.height);
     return new Blob([data.output],{type:'image/jpeg'});
   }finally{c.width=1;}
 }
 async function encode(file,signal){
   if(!file?.size||file.size>14*MiB)throw Error('picture');
   check(signal);
   let bitmap;
   try{
     const raw=new Uint8Array(await file.arrayBuffer());
     const {format}=PhotoFields.parse(raw);
     const type={JPEG:'image/jpeg',PNG:'image/png',WebP:'image/webp'}[format];
     if(!type)throw Error('picture');
     bitmap=await createImageBitmap(new Blob([raw],{type}),{imageOrientation:'from-image'});
     check(signal);
     return await pixels(bitmap);
   }catch(e){check(signal);throw Error('picture');}
   finally{bitmap?.close();}
 }
 async function attach(t,group,files,signal,progress){
   if(files.length>1900)throw Error('size');
   const lookup=S.filesByName(files),catalog=pool(),cache=new Map();
   const used=new Set();
   let budget=0,index=0;
   for(const r of group.rows){
     check(signal);
     for(const side of ['front','back']){
       const embed=r[side+'Picture'],request=r.need[side];
       if(!embed&&!request)continue;
       const file=embed?null:lookup.get(S.base(request));
       if(!embed&&!file){
         if(file===null)r.checks.push('twins');
         continue;
       }
       const id=embed?embed.path:file;
       const label=embed?E.colName(embed.col)+embed.line:file.name;
       if(file)used.add(file);
       if(!cache.has(id)){
         try{
           const input=embed?new Blob([await t.zip.bytes(embed.path)]):file;
           if((budget+=input.size)>160*MiB)throw Error('size');
           cache.set(id,await encode(input,signal));
         }catch(e){
           if(e.message==='cancel'||e.message==='size')throw e;
           cache.set(id,null);
         }
       }
       const output=cache.get(id);
       if(!output){r.need[side]=label;r.checks.push('picture');continue;}
       r[side+'Image']=await catalog.add(output,label,signal);
       r.need[side]='';
     }
     progress?.(++index,group.rows.length);
     if(index%50===0)await new Promise(resolve=>setTimeout(resolve,0));
   }
   return {...group,catalog,unmatched:files.length-used.size};
 }
 async function recall(original,layout,signal,progress){
   if(!layout||layout.size>Recall.LIMITS.map)throw Error('format');
   const source=await Sheets.open(original,signal);
   const rows=[],catalog=pool();
   try{
     check(signal);
     const data=Recall.decode(await layout.text(),source.key,source.pages);
     const cards=Recall.plan(data.marks,data.skip,data.margin);
     if(!cards.length||cards.length>120)throw Error('maskCount');
     for(const n of new Set(cards.map(c=>c.page))){
       const page=cards.filter(c=>c.page===n);
       const base=await Sheets.render(source,n,signal);
       try{
         for(const card of page){
           check(signal);
           const row=S.blank();
           // Identity follows the original boxes, not the display order.
           const boxes=card.ids.flatMap(i=>data.marks[i].boxes).map(b=>JSON.stringify(b)).sort();
           const digest=await Sheets.sha256(new TextEncoder().encode(JSON.stringify([source.key,n,boxes])));
           row.id='sheet-'+digest.slice(0,32);
           row.source='p. '+n+' · #'+card.number;
           for(const side of ['front','back']){
             check(signal);
             const canvas=Sheets.paint(base,page,{active:card.number,show:side==='back'});
             try{
               row[side+'Image']=await catalog.add(await pixels(canvas,2000,.93),'',signal);
             }finally{canvas.width=1;}
           }
           rows.push(row);progress?.(rows.length,cards.length);
         }
       }finally{base.width=1;}
     }
     return {rows,catalog};
   }finally{await source.close();}
 }
 return {target,sheet,pool,encode,attach,recall};
})();
if(typeof module!=='undefined')module.exports=StackPhotos;
