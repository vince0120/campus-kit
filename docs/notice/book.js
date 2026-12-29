'use strict';
const NoticeBook=(()=>{
 const A=typeof module==='object'?require('./align'):NoticeAlign;
 const R=typeof module==='object'?require('./read'):NoticeRead;
 const requireValue=(x,k='project')=>{if(!x)throw Error(k);};
 const schema='CampusKit-Notice/1';
 const projectLimit=3000000;
 function start(before,after,sentence=false){
   return {report:A.compare(before,after,{sentence}),sentence,done:new Set(),notes:new Map()};
 }
 function pending(r){return r.kind!=='same';}
 function annotate(book,id,text){
   const row=book.report.rows.find(r=>r.id===id);
   requireValue(row&&pending(row));
   requireValue(typeof text==='string'&&text.length<=280,'memo');
   const clean=R.checkText(text).trim();
   if(clean)book.notes.set(id,clean);else book.notes.delete(id);
 }
 function adjust(book,i,j){
   const report=A.change(book.report,i,j);
   const kept=new Set(report.rows.filter(pending).map(r=>r.id));
   const done=new Set([...book.done].filter(id=>kept.has(id)));
   const notes=new Map([...book.notes].filter(([id])=>kept.has(id)));
   return {report,sentence:book.sentence,done,notes};
 }
 function save(book){
   const {old,now,pairs}=book.report;
   const data=JSON.stringify({schema,old:old.text,now:now.text,sentence:book.sentence,
     pairs:pairs.map(p=>[p.a.i,p.b.i,p.manual]),done:[...book.done],notes:[...book.notes]});
   requireValue(new TextEncoder().encode(data).length<=projectLimit,'large');
   return data;
 }
 function restore(raw){
   requireValue(typeof raw==='string'&&raw.length<=projectLimit);
   let p;
   try{p=JSON.parse(raw);}catch{throw Error('project');}
   requireValue(p&&p.schema===schema&&typeof p.sentence==='boolean'&&Array.isArray(p.done)&&Array.isArray(p.notes));
   const report=A.restore(p.old,p.now,p.sentence,p.pairs);
   const ids=new Set(report.rows.filter(pending).map(r=>r.id));
   requireValue(p.done.length<=ids.size&&p.notes.length<=ids.size);
   const book={report,sentence:p.sentence,notes:new Map(),done:new Set()};
   for(const id of p.done){
     requireValue(ids.has(id)&&!book.done.has(id));book.done.add(id);
   }
   for(const entry of p.notes){
     requireValue(Array.isArray(entry)&&entry.length===2&&ids.has(entry[0])&&!book.notes.has(entry[0]));
     annotate(book,entry[0],entry[1]);
   }
   return book;
 }
 function number(row,sentence){
   return row?'L'+row.n+(sentence?'.'+row.k:''):'—';
 }
 function exportText(book,mode='notes',en=false){
   const t=(a,b)=>en?b:a;
   const rows=book.report.rows.filter(r=>pending(r)&&book.done.has(r.id));
   const list=[];
   for(const r of rows){
     const note=book.notes.get(r.id);
     if(mode==='notes'){
       if(note)list.push(R.visible(note));
     }else if(mode==='new'){
       if(r.b&&r.kind!=='move')list.push(R.visible(r.b.value));
     }else if(mode==='detail'){
       const item=(label,p)=>label+' '+number(p,book.sentence)+(p?'   '+R.visible(p.value):'');
       list.push([item(t('原','Old'),r.a),item(t('新','New'),r.b),note&&t('行动   ','Action   ')+R.visible(note)].filter(Boolean).join('\n'));
     }
   }
   return list.join(mode==='detail'?'\n\n':'\n');
 }
 return {start,annotate,adjust,save,restore,number,exportText,projectLimit};
})();
if(typeof module==='object')module.exports=NoticeBook;
