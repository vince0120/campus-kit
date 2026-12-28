'use strict';
const DeckInspect=((Z,M)=>{
 const {check,lookup,relsPath}=Z;
 const standard='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const draw='http://schemas.openxmlformats.org/drawingml/2006/main';
 const p14='http://schemas.microsoft.com/office/powerpoint/2010/main';
 const mediaRel='http://schemas.microsoft.com/office/2007/relationships/media';
 const strict='http://purl.oclc.org/ooxml/officeDocument/relationships';
 const isRel=a=>a.namespaceURI===standard||a.namespaceURI===strict;
 const kids=(node,name)=>Array.from(node?.children||[]).filter(el=>el.localName===name);
 const list=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
 const link=(node,field)=>node.getAttributeNS(standard,field)||node.getAttributeNS(strict,field)||'';
 function xml(text,root){
   check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text),'xml');
   const doc=new DOMParser().parseFromString(text,'application/xml');
   check(!doc.doctype&&doc.documentElement&&(!root||doc.documentElement.localName===root)&&
     doc.documentElement.localName!=='parsererror'&&!doc.getElementsByTagName('parsererror').length,'xml');
   check(doc.getElementsByTagName('*').length<=125000,'size');
   return doc;
 }
 function relations(doc){
   const map=new Map();
   for(const el of kids(doc.documentElement,'Relationship')){
     const id=el.getAttribute('Id'),uri=el.getAttribute('Type'),target=el.getAttribute('Target');
     check(id&&target&&uri&&!map.has(id)&&id.length<=512&&target.length<=8192,'relationships');
     const type=uri.split('/').pop(),external=el.getAttribute('TargetMode')==='External';
     map.set(id,{id,type,uri,external,target,el});
   }
   return map;
 }
 function refsOf(doc){
   const refs=new Map();
   for(const el of doc.getElementsByTagName('*'))for(const a of el.attributes){
     if(!isRel(a)||!a.value||!['id','link','embed'].includes(a.localName))continue;
     if(!refs.has(a.value))refs.set(a.value,[]);
     refs.get(a.value).push({el,field:a.localName,ns:a.namespaceURI,prefix:a.prefix});
   }
   return refs;
 }
 function fixable(item,entries,refs,owner){
   if(!M.format(item)||!/^ppt\/slides\/[^/]+\.xml$/.test(owner))return false;
   if(!entries.length||entries.some(e=>!e.external||!['image','audio','video','media'].includes(e.type)))return false;
   if(entries.some(e=>e.type==='media'?e.uri!==mediaRel||item.kind==='image':
       e.uri!==standard+'/'+e.type||e.type!==item.kind))return false;
   const ids=new Set(entries.map(e=>e.id));
   let matched=false;
   for(const {id,type} of entries){
     const hits=refs.get(id)||[];
     if(!hits.length)return false;
     for(const {el,field,ns} of hits){
       if(ns!==standard||field!=='link'||link(el,'embed'))return false;
       if(type==='image'&&el.namespaceURI===draw&&el.localName==='blip')matched=true;
       else if(type==='media'&&el.namespaceURI===p14&&el.localName==='media')matched=true;
       else if(el.namespaceURI!==draw||!(type==='video'&&el.localName==='videoFile'||type==='audio'&&el.localName==='audioFile'))return false;
       if(type!=='image'){
         let group=el.parentElement;
         while(group&&group.localName!=='nvPr')group=group.parentElement;
         if(!group)return false;
         // PowerPoint can keep two references for one object. Never convert
         // one half if the other points at a different or cached file.
         for(const name of ['videoFile','audioFile','media'])for(const sibling of list(group,name)){
           if(link(sibling,'embed')||!ids.has(link(sibling,'link')))return false;
         }
       }
     }
   }
   return matched;
 }
 const assetKinds=new Set(['image','audio','video','media']);
 const ignoreBroken=new Set(['hyperlink','slide']);
 function assets(dir,owner,rels,doc){
   const refs=doc?refsOf(doc):new Map(),groups=new Map(),missing=[];
   for(const e of rels.values()){
     const {external,type,target}=e;
     const path=external?null:lookup(dir,owner,target);
     const exists=!!path&&dir.has(path)&&dir.get(path).raw>0;
     if(!external&&!assetKinds.has(type)){
       if(!exists&&(!ignoreBroken.has(type)||type==='slide'&&refs.has(e.id)))missing.push({id:e.id,type});
       continue;
     }
     const category=assetKinds.has(type)?'asset':type;
     const key=JSON.stringify([external,category,external?target:path||target]);
     if(!groups.has(key))groups.set(key,[]);
     groups.get(key).push(e);
   }
   // A shape may keep a relationship ID even if its target relationship
   // was removed. A slide link pointing to a different slide is internal.
   if(doc)for(const [id,hits] of refs){
     if(!rels.has(id))missing.push({id,type:hits[0].el.localName});
   }
   const items=[];
   for(const entries of groups.values()){
     const {external,target}=entries[0],addr=M.address(target);
     const path=external?null:lookup(dir,owner,target);
     const size=path?dir.get(path)?.raw||0:0;
     const ids=entries.map(e=>e.id),types=new Set(entries.map(e=>e.type));
     const kind=M.kind(types,addr.suffix);
     const used=doc?ids.some(id=>refs.has(id)):null;
     const where=external?addr.where:size?'inside':'broken';
     const base=/^(?:[a-z][\w+.-]*:|[\\/])/i.test(target)?'':owner.slice(0,owner.lastIndexOf('/'));
     const ref=external?JSON.stringify([base,target,kind]):path;
     const item={where,kind,ids,owner,target,path,size,used,ref,name:addr.name,suffix:addr.suffix};
     item.canFix=!!doc&&fixable(item,entries,refs,owner);
     items.push(item);
   }
   for(const {id} of missing)items.push({where:'broken',kind:'part',ids:[id],owner,canFix:false,size:0});
   return items;
 }
 function notesPresent(doc){
   const boxes=list(doc,'sp');
   for(const sp of boxes){
     const type=list(sp,'ph')[0]?.getAttribute('type');
     if(type&&['sldNum','sldImg','hdr','ftr','dt'].includes(type))continue;
     if(list(sp,'t').some(t=>t.textContent.trim()))return true;
   }
   return !!list(doc,'pic').length;
 }
 function fonts(doc){
   const set=new Set();
   for(const el of doc.getElementsByTagName('*')){
     if(!['latin','ea','cs','sym','buFont'].includes(el.localName))continue;
     const font=el.getAttribute('typeface')?.trim();
     if(font&&!font.startsWith('+')&&font.length<=100)set.add(font);
     check(set.size<=400,'size');
   }
   return [...set];
 }
 function titleOf(doc){
   let first='';
   for(const sp of list(doc,'sp')){
     const text=list(sp,'t').map(el=>el.textContent.trim()).join(' ').trim().replace(/\s+/g,' ').slice(0,80);
     if(!text)continue;
     const type=list(sp,'ph')[0]?.getAttribute('type');
     if(type==='title'||type==='ctrTitle')return text;
     first||=text;
   }
   return first;
 }
 async function analyze(file,progress=()=>{}){
   const zip=await Z.open(file),dir=zip.entries;
   const manifest=xml(await zip.text('[Content_Types].xml'),'Types');
   check(dir.has('ppt/presentation.xml')&&dir.has('ppt/_rels/presentation.xml.rels'),'presentation');
   const types=[...manifest.documentElement.children].map(v=>v.getAttribute('ContentType')||'');
   check(types.some(v=>v.endsWith('presentationml.presentation.main+xml')),'presentation');
   check(![...dir.keys()].some(v=>/(?:^|\/)(?:vbaProject\.bin|_xmlsignatures)(?:\/|$)/i.test(v))&&
     !types.some(v=>/macroEnabled|vbaproject|digital-signature/i.test(v)),'restricted');
   const main=xml(await zip.text('ppt/presentation.xml'),'presentation');
   const index=relations(xml(await zip.text('ppt/_rels/presentation.xml.rels'),'Relationships'));
   const order=kids(kids(main.documentElement,'sldIdLst')[0],'sldId');
   check(order.length>0&&order.length<=300,'slides');
   const embedded=new Set(),slides=[],other=[],used=new Set();
   const fontParts=new Map(),inherit=new Map();
   const remember=(path,map)=>{
     const next=[];
     for(const rel of map.values()){
       if(rel.external||!['slideLayout','slideMaster','theme','themeOverride'].includes(rel.type))continue;
       const dest=lookup(dir,path,rel.target);
       if(dest&&dest.endsWith('.xml')&&dir.has(dest))next.push(dest);
     }
     if(next.length)inherit.set(path,next);
   };
   for(const f of list(main,'embeddedFont')){
     const family=kids(f,'font')[0]?.getAttribute('typeface')?.trim();
     if(!family)continue;
     const included=[];
     for(const el of f.children){
       const rel=index.get(link(el,'id'));
       if(rel&&!rel.external&&rel.type==='font'&&dir.get(lookup(dir,'ppt/presentation.xml',rel.target))?.raw)included.push(el.localName);
     }
     if(included.length)fontParts.set(family,included);
   }
   let num=0,total=0;
   for(const node of order){
     const rel=index.get(link(node,'id'));
     check(rel?.type==='slide'&&!rel.external,'order');
     const path=lookup(dir,'ppt/presentation.xml',rel.target);
     check(path&&dir.has(path)&&!used.has(path),'order');used.add(path);
     const doc=xml(await zip.text(path),'sld');
     const rp=relsPath(path);
     const rels=dir.has(rp)?relations(xml(await zip.text(rp),'Relationships')):new Map();
     const items=assets(dir,path,rels,doc);
     remember(path,rels);
     let notes=false,comments=false;
     for(const r of rels.values()){
       if(r.external)continue;
       if(['comments','comment','threadedComment','threadedComments'].includes(r.type))comments=true;
       if(r.type==='notesSlide'){
         const n=lookup(dir,path,r.target);
         if(n&&dir.has(n))notes=notesPresent(xml(await zip.text(n),'notes'));
       }
     }
     const hidden=['0','false','off'].includes(doc.documentElement.getAttribute('show'));
     for(const item of items)if(item.where==='inside')embedded.add(item.path);
     total+=items.length;check(total<=6000,'size');
     slides.push({num:++num,path,hidden,notes,comments,title:titleOf(doc),fonts:fonts(doc),items});
     progress(num,order.length);
   }
   // Surface extra external dependencies (e.g. in templates or charts)
   // separately. They cannot be safely assigned to a particular slide.
   for(const rp of dir.keys()){
     if(!rp.endsWith('.rels')||!rp.startsWith('ppt/'))continue;
     const parent=rp.replace(/\/_rels\/([^/]+)\.rels$/,'/$1');
     if(used.has(parent))continue;
     const map=parent==='ppt/presentation.xml'?index:relations(xml(await zip.text(rp),'Relationships'));
     remember(parent,map);
     for(const r of map.values())if(r.external){
       const meta=M.address(r.target);
       other.push({where:meta.where,kind:M.kind(new Set([r.type]),meta.suffix)});
       check(other.length<=1000,'size');
     }
   }
   const items=slides.flatMap(s=>s.items.map(item=>({...item,slide:s.num})));
   items.forEach((item,i)=>item.key='a'+i);
   const mediaSize=[...embedded].reduce((sum,path)=>sum+dir.get(path).raw,0);
   const families=new Map(),layoutFonts=new Map(),cache=new Map();
   // Record template candidates separately from explicit slide text.
   // A font in a master can apply to a placeholder the speaker never used.
   for(const s of slides){
     const seen=new Set(),todo=[s.path],names=new Set();
     while(todo.length){
       const path=todo.pop();
       if(seen.has(path))continue;
       seen.add(path);check(seen.size<=80,'size');
       if(path!==s.path){
         if(!cache.has(path))cache.set(path,fonts(xml(await zip.text(path))));
         for(const f of cache.get(path))names.add(f);
       }
       for(const next of inherit.get(path)||[])todo.push(next);
       check(todo.length<=300,'size');
     }
     for(const f of names){
       if(!layoutFonts.has(f))layoutFonts.set(f,[]);
       layoutFonts.get(f).push(s.num);
     }
     check(layoutFonts.size<=900,'size');
   }
   for(const s of slides)for(const f of s.fonts){
     if(!families.has(f))families.set(f,[]);
     families.get(f).push(s.num);
     check(families.size<=900,'size');
   }
   return {zip,slides,items,other,families,layoutFonts,fontParts,mediaSize};
 }
 return {xml,relations,refsOf,assets,analyze,fonts,notesPresent,standard};
})(...(typeof module!=='undefined'?[require('./package.js'),require('./media.js')]:[DeckPackage,DeckMedia]));
if(typeof module!=='undefined')module.exports=DeckInspect;
