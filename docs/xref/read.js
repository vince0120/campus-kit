'use strict';
const WordCheck=(()=>{
 const X=Xref,Z=DeckPackage,A=AliasXML,{limit}=X,MB=1048576;
 const W=['http://schemas.openxmlformats.org/wordprocessingml/2006/main','http://purl.oclc.org/ooxml/wordprocessingml/main'];
 const R=['http://schemas.openxmlformats.org/officeDocument/2006/relationships','http://purl.oclc.org/ooxml/officeDocument/relationships'];
 const MC='http://schemas.openxmlformats.org/markup-compatibility/2006';
 const TYPE='application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
 const MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
 const list=(node,k,w='*')=>Array.from(node.getElementsByTagNameNS(w,k));
 const get=(el,k)=>el.getAttribute(k)||'';
 const attr=(el,k)=>el.getAttributeNS(el.namespaceURI,k)||'';
 const rid=el=>R.map(ns=>el.getAttributeNS(ns,'id')).find(Boolean)||'';
 const yes=x=>!!x&&!/^(0|false|off|no)$/i.test(x);
 const numberId=v=>/^-?\d{1,10}$/.test(v)?String(Number(v)):v;
 const barriers=new Set(['ins','del','moveFrom','moveTo','moveFromRangeStart','moveToRangeStart',
   'delText','delInstrText','pPrChange','rPrChange','tblPrChange','sectPrChange','cellDel','cellIns','cellMerge']);
 function parse(text,expected){
   limit(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|\u0000/i.test(text),'xml');
   const decl=/^\ufeff?\s*<\?xml\s[^?]*encoding\s*=\s*["']([^"']+)/i.exec(text);
   limit(!decl||/^utf-?8$/i.test(decl[1]),'encoding');
   const dom=new DOMParser().parseFromString(text.replace(/^\ufeff/,''),'application/xml');
   limit(dom.documentElement?.localName===expected&&!dom.getElementsByTagNameNS('*','parsererror').length,'xml');
   return dom;
 }
 function relations(dom){
   const rows=new Map();
   for(const node of dom.documentElement.children){
     if(node.localName!=='Relationship')continue;
     const id=get(node,'Id'),target=get(node,'Target'),type=get(node,'Type');
     limit(id&&target&&type&&id.length<=512&&target.length<=8192&&!rows.has(id),'relations');
     const k=type.slice(type.lastIndexOf('/')+1),base=type.slice(0,-k.length-1);
     rows.set(id,{id,target,kind:R.includes(base)?k:'',external:get(node,'TargetMode').toLowerCase()==='external'});
   }
   return rows;
 }
 function scan(dom,part,flags){
   const root=dom.documentElement,w=root.namespaceURI;
   limit(W.includes(w),'type');
   const stories=[],boxes=[],ix=new WeakMap();
   const original=[list(dom,'bookmarkStart'),list(dom,'bookmarkEnd')];
   const count={open:original[0].length,close:original[1].length};
   for(const nodes of original)for(const [i,n] of nodes.entries()){
     ix.set(n,i);
     if(n.namespaceURI!==w)flags.block.add('complex');
     const id=attr(n,'id');
     if(/^-?\d{1,10}$/.test(id))flags.next=Math.max(flags.next,+id+1);
     else flags.block.add('pairs');
     if(n.localName==='bookmarkStart')flags.allNames.add(X.fold(attr(n,'name')));
   }
   if(part.kind==='body')flags.count=count;
   function one(node,info){
     limit(stories.length<3000);
     const flow=X.story(info);
     function walk(el,depth,canWrite){
       limit(depth<160);
       const k=el.localName;
       if(el.namespaceURI===MC&&k==='AlternateContent'){
         flags.block.add('alternate');
         const branch=[...el.children].find(n=>n.localName==='Choice')||el.firstElementChild;
         if(branch)walk(branch,depth+1,false);
         return;
       }
       if(el.namespaceURI===w){
         const value=a=>attr(el,a);
         const mark=()=>({id:numberId(value('id')),ix:ix.get(el),
           direct:el.parentElement?.localName==='p'&&el.parentElement.namespaceURI===w,
           allowed:canWrite&&el.prefix==='w'&&el.parentElement.lookupNamespaceURI('w')===w&&
             !value('colFirst')&&!value('colLast')&&!value('displacedByCustomXml')&&
             !el.firstChild});
         if(barriers.has(k))flags.block.add('tracked');
         if(['del','moveFrom','delText','delInstrText','pPrChange','rPrChange','sectPrChange','tblPrChange'].includes(k))return;
         if(['object','altChunk','subDoc','contentPart','control'].includes(k))flags.block.add('embedded');
         if(k==='txbxContent'&&el!==node){boxes.push({el,parent:info});return;}
         if(k==='sdt'||k==='customXml'||k==='smartTag')canWrite=false;
         if(k==='t'){flow.put(el.textContent);return;}
         if(k==='instrText'){flow.instr(el.textContent);return;}
         if(k==='tab'&&el.parentElement?.localName==='tabs')return;
         if(k==='tab'||k==='br'||k==='cr'){flow.put(k==='tab'?'\t':' ');return;}
         if(k==='noBreakHyphen'){flow.put('\u2011');return;}
         if(k==='softHyphen')return;
         if(['footnoteReference','endnoteReference','drawing','pict','object','sym','footnoteRef','endnoteRef'].includes(k))flow.put('\uFFFC');
         if(k==='bookmarkStart'){flow.startMark({...mark(),name:value('name')});return;}
         if(k==='bookmarkEnd'){flow.endMark(mark());return;}
         const props=()=>({locked:yes(value('fldLock')),dirty:yes(value('dirty'))});
         if(k==='fldChar'){
           const role=value('fldCharType');
           if(role==='begin')flow.begin('complex',props());
           else if(role==='separate')flow.separate();
           else if(role==='end')flow.end('complex');
           else flags.block.add('fields');
           return;
         }
         if(k==='p'){
           const pPr=el.firstElementChild;
           const style=pPr?.localName==='pPr'?list(pPr,'pStyle',w)[0]:null;
           flow.openParagraph(style?attr(style,'val'):'');
         }
         if(k==='fldSimple')flow.begin('simple',{...props(),code:value('instr')});
         if(k==='hyperlink'){
           const name=value('anchor');
           if(name&&!rid(el)){
             flow.begin('anchor',{name});
             for(const child of el.children)walk(child,depth+1,false);
             flow.end('anchor');return;
           }
           if(rid(el))flags.external++;
           canWrite=false;
         }
       }
       for(const child of el.children)walk(child,depth+1,canWrite);
       if(el.namespaceURI===w){
         if(k==='p')flow.closeParagraph();
         if(k==='fldSimple')flow.end('simple');
       }
     }
     walk(node,0,info.kind==='body'&&!info.box);
     stories.push(flow.finish());
   }
   if(['footnote','endnote'].includes(part.kind)){
     for(const note of root.children){
       if(note.namespaceURI===w&&note.localName===part.kind&&['','normal'].includes(attr(note,'type'))){
         one(note,{...part,number:attr(note,'id')});
       }
     }
   }else one(root,part);
   for(const [i,box] of boxes.entries())one(box.el,{...box.parent,box:i+1});
   return stories;
 }
 function rateFile(names,flags){
   for(const n of names){
     if(/(?:^|\/)_xmlsignatures\/|(?:^|\/)origin\.sigs$/i.test(n))flags.block.add('signed');
     if(/(?:^|\/)(?:vbaProject|vbaData)\b|(?:^|\/)(?:activeX|embeddings)\//i.test(n))flags.block.add('embedded');
   }
 }
 async function read(file,progress=()=>{}){
   limit(file?.size>0&&file.size<=128*MB,'size');
   if(file.name)limit(/\.docx$/i.test(file.name),'type');
   const zip=await Z.open(file),entries=zip.entries;
   const flags={next:1,allNames:new Set(),block:new Set(),external:0,ignored:0};
   let total=0,nodes=0;
   async function xml(name,root,cap=8*MB){
     const e=entries.get(name);limit(e,'missing');
     total+=e.raw;limit(total<=48*MB,'size');
     const data=await zip.read(name,cap);
     let text;
     try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data);}catch{throw Error('encoding');}
     const dom=parse(text,root);
     nodes+=dom.getElementsByTagName('*').length;
     limit(nodes<=750000);
     return {text,dom};
   }
   const types=(await xml('[Content_Types].xml','Types')).dom;
   const rels=relations((await xml('_rels/.rels','Relationships')).dom);
   const main=[...rels.values()].filter(r=>r.kind==='officeDocument'&&!r.external);
   limit(main.length===1,'type');
   const path=Z.lookup(entries,'',main[0].target);limit(path&&entries.has(path),'type');
   limit(list(types,'Override').some(node=>get(node,'PartName')==='/'+path&&get(node,'ContentType')===TYPE),'type');
   rateFile(entries.keys(),flags);
   for(const n of types.documentElement.children){
     if(/digital-signature/i.test(get(n,'ContentType')))flags.block.add('signed');
     if(/macroEnabled|vbaProject|activeX/i.test(get(n,'ContentType')))flags.block.add('embedded');
   }
   const mainXml=await xml(path,'document',16*MB);
   const w=mainXml.dom.documentElement.namespaceURI;
   limit(W.includes(w)&&list(mainXml.dom,'body',w).length===1,'type');
   const stories=scan(mainXml.dom,{kind:'body',path},flags);
   const markerIds=new Set([...list(mainXml.dom,'headerReference',w),...list(mainXml.dom,'footerReference',w)].map(rid));
   progress(.35);
   const relName=Z.relsPath(path),side=entries.has(relName)?
     relations((await xml(relName,'Relationships')).dom):new Map();
   const queue=[],seen=new Set([path]);
   let headers=0,footers=0;
   for(const r of side.values()){
     if(!['header','footer','footnotes','endnotes','settings'].includes(r.kind))continue;
     if((r.kind==='header'||r.kind==='footer')&&!markerIds.has(r.id)){flags.ignored++;continue;}
     markerIds.delete(r.id);
     const name=Z.lookup(entries,path,r.target);
     if(r.external||!name||!entries.has(name)){flags.block.add('partial');continue;}
     if(seen.has(name))continue;
     seen.add(name);
     queue.push({name,kind:r.kind});
   }
   if(markerIds.size)flags.block.add('partial');
   limit(queue.length<=240);
   for(const [i,{name,kind}] of queue.entries()){
     const root=kind==='header'?'hdr':kind==='footer'?'ftr':kind;
     const {dom}=await xml(name,root);
     const ns=dom.documentElement.namespaceURI;limit(W.includes(ns),'type');
     if(kind==='settings'){
       if(list(dom,'mailMerge',ns).length)flags.block.add('complex');
       if(list(dom,'documentProtection',ns).some(e=>yes(attr(e,'enforcement')))||list(dom,'writeProtection',ns).length)flags.block.add('protected');
       if(list(dom,'trackRevisions',ns).some(e=>!attr(e,'val')||yes(attr(e,'val'))))flags.block.add('tracked');
     }else{
       const info={kind:kind.replace(/s$/,''),path:name};
       if(kind==='header')info.number=++headers;
       if(kind==='footer')info.number=++footers;
       stories.push(...scan(dom,info,flags));
     }
     limit(stories.length<=8000);
     progress(.35+.55*(i+1)/queue.length);
   }
   // No token replacement is attempted when revisions, unsupported
   // stories or other structural problems could conceal another target.
   const book=X.analyze(stories);
   if(book.issues.length||book.refs.some(f=>['syntax','computed'].includes(f.reason)))flags.block.add('fields');
   if(book.marks.some(m=>!m.unique||!m.valid))flags.block.add('pairs');
   if(flags.count.open!==stories[0].starts.length||flags.count.close!==stories[0].ends.length)flags.block.add('complex');
   if(flags.next>=2147483000)flags.block.add('pairs');
   if(flags.ignored)flags.block.add('partial');
   const incomplete=['embedded','alternate','partial'].some(k=>flags.block.has(k));
   for(const ref of book.refs)if(ref.reason==='missing'&&(flags.allNames.has(ref.key)||incomplete)){
     ref.reason='outside';ref.level=1;book.counts[0]--;book.counts[1]++;
   }
   progress(1);
   return {book,flags,path,source:mainXml.text,zip};
 }
 async function copy(current,previous,selections,progress=()=>{}){
   const {book,flags,path,source,zip}=current;
   const ops=X.plan(book,previous?.book,selections,flags.block.size>0);
   for(const op of ops)limit(!flags.allNames.has(op.key),'choose');
   const patch=A.patch(source,ops,flags.next,flags.count);
   limit(A.strip(patch.xml,patch.records)===source,'verify');
   const blob=new Blob([patch.xml]);
   limit(blob.size<=16*MB,'size');
   const rebuilt=await zip.rebuild(new Map([[path,blob]]),(i,n)=>progress(.45*i/n));
   const doc=rebuilt.slice(0,rebuilt.size,MIME);
   const fresh=await read(doc,v=>progress(.45+.55*v)),after=fresh.book;
   limit(fresh.source===patch.xml&&!fresh.flags.block.size&&fresh.zip.entries.size===zip.entries.size,'verify');
   for(const [name,v] of zip.entries){
     if(name===path)continue;
     const item=fresh.zip.entries.get(name);
     limit(item&&item.crc===v.crc&&item.raw===v.raw&&item.size===v.size&&item.method===v.method,'verify');
   }
   limit(book.stories.length===after.stories.length&&book.stories.every((s,i)=>s.text===after.stories[i].text)&&
     after.refs.length===book.refs.length&&after.marks.length===book.marks.length+ops.length,'verify');
   for(const op of ops){
     const m=after.names.get(op.key)?.[0],target=op.target;
     limit(m?.unique&&m.valid&&m.part===0&&m.start.offset===target.start.offset&&m.stop.offset===target.stop.offset,'verify');
     const hits=after.groups.get(op.key)||[];
     limit(hits.length===op.count&&hits.every(f=>f.target===m),'verify');
   }
   return {doc,after,ops};
 }
 return {read,scan,parse,copy,W,R,TYPE,MIME};
})();
