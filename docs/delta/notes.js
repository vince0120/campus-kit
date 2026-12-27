'use strict';
// Inputs are plain text, or page references exported by Lecture Index.
const DeltaNotes=(()=>{
 const M=typeof module!=='undefined'?require('./match.js'):DeltaMatch;
 const fail=(code,line)=>{throw Object.assign(Error(code),{line});};
 function pages(raw,n,line){
   if(typeof raw!=='string'||raw.length>2500||!Number.isInteger(n)||n<1||n>240)fail('range',line);
   const parts=raw.normalize('NFKC').trim().replace(/[–—~至]/g,'-').replace(/\s*-\s*/g,'-').split(/\s*[,、;]\s*|\s+/);
   const out=new Set();
   for(const part of parts){
     if(!/^\d{1,3}(?:-\d{1,3})?$/.test(part))fail('range',line);
     const [a,b=a]=part.split('-').map(Number);
     if(a<1||b>n||b<a)fail('range',line);
     for(let j=a;j<=b;j++)out.add(j-1);
   }
   return Array.from(out);
 }
 function compress(ids){
   const values=Array.from(new Set(ids)).sort((a,b)=>a-b),out=[];
   for(let i=0;i<values.length;i++){
     const first=values[i]+1;
     while(i+1<values.length&&values[i]+1===values[i+1])i++;
     const last=values[i]+1;
     out.push(first===last?String(first):first+'-'+last);
   }
   return out.join(', ');
 }
 function safe(value,max=800){
   if(typeof value!=='string'||value.length>max||/[\x00-\x1f\x7f-\x9f\u2028\u2029\u202A-\u202E\u2066-\u2069]/.test(value))fail('notes');
   return value;
 }
 function validate(rows,n){
   let total=0;
   if(!Array.isArray(rows)||rows.length>1000||JSON.stringify(rows).length>1800000)fail('notes');
   return rows.map(r=>{
     if(!r||!Array.isArray(r.ids)||!r.ids.length||r.ids.some(i=>!Number.isInteger(i)||i<0||i>=n)||
       new Set(r.ids).size!==r.ids.length||(total+=r.ids.length)>5000)fail('notes');
     return {title:safe(r.title),note:safe(r.note),ids:r.ids.slice()};
   });
 }
 function plain(raw,n){
   if(typeof raw!=='string'||raw.length>180000)fail('notes');
   const out=[];
   raw.split(/\r\n?|\n/).forEach((line,k)=>{
     if(!line.trim())return;
     const [ref,...note]=line.split('\t');
     out.push({title:'',note:note.join(' ').trim(),ids:pages(ref,n,k+1)});
   });
   if(!out.length)fail('empty');
   return validate(out,n);
 }
 function cells(line){
   if(!line.startsWith('| ')||!line.endsWith(' |'))fail('folio');
   const out=[];let item='';
   for(let i=1;i<line.length;i++){
     const c=line[i];
     if(c==='\\'&&i+1<line.length){item+=line[++i];continue;}
     if(c==='|'){out.push(item.trim());item='';}
     else item+=c;
   }
   if(out.length!==3||item)fail('folio');
   return out;
 }
 function folio(raw){
   if(typeof raw!=='string'||raw.length>400000)fail('folio');
   const lines=raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
   const start=lines.indexOf('|:--|:--|:--|');
   if(lines[0]!=='# 讲义页签'||start<0||lines[start-1]!=='| 知识点 | 文件 · 页码 | 备注 |')fail('folio');
   const sources=[];
   for(const line of lines.slice(1,start-1))if(line.startsWith('- ')){
     const m=/^- ([A-Z])　(.+)（(\d{1,5}) 页）$/.exec(line);
     if(!m||m[1]!==String.fromCharCode(65+sources.length))fail('folio');
     sources.push({letter:m[1],name:safe(m[2].replace(/\\(.)/gu,'$1')),count:Number(m[3]),rows:[]});
   }
   if(!sources.length)fail('folio');
   let skipped=0;
   for(const line of lines.slice(start+1)){
     if(!line.trim())continue;
     const [title,ref,note]=cells(line);
     if(ref==='未找到'||ref==='已排除'){skipped++;continue;}
     for(const item of ref.split('　/　')){
       const hit=/^([A-Z]) · (.+)$/.exec(item);
       const src=hit&&sources.find(s=>s.letter===hit[1]);
       if(!src)fail('folio');
       // Only parse the selected file later. Lecture Index may refer to
       // other volumes outside the comparison tool's page budget.
       src.rows.push({title,note,ref:hit[2]});
     }
   }
   return {sources,skipped};
 }
 function take(src,n){
   if(src.count!==n)fail('wrongSource');
   if(!src.rows.length)fail('empty');
   return validate(src.rows.map(({title,note,ref})=>({title,note,ids:pages(ref,n)})),n);
 }
 function remap(notes,rows){
   const lookup=new Map(rows.filter(r=>r.i>=0).map(r=>[r.i,r]));
   return notes.map(({ids,note,title})=>{
     const links=[],pending=[],missing=[];
     for(const i of ids){
       const r=lookup.get(i);
       if(!r||r.needs)pending.push(i);
       else if(r.j<0)missing.push(i);
       else links.push([i,r.j]);
     }
     return {title,note,ids,links,pending,missing};
   });
 }
 const protect=value=>{
   let s=String(value);
   if(/^[\s\uFEFF]*[=+@-]/.test(s.normalize('NFKC')))s="'"+s;
   return '"'+s.replaceAll('"','""')+'"';
 };
 const csv=rows=>'\uFEFF'+rows.map(row=>row.map(protect).join(',')).join('\r\n')+'\r\n';
 function noteCsv(notes,rows,en=false){
   const items=remap(notes,rows).map(r=>[r.title,r.note,compress(r.ids),
     r.links.map(([i,j])=>(i+1)+' → '+(j+1)).join(' / '),compress(r.links.map(([,j])=>j)),compress(r.pending),compress(r.missing)]);
   const heading=en?['Topic','Note','Old pages','Confirmed links','New pages','Check old pages','No match (old pages)']:
     ['知识点','备注','原页码','可用对照','新版页码','待确认的旧页','确认无对应的旧页'];
   return csv([heading,...items]);
 }
 function report(rows,en=false){
   const labels=en?{old:'Old only',new:'New only',changed:'Difference',same:'Same sample'}:
     {old:'仅旧版候选',new:'仅新版候选',changed:'有差异',same:'采样一致'};
   const heading=en?['Old page','New page','Type','Review','Order crossing','Text similarity','Layout similarity']:
     ['旧版页码','新版页码','对照','核对状态','顺序交叉','文字相似度','版面相似度'];
   const items=rows.map(r=>[r.i<0?'':r.i+1,r.j<0?'':r.j+1,labels[r.kind],
     r.manual?(en?'Confirmed':'已确认'):r.needs?(en?'Review':'待核对'):(en?'Unique sample':'唯一匹配'),
     r.cross?(en?'Yes':'是'):'',r.entry?.len?r.entry.words.toFixed(3):'',r.entry?r.entry.visual.toFixed(3):'']);
   return csv([heading,...items]);
 }
 const mark=s=>s.replace(/[\\*_#<>\[\]|\x60!&]/g,'\\$&');
 function markdown(notes,rows,en=false){
   const heading=en?'# Lecture page crosswalk':'# 课件页码对照';
   const cols=en?'| Topic | Note | Old → new | Review old | No match |':'| 知识点 | 备注 | 旧页 → 新页 | 旧页待确认 | 旧页无对应 |';
   const line=en?'Physical PDF pages start at 1. Only the selected volume is included.':'按 PDF 物理页码计数，从 1 开始。只包含所选文件的笔记。';
   const items=remap(notes,rows).map(r=>'| '+[mark(r.title),mark(r.note),
     r.links.map(([i,j])=>(i+1)+' → '+(j+1)).join(' / '),compress(r.pending),compress(r.missing)].join(' | ')+' |');
   return [heading,'',line,'',cols,'|:--|:--|:--|:--|:--|',...items,''].join('\n');
 }
 function save(files,choices,notes){
   return JSON.stringify({format:'CampusKit-Delta/1',documents:files.map(s=>[s.digest,s.pages.length]),choices,notes});
 }
 function restore(raw,files){
   if(typeof raw!=='string'||raw.length>2000000)fail('record');
   let obj;
   try{obj=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{fail('record');}
   if(obj?.format!=='CampusKit-Delta/1')fail('record');
   if(JSON.stringify(obj.documents)!==JSON.stringify(files.map(s=>[s.digest,s.pages.length])))fail('different');
   const [n,m]=files.map(s=>s.pages.length);
   M.locks(obj.choices,n,m);
   return {choices:obj.choices,notes:validate(obj.notes,n)};
 }
 return {pages,compress,validate,plain,folio,take,remap,csv,noteCsv,report,markdown,save,restore};
})();
if(typeof module!=='undefined')module.exports=DeltaNotes;
