'use strict';
// Parse for inspection. Save by splicing selected JSON fields into the
// original text so that untouched floats, large integers, attachments,
// output blocks and metadata do not pass through JSON.stringify().
const BookDocument=((P,Python)=>{
 const {check}=P;
 const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const textOf=cell=>Array.isArray(cell.source)?cell.source.join(''):cell.source;
 function locations(src){
   let pos=0,tokens=0;
   const cells=[];
   function space(){while(pos<src.length&&' \t\n\r'.includes(src[pos]))pos++;}
   function quoted(){
     const start=pos++;
     while(pos<src.length){
       const c=src[pos++];
       if(c==='"')break;
       if(c==='\\')pos++;
     }
     return [start,pos];
   }
   function value(depth,role=null){
     check(depth<128&&++tokens<=1200000,'complex');
     space();
     const next=src[pos];
     if(next==='"'){quoted();return;}
     if(next==='['){
       pos++;space();
       while(src[pos]!==']'){
         value(depth+1,role==='cells'?'cell':null);
         space();
         if(src[pos]!==',')break;
         pos++;space();
       }
       check(src[pos++]===']','json');return;
     }
     if(next==='{'){
       pos++;space();const keys=new Set(),slots=new Map();
       if(role==='cell')cells.push(slots);
       while(src[pos]!=='}'){
         const [from,to]=quoted(),key=JSON.parse(src.slice(from,to));
         check(!keys.has(key),'duplicate');keys.add(key);
         space();check(src[pos++]===':','json');space();
         const start=pos;
         value(depth+1,depth===0&&key==='cells'?'cells':null);
         if(role==='cell'&&['source','outputs','execution_count'].includes(key))
           slots.set(key,{start,end:pos});
         space();
         if(src[pos]!==',')break;
         pos++;space();
       }
       check(src[pos++]==='}','json');return;
     }
     const start=pos;
     while(pos<src.length&&!/[\s,\]}]/.test(src[pos]))pos++;
     check(pos>start,'json');
   }
   value(0);space();check(pos===src.length,'json');
   return cells;
 }
 function parse(raw){
   check(typeof raw==='string'&&raw.length>0&&raw.length<=P.MAX_BOOK&&P.bytes(raw)<=P.MAX_BOOK,'size');
   let nb;
   try{nb=JSON.parse(raw);}catch{P.fail('json');}
   check(record(nb)&&nb.nbformat===4&&Number.isInteger(nb.nbformat_minor)&&nb.nbformat_minor>=0&&
       record(nb.metadata)&&Array.isArray(nb.cells)&&nb.cells.length>0&&nb.cells.length<=1000,'book');
   const language=nb.metadata.language_info?.name||nb.metadata.kernelspec?.language;
   check(!language||typeof language==='string'&&/^python(?:\d+(?:\.\d+)*)?$/i.test(language.trim()),'language');
   const positions=locations(raw);
   check(positions.length===nb.cells.length,'book');
   const ids=new Set();let sourceSize=0,outputs=0;
   for(const [idx,c] of nb.cells.entries()){
     check(record(c)&&['code','markdown','raw'].includes(c.cell_type)&&record(c.metadata),'book');
     if(nb.nbformat_minor>=5||Object.hasOwn(c,'id')){
       check(typeof c.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(c.id)&&!ids.has(c.id),'cellId');
       ids.add(c.id);
     }
     check(typeof c.source==='string'||Array.isArray(c.source)&&c.source.every(s=>typeof s==='string'),'book');
     sourceSize+=textOf(c).length;check(sourceSize<=1400000,'complex');
     if(c.cell_type!=='code')continue;
     check(Array.isArray(c.outputs)&&c.outputs.every(record)&&(c.execution_count===null||
       Number.isSafeInteger(c.execution_count)&&c.execution_count>=0),'book');
     if(c.outputs.length){
       const range=positions[idx].get('outputs');
       outputs+=P.bytes(raw.slice(range.start,range.end));
     }
   }
   return {raw,nb,positions,outputs,assumed:!language};
 }
 function inspect(raw,filename){
   const base=parse(raw),env=Python.state(),cells=[];
   let previous,code=0;
   for(const [i,c] of base.nb.cells.entries()){
     if(c.cell_type!=='code')continue;
     const n=i+1,src=textOf(c);
     if(!src.trim())continue;
     code++;
     const count=c.execution_count,flags=[];
     if(count===null)flags.push('unrun');
     else{
       if(previous!==undefined&&count<=previous)flags.push('order');
       else if(count!==(previous??0)+1)flags.push('gap');
     }
     if(c.outputs.some(v=>v.output_type==='error'))flags.push('error');
     cells.push({n,count,previous,flags,outputs:c.outputs.length});
     if(count!==null)previous=count;
     Python.scan(src,n,env);
   }
   check(code>0,'empty');
   return {...base,filename,cells,readers:env.readers,notices:env.notices,modules:[...env.roots].sort()};
 }
 function applyEdits(text,edits){
   let cursor=0;
   const pieces=[];
   for(const {from,to,next,was} of edits.sort((a,b)=>a.from-b.from)){
     check(from>=cursor&&from<to&&to<=text.length&&(was===undefined||text.slice(from,to)===was),'edit');
     pieces.push(text.slice(cursor,from),next);cursor=to;
   }
   pieces.push(text.slice(cursor));
   return pieces.join('');
 }
 function rewrite(doc,moves,clear){
   const replace=[],byCell=new Map();
   for(const {read,path} of moves){
     check(read.edit&&read.kind==='move'&&P.safe(path)&&P.classify(path)==='relative','edit');
     if(!byCell.has(read.cell))byCell.set(read.cell,[]);
     byCell.get(read.cell).push({...read.edit,next:JSON.stringify(path)});
   }
   for(const [i,c] of doc.nb.cells.entries()){
     if(c.cell_type!=='code')continue;
     const changed=byCell.get(i+1);
     const add=(key,next)=>{
       const slot=doc.positions[i].get(key);check(slot,'edit');
       replace.push({from:slot.start,to:slot.end,next});
     };
     if(changed){
       const text=applyEdits(textOf(c),changed);
       const lines=Array.isArray(c.source)?text.split(/(?<=\n)(?!$)/):text;
       add('source',JSON.stringify(lines));
     }
     if(clear){
       if(c.execution_count!==null)add('execution_count','null');
       if(c.outputs.length)add('outputs','[]');
     }
   }
   const raw=applyEdits(doc.raw,replace);
   const verified=inspect(raw,doc.filename);
   check(verified.cells.length===doc.cells.length&&verified.readers.length===doc.readers.length,'edit');
   const changed=new Map(moves.map(m=>[m.read,m.path]));
   for(const [i,v] of doc.readers.entries()){
     const read=verified.readers[i];
     check(v.reader===read.reader&&v.cell===read.cell&&(changed.get(v)??v.value)===read.value,'edit');
   }
   if(clear)check(!verified.outputs&&verified.cells.every(x=>x.count===null),'edit');
   return raw;
 }
 async function load(file){
   check(file?.size>0&&file.size<=P.MAX_BOOK,'size');
   check(/\.ipynb$/i.test(file.name),'book');
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch{P.fail('json');}
   return inspect(raw,file.name);
 }
 return {load,parse,inspect,applyEdits,rewrite,textOf};
})(...(typeof module!=='undefined'?[require('./paths.js'),require('./parser.js')]:[BookPaths,BookPython]));
if(typeof module!=='undefined')module.exports=BookDocument;
