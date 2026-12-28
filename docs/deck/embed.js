'use strict';
const DeckEmbed=((Z,M,I)=>{
 const {check}=Z;
 const asXML=doc=>new Blob([new XMLSerializer().serializeToString(doc)],{type:'application/xml'});
 function contentType(doc,name,mime){
   const ext=M.ext(name),parts=Array.from(doc.documentElement.children);
   const match=parts.find(n=>n.localName==='Default'&&n.getAttribute('Extension')?.toLowerCase()===ext);
   if(match?.getAttribute('ContentType')===mime)return;
   const item=doc.createElementNS(doc.documentElement.namespaceURI,match?'Override':'Default');
   if(match)item.setAttribute('PartName','/'+name);
   else item.setAttribute('Extension',ext);
   item.setAttribute('ContentType',mime);
   doc.documentElement.appendChild(item);
 }
 function linkToEmbed(hits){
   for(const {el,field,ns,prefix} of hits){
     check(field==='link'&&!!prefix&&ns===I.standard,'unsupported');
     // DrawingML audioFile and videoFile use r:link even for internal parts.
     if(['audioFile','videoFile'].includes(el.localName))continue;
     check(['media','blip'].includes(el.localName)&&!el.hasAttributeNS(ns,'embed'),'unsupported');
     const value=el.getAttributeNS(ns,'link');
     el.removeAttributeNS(ns,'link');el.setAttributeNS(ns,prefix+':embed',value);
   }
 }
 async function build(report,chosen,progress=()=>{}){
   const assignments=report.items.filter(i=>chosen.has(i.key));
   check(assignments.length&&assignments.length===chosen.size,'select');
   const source=await Z.open(report.zip.file);
   const occupied=new Set([...source.entries.keys()].map(s=>s.toLowerCase()));
   const assigned=new Map(),edits=new Map(),files=new Map(),byPath=new Map();
   const types=I.xml(await source.text('[Content_Types].xml'),'Types');
   let nextSize=source.file.size;
   for(const item of assignments){
     const file=chosen.get(item.key);
     if(!files.has(file)){
       const mime=await M.verify(item,file);
       const path=M.nextPath(item.suffix,occupied);
       nextSize+=file.size;check(nextSize<=Z.MAX_FILE,'size');
       contentType(types,path,mime);files.set(file,path);edits.set(path,file);
     }else await M.verify(item,file);
     const path=files.get(file);
     assigned.set(item.key,path);
     if(!byPath.has(item.owner))byPath.set(item.owner,[]);
     byPath.get(item.owner).push(item);
   }
   edits.set('[Content_Types].xml',asXML(types));
   for(const [path,group] of byPath){
     const rp=Z.relsPath(path),sheet=I.xml(await source.text(path),'sld');
     const relDoc=I.xml(await source.text(rp),'Relationships');
     const rels=I.relations(relDoc),refs=I.refsOf(sheet);
     for(const item of group){
       const target='../'+assigned.get(item.key).slice(4);
       for(const id of item.ids){
         const rel=rels.get(id);
         check(rel?.external&&rel.target===item.target&&refs.has(id),'unsupported');
         linkToEmbed(refs.get(id));
         rel.el.setAttribute('Target',target);
         rel.el.removeAttribute('TargetMode');
       }
     }
     edits.set(path,asXML(sheet));edits.set(rp,asXML(relDoc));
   }
   const blob=await source.rebuild(edits,progress);
   const output=await I.analyze(blob);
   check(output.slides.length===report.slides.length,'verify');
   for(const [n,s] of report.slides.entries()){
     const saved=output.slides[n];
     check(['path','title','hidden','comments','notes'].every(k=>saved[k]===s[k]),'verify');
   }
   // Use relationship IDs for identity, since item ordering may change.
   for(const before of report.items){
     const row=output.slides[before.slide-1];
     const after=row.items.find(i=>before.ids.every(id=>i.ids.includes(id)));
     check(after&&after.kind===before.kind,'verify');
     if(assigned.has(before.key)){
       check(after.where==='inside'&&after.path===assigned.get(before.key)&&after.size===chosen.get(before.key).size,'verify');
     }else check(after.where===before.where&&after.target===before.target,'verify');
   }
   // Check the bytes of each newly written local stream, in chunks so a
   // large video does not need a second full copy in memory.
   for(const [file,path] of files){
     const saved=await output.zip.stored(path);
     check(saved.size===file.size,'verify');
     for(let i=0;i<file.size;i+=512*1024){
       const [a,b]=await Promise.all([file,saved].map(f=>Z.bytes(f.slice(i,i+512*1024))));
       check(a.length===b.length,'verify');
       for(let j=0;j<a.length;j++)if(a[j]!==b[j])Z.fail('verify');
     }
   }
   return {blob,output,count:assigned.size,added:files.size};
 }
 return {build,linkToEmbed,contentType};
})(...(typeof module!=='undefined'?[require('./package.js'),require('./media.js'),require('./inspect.js')]:[DeckPackage,DeckMedia,DeckInspect]));
if(typeof module!=='undefined')module.exports=DeckEmbed;
