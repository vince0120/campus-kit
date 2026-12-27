'use strict';
const CiteAudit=((Scan)=>{
 const need=(ok,msg)=>{if(!ok)throw Error(msg);};
 const field=(e,k)=>e.fields.get(k)||'';
 const compact=s=>s.normalize('NFKC').toLowerCase().replace(/\\(?:textit|textbf|emph|mathrm|textsc|texttt)\b/g,'').replace(/[^\p{L}\p{N}]+/gu,'');
 const lower=s=>s.normalize('NFKC').toLowerCase();
 function doi(entry){
   const s=field(entry,'doi').trim().replace(/^(?:doi\s*:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i,'').replace(/\\([_%#&])/g,'$1').toLowerCase();
   return /^10\.\d{4,9}\/[^\s{}]+$/.test(s)?s:'';
 }
 function title(entry){return field(entry,'title').replace(/[{}]/g,'').replace(/\s+/g,' ').trim();}
 function put(map,key,val){if(!map.has(key))map.set(key,[]);map.get(key).push(val);}
 function analyze(files){
   const scan=Scan.parse(files);
   const {entries,refs,docs,warnings,wildcard}=scan;
   const byKey=new Map(),byCase=new Map(),usedBy=new Map(),byDOI=new Map(),byTitle=new Map(),children=new Map();
   const issues=[];
   const add=(kind,title,records=[],tokens=[],detail='',source=null)=>issues.push({id:issues.length,kind,title,records,tokens,detail,source});
   for(const e of entries){
     put(byKey,e.key,e);put(byCase,lower(e.key),e);
     const id=doi(e),name=compact(title(e));
     if(id)put(byDOI,id,e);
     if(name.length>=6)put(byTitle,name,e);
     if(field(e,'doi')&&!id)warnings.push({file:e.file,line:e.line,text:'DOI 格式未识别，请对照原文检查。'});
   }
   const inUse=new Set(),queue=[];
   const enqueue=key=>{if(!inUse.has(key)){inUse.add(key);queue.push(key);}};
   for(const r of refs){
     put(usedBy,r.key,r);
     if(r.parent===null)enqueue(r.key);
     else put(children,r.parent,r);
   }
   if(wildcard)for(const key of byKey.keys())enqueue(key);
   for(let k=0;k<queue.length;k++)for(const e of byKey.get(queue[k])||[])for(const rel of children.get(e.id)||[])enqueue(rel.key);
   for(const [key,list] of usedBy)if(!byKey.has(key))add('missing',key,[],list,
     '没有找到完全匹配的文献键。'+(byCase.has(lower(key))?'有大小写或全半角不同的近似键。':'请先确认所有文献库都已导入。'));
   for(const records of byCase.values()){
     if(records.length<2)continue;
     const keys=Array.from(new Set(records.map(e=>e.key)));
     const tokens=keys.flatMap(key=>usedBy.get(key)||[]);
     const desc=keys.length<records.length?'至少两条题录使用相同的键，先确认每处引用指向哪一条。':'键仅大小写或全半角不同，部分处理器可能混淆。';
     add('collision',keys.slice(0,3).join(' / '),records,tokens,desc);
   }
   for(const [id,records] of byDOI)if(records.length>1){
     add('similar',id,records,[],'DOI 一致。请核对作者、题名和版本，再决定是否保留两条。');
   }
   for(const records of byTitle.values()){
     if(records.length<2)continue;
     const ids=new Set(records.map(doi));
     if(ids.size===1&&!ids.has(''))continue;
     ids.delete('');
     add('similar',title(records[0]),records,[],ids.size>1?'题名规范化后相同，但 DOI 不同。可能是不同版本，保留双方并核查原始出处。':'题名规范化后相同。仅作候选提醒，未自动合并。');
   }
   if(docs.some(f=>f.type==='tex')&&!wildcard)for(const e of entries){
     if(!inUse.has(e.key))add('unused',e.key,[e],[],'在导入的正文和可达关联项中未找到引用。可能来自未导入的章节、宏或别名。');
   }
   for(const w of warnings.slice(0,301))add('notice',docs[w.file].name+' · '+w.line+' 行',[],[],w.text,w);
   if(wildcard)add('notice','已发现 \\nocite{*}',[],[],'所有条目都可能列入参考文献，暂不列出未引用项。');
   if(!docs.some(f=>f.type==='tex'))add('notice','尚未导入正文',[],[],'现在仅检查文献库内部。加入 .tex 后即可检查缺失的正文引用和未引用项。');
   if(!entries.length)add('notice','没有识别到题录',[],[],'请确认输入的是常规 BibTeX 格式。');
   return {...scan,issues,byKey,byCase,usedBy,inUse};
 }
 function canMerge(a,b){
   if(a===b||a.id===b.id)return false;
   if([a,b].some(x=>x.fields.get('doi')===null||x.ambiguous))return false;
   const first=doi(a),second=doi(b);
   if(first&&second)return first===second;
   if(field(a,'doi')&&!first||field(b,'doi')&&!second)return false;
   const name=compact(title(a)),writer=compact(field(a,'author')),year=field(a,'year');
   return name.length>=6&&name===compact(title(b))&&writer!==''&&writer===compact(field(b,'author'))&&/^\d{4}$/.test(year)&&year===field(b,'year');
 }
 function fresh(z,e){
   const base=e.key.replace(/[^A-Za-z0-9._:+/-]/g,'').replace(/^[^a-zA-Z0-9]+/,'').slice(0,95)||'paper';
   let n=2;while(z.byCase.has(lower(base+'-'+n))||z.usedBy.has(base+'-'+n))n++;
   return base+'-'+n;
 }
 function edits(z,request){
   const {action,from,to,refs=[]}=request;
   const operations=[];
   const add=(f,start,end,before,after,reason)=>{
     const doc=z.docs[f];
     need(doc&&doc.source.slice(start,end)===before,'原文已改变，请重新检查');
     if(before!==after)operations.push({file:f,start,end,before,after,line:doc.line(start),reason});
   };
   const swap=(r,value)=>add(r.file,r.start,r.end,r.key,value,r.parent===null?'正文引用':'关联引用');
   if(action==='missing'){
     need(!z.byKey.has(from)&&z.usedBy.has(from),'未找到待修复的缺失键');
     need(z.byKey.get(to)?.length===1,'请选择唯一的已有文献键');
     const allowed=z.usedBy.get(from);
     const selected=new Set(refs);need(selected.size&&allowed.filter(r=>selected.has(r.id)).length===selected.size,'请逐处核对需要改写的引用');
     for(const r of allowed)if(selected.has(r.id)){
       need(r.parent!==z.byKey.get(to)[0].id,'替换会导致题录引用自身，请手工检查');
       swap(r,to);
     }
   }else if(action==='rename'){
     const e=z.entries[from];need(e,'题录不存在');
     need(typeof to==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9.:_+/-]{0,99}$/.test(to),'新键以英文字母或数字开头，可用 . : _ + / -，共 1–100 字符');
     need(to!==e.key&&!z.byCase.get(lower(to))?.some(x=>x.id!==e.id),'新键与已有键冲突');
     need(!z.usedBy.has(to),'新键已被其他引用使用，请先换一个未占用的键');
     add(e.file,e.keyStart,e.keyEnd,e.key,to,'文献键');
     const allowed=z.usedBy.get(e.key)||[];
     const ids=new Set(refs);
     need(allowed.filter(r=>ids.has(r.id)).length===ids.size,'引用选择有误，请重新核对');
     for(const r of allowed)if(z.byKey.get(e.key).length===1||ids.has(r.id))swap(r,to);
   }else if(action==='merge'){
     const a=z.entries[from],b=z.entries[to];
     need(a&&b&&canMerge(a,b),'证据不足，建议保留两条并分别检查');
     need(a.key===b.key||z.byKey.get(a.key).length===1&&z.byKey.get(b.key).length===1,'存在同名键，请先消除重名再合并');
     if(a.key!==b.key)for(const r of z.usedBy.get(a.key)||[]){
       if(r.parent===a.id)continue;
       need(r.parent!==b.id,'合并会导致题录引用自身，请手动检查');
       swap(r,b.key);
     }
     add(a.file,a.start,a.end,z.docs[a.file].source.slice(a.start,a.end),'','移除整条副本');
   }else throw Error('无法识别此操作');
   need(operations.length,'没有需要修改的内容');
   return operations.sort((a,b)=>a.file-b.file||a.start-b.start);
 }
 function apply(z,operations){
   const output=z.docs.map(f=>{
     let cursor=0;const chunks=[];
     for(const item of operations){
       if(item.file!==f.id)continue;
       const {start,end,before,after}=item;
       need(Number.isInteger(start)&&start>=cursor&&end>start&&end<=f.source.length&&f.source.slice(start,end)===before,'修改范围重叠或原文不符');
       chunks.push(f.source.slice(cursor,start),after);cursor=end;
     }
     chunks.push(f.source.slice(cursor));return {name:f.name,source:chunks.join('')};
   });
   analyze(output);return output;
 }
 function context(z,r){
   const text=z.docs[r.file].source;
   let before=text.slice(Math.max(0,r.start-90),r.start).split(/[\r\n]/).at(-1);
   let after=text.slice(r.end,r.end+90).split(/[\r\n]/)[0];
   if(before.length===90)before='…'+before.slice(-82);
   if(after.length===90)after=after.slice(0,82)+'…';
   return {before,focus:text.slice(r.start,r.end),after};
 }
 function report(z,changes){
   const kinds={missing:'缺失引用',collision:'键冲突',similar:'相似题录',unused:'暂未引用',notice:'提醒'};
   const where=x=>z.docs[x.file].name+' 第 '+x.line+' 行';
   const summary=z.issues.flatMap(q=>['['+kinds[q.kind]+'] '+q.title+' · '+q.detail,
     ...q.records.map(e=>'  '+where(e)+' · '+e.key+' · '+title(e)),
     ...q.tokens.map(r=>'  '+where(r)+' · '+r.key+' · '+r.cmd)]);
   return ['CampusKit 引文核对','仅检查导入文本，不展开宏，也不联网核验题录。请保留原文件并用自己的工具重新编译。',
     z.entries.length+' 条题录，'+z.refs.length+' 处引用与关联。','','修改记录（按操作顺序，行号为当时的位置）',
     ...(changes.length?changes:['无修改']),'','当前核对结果',...(summary.length?summary:['已检查范围内未发现问题']),''].join('\r\n');
 }
 return {analyze,edits,apply,canMerge,fresh,compact,doi,title,field,context,report,lower};
})(typeof module!=='undefined'?require('./scan.js'):CiteScan);
if(typeof module!=='undefined')module.exports=CiteAudit;
