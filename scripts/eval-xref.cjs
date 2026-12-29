'use strict';
// Read pinned public fixtures as inert ZIP/XML. Add references to temporary
// copies in memory. Never open those files in a desktop editor.
const path=require('node:path'),fs=require('node:fs/promises'),{chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const [root,out]=process.argv.slice(2);
 const ids=JSON.parse(await fs.readFile(path.join(out,'ids.json'),'utf8'));
 assert.ok(ids.every(id=>/^[a-f0-9]{40}$/.test(id)));
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 const errors=[];
 try{
   const p=await b.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.context().setOffline(true);
   await p.setContent('<input type="file" multiple>');
   for(const f of ['collect/zip.js','deck/package.js','xref/core.js','xref/alias.js','xref/read.js']){
     await p.addScriptTag({path:path.resolve(__dirname,'../docs',f)});
   }
   const result={};
   for(let j=0;j<ids.length;j+=20){
     const subset=ids.slice(j,j+20);
     await p.setInputFiles('input',subset.map(s=>path.join(root,s+'.docx')));
     const batch=await p.evaluate(async()=>{
       const out={};
       for(const f of document.querySelector('input').files){
         const id=f.name.slice(0,-5),doc=await WordCheck.read(f);
         const {book,flags,source}=doc;
         const row=out[id]={fields:book.fields,marks:book.marks.length,
           flags:[...flags.block],notes:book.issues.length,
           refs:book.refs.map(r=>[r.kind,r.name,r.reason]),path:doc.path};
         if(flags.block.size)continue;
         const targets=Xref.eligible(book).filter(m=>m.name.length<255);
         if(!targets.length)continue;
         const match=/<w:body(?:\s[^>]*)?>/.exec(source);
         if(!match)continue;
         const plan=new Map();
         let fields='';
         for(const [i,m] of targets.entries()){
           const name='CampusCheck'+i;
           if(book.names.has(name.toLowerCase()))throw Error('Fixture already has marker');
           plan.set(name.toLowerCase(),m.key);
           fields+='<w:fldSimple w:instr=" REF '+name+' "><w:r><w:t>Probe</w:t></w:r></w:fldSimple>';
         }
         const at=match.index+match[0].length;
         const modified=source.slice(0,at)+'<w:p>'+fields+'</w:p>'+source.slice(at);
         const altered=await doc.zip.rebuild(new Map([[doc.path,new Blob([modified])]]));
         const test=await WordCheck.read(altered);
         if(test.book.counts[0]!==book.counts[0]+targets.length)throw Error('Missing injected REF '+id);
         // Independently rename the original ranges in a synthetic previous
         // version. The current version keeps the original text and names.
         const prevXML=WordCheck.parse(source,'document');
         const marks=prevXML.getElementsByTagNameNS('*','bookmarkStart');
         for(const [i,m] of targets.entries()){
           const node=marks[m.start.ix];
           node.setAttributeNS(node.namespaceURI,'w:name','CampusCheck'+i);
         }
         const priorBytes=new Blob([new XMLSerializer().serializeToString(prevXML)]);
         const prior=await WordCheck.read(await doc.zip.rebuild(new Map([[doc.path,priorBytes]])));
         const hints=Xref.proposal(test.book,prior.book);
         row.ambiguousBefore=0;
         row.decoys=0;
         row.matches=targets.map((m,i)=>{
           const link=hints.links.get('campuscheck'+i);
           if(!link?.old||link.old.text!==m.text)throw Error('Failed to construct older bookmark');
           if(link.ambiguous)row.ambiguousBefore++;
           // Counterfactual on the candidate list only. Suppress the
           // complete expected range including other names at its offsets.
           const real=test.book.names.get(m.key)[0];
           const keep=link.match.filter(x=>x.part!==real.part||x.p!==real.p||
             x.start.offset!==real.start.offset||x.stop.offset!==real.stop.offset);
           if(keep.length===1)row.decoys++;
           return link.match.map(x=>x.name);
         });
         const repaired=await WordCheck.copy(test,null,plan);
         if(repaired.after.counts[0]!==book.counts[0])throw Error('Unresolved injected REF '+id);
         row.targets=targets.map(m=>m.name);
         const raw=new Uint8Array(await repaired.doc.arrayBuffer());
         let chars='';
         for(let k=0;k<raw.length;k+=16384)chars+=String.fromCharCode(...raw.subarray(k,k+16384));
         row.output=btoa(chars);
       }
       return out;
     });
     for(const id of subset){
       const entry=batch[id];
       if(entry.output){
         await fs.writeFile(path.join(out,id+'.docx'),Buffer.from(entry.output,'base64'));
         delete entry.output;
       }
       result[id]=entry;
     }
   }
   assert.deepEqual(errors,[]);
   await fs.writeFile(path.join(out,'report.json'),JSON.stringify(result));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
