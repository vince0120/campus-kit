'use strict';
// A notes page has a body placeholder, an image placeholder, page labels,
// and possibly added shapes. Only the body belongs to the speaker notes.
const LectureNotes=((Z,D)=>{
 const {check,lookup,relsPath}=Z;
 const {xml,relations,standard}=D;
 const strict='http://purl.oclc.org/ooxml/officeDocument/relationships';
 const by=(n,name)=>Array.from(n?.children||[]).filter(x=>x.localName===name);
 const one=(n,name)=>by(n,name)[0];
 const all=(n,name)=>Array.from(n?.getElementsByTagNameNS('*',name)||[]);
 const attr=(n,name)=>n?.getAttribute(name)||'';
 const negative=s=>/^(0|false|off|no)$/i.test(s);
 const positive=s=>/^(1|true|on|yes)$/i.test(s);
 const tree=doc=>one(one(doc.documentElement,'cSld'),'spTree');
 const id=n=>n.getAttributeNS(standard,'id')||n.getAttributeNS(strict,'id');
 const textSafe=v=>v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
 // Normalize markup compatibility wrappers before walking shapes. Visiting
 // Choice and Fallback together would print the same notes twice. Keep the
 // first supported text representation, without attempting to render it.
 function choose(doc){
   const branches=all(doc,'AlternateContent');
   for(const alt of branches.reverse()){
     const options=by(alt,'Choice');
     const pick=options.find(el=>/^(a14|p14|a16|p15|p16)$/.test(attr(el,'Requires')))||
       one(alt,'Fallback')||options[0];
     if(pick)alt.replaceWith(...Array.from(pick.children));else alt.remove();
   }
   return branches.length;
 }
 function body(box){
   const lines=[];
   for(const p of by(box,'p')){
     let content='';
     for(const el of p.children){
       if(el.localName==='br')content+='\n';
       else if(el.localName==='tab')content+='\t';
       else if(el.localName==='r'||el.localName==='fld'){
         content+=by(el,'t').map(t=>t.textContent).join('');
       }
     }
     lines.push(content.replace(/[ \t]+$/,''));
   }
   return textSafe(lines.join('\n')).trim();
 }
 function placeholder(shape){
   const nv=one(shape,'nvSpPr');
   return attr(one(one(nv,'nvPr'),'ph'),'type');
 }
 function hidden(shape){
   for(let n=shape;n&&n.localName!=='spTree';n=n.parentElement){
     const nv=Array.from(n.children||[]).find(x=>/^nv\w+Pr$/.test(x.localName));
     if(positive(attr(one(nv,'cNvPr'),'hidden')))return true;
   }
   return false;
 }
 const omitted=new Set(['sldImg','sldNum','hdr','ftr','dt']);
 function noteBody(doc){
   const alternatives=choose(doc),root=tree(doc),parts=[];
   let ignored=all(root,'pic').length+all(root,'graphicFrame').length+all(root,'oMath').length;
   check(root,'notes');
   for(const shape of all(root,'sp')){
     const type=placeholder(shape);
     if(omitted.has(type))continue;
     const text=body(one(shape,'txBody'));
     if(!text)continue;
     if(type==='body'&&!hidden(shape))parts.push(text);
     else ignored++;
   }
   return {note:parts.join('\n\n'),ignored,alternatives};
 }
 function slideText(doc){
   choose(doc);
   const root=tree(doc);
   check(root,'slides');
   const fields=[],titles=[];
   let excluded=0;
   // Text boxes, grouped text and table cells. Exclude header/footer and
   // hidden drawing objects. A PDF is needed for the actual visual layout.
   for(const box of all(root,'txBody')){
     const host=box.parentElement;
     if(!['sp','cxnSp','tc'].includes(host.localName))continue;
     const role=placeholder(host);
     if(omitted.has(role))continue;
     if(hidden(host)){excluded++;continue;}
     const v=body(box);
     if(!v)continue;
     if(role==='title'||role==='ctrTitle')titles.push(v);else fields.push(v);
   }
   const text=[...titles,...fields].join('\n');
   const title=(titles[0]||fields[0]||'').split('\n')[0].trim().slice(0,180);
   const visuals=all(root,'pic').length+all(root,'graphicFrame').length+all(root,'oMath').length;
   return {text,title,visuals,excluded,hidden:negative(attr(doc.documentElement,'show'))};
 }
 async function read(file,progress=()=>{},signal){
   const zip=await Z.open(file);
   const entries=zip.entries;
   const text=async(path,kind)=>xml(await zip.text(path),kind);
   const rels=async path=>entries.has(relsPath(path))?relations(await text(relsPath(path),'Relationships')):new Map();
   const ppt='ppt/presentation.xml';
   check(entries.has('[Content_Types].xml')&&entries.has(ppt),'slides');
   check(!entries.has('ppt/vbaProject.bin'),'macro');
   const presentation=await text(ppt,'presentation');
   const members=by(one(presentation.documentElement,'sldIdLst'),'sldId'),links=await rels(ppt);
   check(members.length>0,'slides');check(members.length<=300,'size');
   const used=new Set(),seen=new Set(),slides=[];
   let chars=0;
   for(const [i,member] of members.entries()){
     signal?.throwIfAborted();
     const rel=links.get(id(member));
     check(rel&&!rel.external&&rel.type==='slide','slides');
     const path=lookup(entries,ppt,rel.target);
     check(path&&entries.has(path)&&!seen.has(path),'slides');seen.add(path);
     const slide=slideText(await text(path,'sld'));
     const noteLinks=[...(await rels(path)).values()].filter(r=>r.type==='notesSlide');
     let note='',ignored=0,broken=false,alternatives=0;
     if(noteLinks.length){
       const r=noteLinks[0];
       const npath=!r.external&&lookup(entries,path,r.target);
       if(noteLinks.length!==1||!npath||!entries.has(npath))broken=true;
       else{
         check(!used.has(npath),'reuse');used.add(npath);
         const reverse=[...(await rels(npath)).values()].filter(r=>r.type==='slide');
         if(reverse.length&&!(reverse.length===1&&!reverse[0].external&&lookup(entries,npath,reverse[0].target)===path))broken=true;
         else ({note,ignored,alternatives}=noteBody(await text(npath,'notes')));
       }
     }
     chars+=slide.text.length+note.length;
     check(chars<=2600000&&note.length<=64000&&slide.text.length<=64000,'size');
     slides.push({num:i+1,...slide,note,ignored,broken,alternatives});
     progress(i+1,members.length);
   }
   const orphans=[...entries.keys()].filter(p=>/^ppt\/notesSlides\/[^/]+\.xml$/i.test(p)&&!used.has(p)).length;
   return {slides,orphans};
 }
 return {read,body,slideText,noteBody};
})(...(typeof module==='undefined'?[DeckPackage,DeckInspect]:[require('../deck/package.js'),require('../deck/inspect.js')]));
if(typeof module!=='undefined')module.exports=LectureNotes;
