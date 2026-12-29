'use strict';
const QuoteRecords=(()=>{
 const M=typeof module==='object'?require('./map'):QuoteMap;
 const F=typeof module==='object'?require('./find'):QuoteFind;
 const R=typeof module==='object'?require('./read'):QuoteReader;
 const {limit,fail}=M;
 const terms={
   exact:['文字相同','Exact text'],layout:['排版差异','Layout changes'],hyphen:['疑似断词','Line-end hyphen'],
   omission:['中间有省略','Omission'],near:['仅相似','Similar only'],none:['未定位','No match'],
   limit:['结果受限','Limited search'],cross:['跨两页','Two pages'],numbers:['另有数字版本','Number variant'],
   source:['来源不同','Different source'],page:['页码不同','Different pages'],several:['多处出现','Repeated'],
   same:['与所填位置一致','Location matches'],document:['与所填文献一致','Source matches'],any:['未指定出处','No target'],
   checked:['已看过','Reviewed'],revise:['需修改','Revise'],pending:['待核对','To check'],
   manual:['手动页码','Manual labels'],tags:['文件标签','Page labels'],pdf:['文件页序','PDF order']
 };
 const word=(k,en)=>terms[k][+en];
 function attach(sources,options=[]){
   fail(Array.isArray(sources)&&sources.length>0&&sources.length<=limit.docs,'docs');
   let size=0,count=0,chars=0;
   const docs=[];
   for(const [i,s] of sources.entries()){
     const {num=null,skip=false}=options[i]||{};
     fail(num===null||Number.isInteger(num)&&num>=1-s.pages.length&&num<=999999,'offset');
     size+=s.size;count+=s.pages.length;
     chars+=s.pages.reduce((n,v)=>n+v.text.length+1,0);
     fail(size<=limit.total*1024**2,'total');fail(count<=limit.pages,'pages');fail(chars<=limit.chars,'chars');
     docs.push(R.attach(s,M.letter(i),num,skip));
   }
   return docs;
 }
 function make(raw,docs){
   const q=M.parse(raw);
   for(const v of q)fail(!v.key||docs.some(d=>d.key===v.key),'unknown',v.at);
   return q;
 }
 function result(q,docs){
   return {report:F.search(q,docs),selected:0,record:null,memo:''};
 }
 function mark(row,state){
   fail(['pending','checked','revise'].includes(state),'record');
   if(state==='pending'){row.record=null;return;}
   row.record={state,index:row.report.hits.length?row.selected:null};
 }
 function source(docs,h){return docs.find(d=>d.key===h.key);}
 function span(pair){return String(pair[0])+(pair[0]===pair[1]?'':'–'+pair[1]);}
 function loc(doc,h,en,safe=false){
   const {key,pdf,labels,kind}=M.display(doc,h.first,h.last);
   const base=key+' · PDF '+span(pdf);
   if(kind==='pdf'||(safe&&labels.some(s=>!/^(?:\d{1,6}|[ivxlcdmIVXLCDM]{1,12}|—)$/.test(s))))return base;
   return base+' · '+word(kind,en)+' '+span(labels);
 }
 const clean=s=>String(s).replace(/[\p{C}\u2028\u2029]/gu,' ').replace(/\s+/gu,' ').trim();
 function text(rows,docs,en,full=false){
   const t=(zh,eng)=>en?eng:zh;
   const lines=[t('引文回查记录','Quote Check notes')+' · CampusKit',
     t('候选位置只作定位。请核对原页、完整上下文和论文版本。','Candidates are leads. Check the source page, context and edition.'),
     t('已记录 ','Reviewed or marked ')+rows.filter(x=>x.record).length+' / '+rows.length,''];
   for(const d of docs){
     const a=[d.key,d.starts.length+t(' 页',' pages')];
     if(full)a.push(clean(d.src.name));
     if(d.blank)a.push(t('无文字页 ','Pages without text ')+d.blank);
     if(d.omitted)a.push(t('忽略独立页码 ','Page numbers skipped ')+d.omitted);
     lines.push(a.join(' · '));
   }
   for(const [i,row] of rows.entries()){
     const {report:r,record,memo}=row,{query:q}=r;
     const state=record?.state||'pending';
     const v=r.hits[record?.index??row.selected];
     lines.push('',String(i+1).padStart(2,'0')+' · '+word(state,en)+' · '+(M.address(q)||'—'));
     if(full)lines.push(t('稿件　','Draft    ')+clean(q.q));
     if(v){
       const d=source(docs,v);
       lines.push((record?t('标记时的位置　','Marked at    '):t('当前候选　','Candidate    '))+loc(d,v,en,!full));
       lines.push(word(v.kind,en)+' · '+word(v.claim,en));
       if(full){
         lines.push(t('原文　','Source    ')+clean(F.inspect(d,v).body));
         if(v.gap)lines.push(t('省去　','Omitted    ')+clean(v.gap));
       }
     }else lines.push(word('none',en));
     const notes=F.flags(r).filter(k=>['numbers','several','limit'].includes(k));
     if(r.nearLimited)notes.push('limit');
     if(notes.length)lines.push([...new Set(notes)].map(k=>word(k,en)).join(' · '));
     if(memo&&full)lines.push(t('备注　','Note    ')+clean(memo));
   }
   return lines.join('\n')+'\n';
 }
 return {word,make,attach,result,mark,source,span,loc,clean,text};
})();
if(typeof module==='object')module.exports=QuoteRecords;
