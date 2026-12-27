'use strict';
// Local exchange formats. Preserve file and item positions independently of citation keys.
const BibInput=(()=>{
 const B=typeof module==='undefined'?CiteScan:require('../cite/scan.js');
 const T=typeof module==='undefined'?PairInput:require('../pair/input.js');
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 const maxRecords=8000,maxText=10000000,maxBytes=24*1024*1024;
 const fields={title:'题名',authors:'作者',year:'年份',doi:'DOI',type:'类型',venue:'刊名或会议',volume:'卷',issue:'期',pages:'页码',
   publisher:'出版者',serial:'ISBN 或 ISSN',url:'网址',language:'语言',keywords:'关键词',abstract:'摘要'};
 const kinds={JOUR:'期刊',BOOK:'图书',CHAP:'书章',CONF:'会议录',CPAPER:'会议论文',THES:'学位论文',UNPB:'未出版',RPRT:'报告',
   DATA:'数据',ELEC:'网页',GEN:'其他',JFULL:'整期期刊',MGZN:'杂志',NEWS:'新闻',PREPRINT:'预印本'};
 const types=new Map(Object.entries({
   article:'JOUR','article-journal':'JOUR','journal-article':'JOUR','期刊':'JOUR',
   book:'BOOK',chapter:'CHAP','book-chapter':'CHAP',inbook:'CHAP',incollection:'CHAP',
   inproceedings:'CPAPER','paper-conference':'CPAPER','proceedings-article':'CPAPER',conference:'CPAPER',
   proceedings:'CONF',mastersthesis:'THES',phdthesis:'THES',thesis:'THES',dissertation:'THES',
   dataset:'DATA',report:'RPRT',techreport:'RPRT',webpage:'ELEC',online:'ELEC',
   unpublished:'UNPB',preprint:'PREPRINT','posted-content':'PREPRINT',misc:'GEN'
 }));
 function clean(v){
   if(v==null)return '';
   check(typeof v==='string'||typeof v==='number'&&Number.isFinite(v),'字段必须是文本或数字');
   const s=String(v).replace(/\s+/gu,' ').trim();
   check(!/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(s),'字段含控制字符或损坏的编码');
   return s;
 }
 const distinct=a=>[...new Set(a.map(clean).filter(Boolean))];
 const value=(a,k)=>a.get(k)||[];
 function singleOf(data,alerts){
   return (keys,label='')=>{
     const a=distinct(keys.flatMap(k=>value(data,k)));
     if(label&&a.length>1)alerts.push(label+'有不同值，采用第一项');
     return a[0]||'';
   };
 }
 function doi(v){
   let s=clean(v).normalize('NFKC').replace(/^doi\s*:\s*/i,'').replace(/\\([_%#&])/g,'$1');
   if(/^https?:\/\/(?:dx\.)?doi\.org\//i.test(s)){
     s=s.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').split(/[?#]/,1)[0];
     try{s=decodeURIComponent(s);}catch{return '';}
   }
   return /^10\.\d{4,9}\/[^\s{}<>"\x00-\x1f]{1,500}$/i.test(s)?s:'';
 }
 function canonicalType(s){
   return types.get(s.toLowerCase())||(/^[a-z][a-z0-9]{1,11}$/i.test(s)?s.toUpperCase():'GEN');
 }
 // Decode numeric references before treating semicolons as separators. Never parse HTML.
 function entities(s){
   return s.replace(/&#(x[\da-f]{1,6}|\d{1,7});/gi,(all,v)=>{
     const cp=/^x/i.test(v)?parseInt(v.slice(1),16):Number(v);
     if(cp<32||cp===127||cp>1114111||cp>=55296&&cp<=57343)return all;
     return String.fromCodePoint(cp);
   }).replace(/&(amp|quot|apos|nbsp);/g,(all,k)=>({amp:'&',quot:'"',apos:"'",nbsp:' '})[k]);
 }
 const list=s=>s?entities(String(s)).split(/[;；]/).map(clean).filter(Boolean):[];
 const first=v=>Array.isArray(v)?v[0]:v;
 const yearOf=v=>clean(v).match(/(?:^|\D)([12]\d{3})(?=\D|$)/)?.[1]||'';
 function normalize(x,file,at,id){
   const alerts=x.alerts||[],r={id,file,at,key:clean(x.key),alerts};
   check(r.key.length<=2000,'文献编号过长');
   for(const [key,label] of Object.entries(fields)){
     if(key==='authors'||key==='keywords'){
       check(!x[key]||Array.isArray(x[key]),label+'格式有误');
       r[key]=(x[key]||[]).map(v=>clean(entities(clean(v)))).filter(Boolean);
       check(r[key].length<=3000&&r[key].join('; ').length<=90000,label+'过多或过长，请分批处理');
     }else{
       const s=clean(x[key]);
       check(s.length<=(key==='abstract'?80000:key==='title'?3000:5000),label+'太长，请检查源文件');
       r[key]=['title','abstract','venue','publisher'].includes(key)?clean(entities(s)):s;
     }
   }
   r.type=canonicalType(r.type);
   if(r.year&&!yearOf(r.year))alerts.push('未识别年份');
   r.year=yearOf(r.year);
   if(!r.title)alerts.push('缺题名');
   if(!r.abstract)alerts.push('缺摘要');
   if(!r.year)alerts.push('缺年份');
   const candidate=doi(r.doi);
   const urlDOI=/^https?:\/\/(?:dx\.)?doi\.org\//i.test(r.url)?doi(r.url):'';
   if(r.doi&&!candidate)alerts.push('DOI 格式存疑，保留原文，未按 DOI 匹配');
   if(candidate&&urlDOI&&candidate.toLowerCase()!==urlDOI.toLowerCase())alerts.push('DOI 与网址冲突');
   r.doi=candidate||r.doi||urlDOI;
   return r;
 }
 function ris(source,add){
   let data=null,tag=null,start=0,index=0;
   const lines=source.split(/\r\n?|\n/);
   for(let i=0;i<lines.length;i++){
     const line=lines[i];
     if(!line.trim())continue;
     const m=/^([A-Z][A-Z0-9])[ \t]{1,6}-[ \t]?(.*)$/i.exec(line);
     if(!m){
       check(data&&tag&&tag!=='TY','第 '+(i+1)+' 行不是 RIS 标签或续行');
       const a=value(data,tag);
       a[a.length-1]+=' '+line.trim();
       continue;
     }
     tag=m[1].toUpperCase();
     if(tag==='TY'){
       check(!data,'第 '+start+' 行开始的记录缺少 ER 结束标签');
       data=new Map();start=i+1;
       check(m[2].trim(),'第 '+start+' 行缺少文献类型');
     }
     check(data,'第 '+(i+1)+' 行之前缺少 TY 开始标签');
     if(tag==='ER'){
       const alerts=[],one=singleOf(data,alerts),sp=one(['SP']),ep=one(['EP']);
       const authors=distinct(value(data,'AU')).length?value(data,'AU'):value(data,'A1');
       if(distinct(value(data,'AU')).length&&distinct(value(data,'A1')).length&&
          authors.join(';')!==value(data,'A1').join(';'))alerts.push('AU 与 A1 作者不同，采用 AU');
       add({alerts,key:one(['ID','AN']),type:one(['TY']),title:one(['TI','T1','CT'],'题名'),
         abstract:one(['AB','N2'],'摘要'),doi:one(['DO'],'DOI'),authors,year:one(['PY','Y1','DA']),
         venue:one(['JF','JO','T2','JA','J2']),pages:sp&&ep&&sp!==ep?sp+'-'+ep:sp||ep,volume:one(['VL']),
         issue:one(['IS']),serial:one(['SN']),publisher:one(['PB']),language:one(['LA']),
         url:one(['UR']),keywords:value(data,'KW')},++index);
       data=null;tag=null;
     }else{
       if(!data.has(tag))data.set(tag,[]);
       data.get(tag).push(m[2].trim());
     }
   }
   check(!data,'第 '+start+' 行开始的记录缺少 ER 结束标签');
 }
 function texNames(s){
   const out=[];
   let start=0,depth=0;
   const part=end=>out.push(s.slice(start,end).replace(/\\([&%_$#])/g,'$1').replace(/[{}]/g,'').replace(/~/g,' '));
   for(let i=0;i<s.length;i++){
     if(s[i]==='\\'){i++;continue;}
     if(s[i]==='{')depth++;
     else if(s[i]==='}')depth--;
     else if(!depth&&s.slice(i,i+3).toLowerCase()==='and'&&/\s/.test(s[i-1])&&/\s/.test(s[i+3])){
       part(i);i+=2;start=i+1;
     }
   }
   part(s.length);
   return out;
 }
 // Preserve TeX text as text. No expansion of user-defined macros.
 function bib(source,add){
   const doc=B.parse([{name:'library.bib',source}]);
   for(const [i,r] of doc.entries.entries()){
     const alerts=[];
     if(r.ambiguous)alerts.push('BibTeX 存在重复字段，采用第一项');
     const get=(...keys)=>{
       for(const k of keys){
         if(r.fields.get(k)===null)alerts.push('未展开 BibTeX 宏 '+k);
         const v=r.fields.get(k);
         if(v)return v.replace(/\\([&%_$#])/g,'$1').replace(/[{}]/g,'').replace(/~/g,' ');
       }
       return '';
     };
     const au=r.fields.get('author');
     if(au===null)alerts.push('未展开 BibTeX 宏 author');
     add({alerts,key:r.key,type:r.type,title:get('title'),abstract:get('abstract'),doi:get('doi'),url:get('url'),
       authors:au?texNames(au):[],year:get('year','date'),venue:get('journal','journaltitle','booktitle'),
       pages:get('pages').replace(/--/g,'-'),publisher:get('publisher','institution','school'),volume:get('volume'),
       issue:get('number','issue'),serial:get('issn','isbn'),language:get('language','langid'),keywords:list(get('keywords'))},i+1);
   }
 }

 function csl(source,add){
   let data;
   try{data=JSON.parse(source);}catch{throw Error('CSL JSON 格式有误，请检查括号和引号');}
   const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
   const records=Array.isArray(data)?data:Array.isArray(data?.items)?data.items:[data];
   for(const [i,x] of records.entries()){
     const label='第 '+(i+1)+' 条';
     check(obj(x)&&['title','DOI','abstract','author','issued','container-title'].some(k=>Object.hasOwn(x,k)),label+'不是可识别的 CSL JSON 文献');
     check(!x.author||Array.isArray(x.author),label+'的 author 应为数组');
     const authors=(x.author||[]).map(person=>{
       check(obj(person),label+'的作者需要 family、given 或 literal 字段');
       const surname=[person['non-dropping-particle'],person.family].map(clean).filter(Boolean).join(' ');
       const name=clean(person.literal)||clean(person.name)||[surname,person.given,person.suffix].map(clean).filter(Boolean).join(', ');
       check(name,label+'含无法读取的作者名');return name;
     });
     const issued=x.issued||x.published||x['published-print']||x['published-online'];
     let title=clean(first(x.title));
     const sub=clean(first(x.subtitle));
     if(title&&sub&&!title.toLowerCase().endsWith(sub.toLowerCase()))title+=': '+sub;
     add({key:x.id,type:x.type==='article'?'GEN':x.type,title,abstract:x.abstract,doi:x.DOI||x.doi,authors,
       year:issued?.['date-parts']?.[0]?.[0]||issued?.raw||issued?.literal||x.year,venue:first(x['container-title']),
       volume:x.volume,issue:x.issue,pages:x.page,url:x.URL||x.url,publisher:x.publisher,serial:first(x.ISSN)||first(x.ISBN),
       language:x.language,keywords:Array.isArray(x.keyword)?x.keyword:list(x.keyword)},i+1);
   }
 }
 function table(source,add){
   const data=T.table(source);
   const norm=s=>s.toLowerCase().replace(/[-_\s]/g,'');
   const headers=data.headers.map(norm);
   const columns={
     title:['title','article title','document title','题名','标题','篇名','文献标题','TI','T1'],
     authors:['authors','author','作者','AU','A1'],year:['year','publication year','出版年','年份','年','PY','Y1'],
     doi:['doi','DO','DOI Link','DOI URL'],abstract:['abstract','摘要','AB','N2'],
     type:['type','document type','文献类型','类型','TY'],venue:['venue','journal','conference','container-title','刊名','期刊','刊名或会议','source title','JO','JF'],
     volume:['volume','卷','VL'],issue:['issue','number','期','IS'],pages:['pages','page','页码','SP'],
     url:['url','link','链接','网址','UR'],publisher:['publisher','出版者','PB'],serial:['issn','isbn','ISBN 或 ISSN','SN'],
     language:['language','语种','语言','LA'],keywords:['keywords','keyword','关键词','KW'],key:['id','key','citation key','引用键','记录号']
   };
   const ids=new Map(Object.entries(columns).map(([k,names])=>[k,names.map(s=>headers.indexOf(norm(s))).filter(i=>i>=0)]));
   check(ids.get('title').length||ids.get('doi').length,'表头至少需含 title、题名或 DOI');
   for(const [i,r] of data.rows.entries()){
     const obj={alerts:[]};
     for(const [k,indices] of ids){
       const cells=distinct(indices.map(j=>r.cells[j]));
       if(cells.length>1)obj.alerts.push((fields[k]||k)+'有不同值，采用第一项');
       obj[k]=k==='authors'||k==='keywords'?list(cells[0]):cells[0];
     }
     add(obj,i+1);
   }
 }
 function parse(files){
   check(Array.isArray(files)&&files.length&&files.length<=30,'请选择 1 至 30 份 RIS、BibTeX、CSL JSON 或表格');
   const records=[],sources=[];
   let size=0;
   const readers={ris,bib,json:csl,csv:table,tsv:table};
   for(const [file,f] of files.entries()){
     check(f&&typeof f.name==='string'&&f.name.trim()&&f.name.length<=220&&!/[\x00-\x1f\u202a-\u202e]/.test(f.name),'请使用常规文件名');
     const name=f.name,ext=name.includes('.')?name.split('.').at(-1).toLowerCase():'';
     check(Object.hasOwn(readers,ext),name+' 格式不支持，请用 .ris、.bib、.json、.csv 或 .tsv');
     check(typeof f.source==='string'&&!/[\x00\ufffd]/.test(f.source),name+' 请先转为 UTF-8');
     size+=f.source.length;
     check(size<=maxText,'文件合计不超过 1,000 万字符');
     const before=records.length;
     try{
       readers[ext](f.source.replace(/^\ufeff/,''),(x,at)=>{
         check(records.length<maxRecords,'每批最多 8,000 条，请分批导入');
         try{records.push(normalize(x,file,at,records.length));}
         catch(e){throw Error('第 '+at+' 条 · '+e.message);}
       });
     }catch(e){throw Error(name+' · '+e.message);}
     check(records.length>before,name+' 没有读到文献记录');
     sources.push({name,ext,count:records.length-before});
   }
   return {records,sources};
 }
 return {parse,doi,fields,kinds,clean,maxRecords,maxText,maxBytes};
})();
if(typeof module!=='undefined')module.exports=BibInput;
