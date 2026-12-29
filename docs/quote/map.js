'use strict';
// Offsets below are UTF-16 code units, matching JavaScript slice(), indexOf()
// and the text spans exported by the PDF reader. Do not strip numbers,
// case, signs, punctuation or internal spaces from ordinary words.
const QuoteMap=(()=>{
 const limit={docs:6,pages:500,chars:2500000,page:90000,items:24,length:460,gap:480,source:48,total:96};
 const fail=(ok,key,at=0)=>{if(!ok)throw Object.assign(Error(key),{at});};
 const unsafe=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\p{Cs}]/u;
 const letter=i=>String.fromCharCode(65+i);
 const han=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
 const compact=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。！？、；：（）《》【】「」]/u;
 const alpha=/[\p{L}\p{N}\p{M}_]/u;
 const both=(a,b)=>!!a&&!!b&&alpha.test(a)&&alpha.test(b)&&!han.test(a)&&!han.test(b);
 const tok=/\s+|\u00ad|./gsu;
 // Preserve a raw interval per resulting character. A change may span a
 // collapsed run of spaces or a line break, so keep both ends.
 function flat(raw,join=false){
   const optional=new Set();
   const from=new Uint32Array(raw.length+1),to=new Uint32Array(raw.length+1),chunks=[];
   let n=0,buf='',changes=0;
   for(const m of raw.matchAll(tok)){
     let v=m[0],i=m.index,j=i+v.length;
     if(v==='\u00ad')continue;
     if(/\s/u.test(v)){
       const x=raw[i-1],y=raw[j];
       if(/[\n\r\f]/.test(v)&&x==='-'&&n&&/[A-Za-z]/.test(raw[i-2]||'')&&/[a-z]/.test(y||'')){
         if(!join){optional.add(n-1);continue;}
         n--;changes++;
         if(!buf)buf=chunks.pop();
         buf=buf.slice(0,-1);continue;
       }
       if(!n||j===raw.length||(compact.test(x||'')||compact.test(y||'')))continue;
       v=' ';
     }
     for(let k=0;k<v.length;k++){
       from[n]=i;to[n]=j;n++;
     }
     buf+=v;
     if(buf.length>=4096){chunks.push(buf);buf='';}
   }
   chunks.push(buf);from[n]=to[n]=raw.length;
   return {text:chunks.join(''),from,to,changes,optional};
 }
 function boundary(t,a,b){
   const u=t[a-1],v=t[a],x=t[b-1],y=t[b];
   if(both(u,v)||both(x,y))return false;
   // Avoid reporting 5 inside -5, 2.5 or 5.0 as a complete number.
   if(/\d/.test(v)&&(/[+\-−.]/.test(u)||(/[,，]/.test(u)&&/\d/.test(t[a-2]))))return false;
   if(/\d/.test(x)&&(/[.,，]/.test(y)&&/\d/.test(t[b+1])||/[%％]/.test(y)))return false;
   if(x==='.'&&/\d/.test(t[b-2])&&/\d/.test(y))return false;
   return true;
 }
 function locate(starts,k){
   let a=0,b=starts.length;
   while(a+1<b){const m=a+b>>1;if(starts[m]<=k)a=m;else b=m;}
   return a;
 }
 function document(pages,key,labels=null){
   fail(typeof key==='string'&&/^[A-F]$/.test(key),'key');
   fail(Array.isArray(pages)&&pages.length>0&&pages.length<=limit.pages,'pages');
   let n=0;const starts=[];
   for(const p of pages){
     fail(typeof p==='string'&&p.length<=limit.page&&!p.includes('\f'),'page');
     starts.push(n);n+=p.length+1;fail(n-1<=limit.chars,'chars');
   }
   const raw=pages.join('\f'),normal=flat(raw);
   let alternative=null;
   if(/[A-Za-z]-[ \t]*[\n\r\f]\s*[a-z]/.test(raw))alternative=flat(raw,true);
   const tags=Array.isArray(labels)&&labels.length===pages.length&&labels.every(s=>
     typeof s==='string'&&s.trim().length>0&&s.length<=48&&!unsafe.test(s))?labels.slice():null;
   return {key,raw,starts,normal,alternative,tags,offset:null};
 }
 function pageLabel(doc,i){
   return doc.offset===null?doc.tags?.[i]??'':String(i+doc.offset);
 }
 function display(doc,first,last=first){
   const print=doc.offset!==null||!!doc.tags;
   const label=i=>value(doc,i)||'—';
   return {key:doc.key,pdf:[first+1,last+1],labels:[label(first),label(last)],kind:doc.offset!==null?'manual':print?'tags':'pdf'};
 }
 function offset(doc,pdf,label){
   if(label===''){doc.offset=null;return;}
   fail(Number.isInteger(pdf)&&pdf>=1&&pdf<=doc.starts.length&&Number.isInteger(label)&&label>=1&&label<=999999,'offset');
   // Earlier cover pages can have nonpositive derived labels. Do not
   // present those as real page numbers.
   doc.offset=label-pdf+1;
 }
 function value(doc,i){
   const v=pageLabel(doc,i);
   if(v===''&&!doc.tags&&doc.offset===null)return String(i+1);
   if(doc.offset!==null&&Number(v)<1)return '';
   return v;
 }
 function parse(s){
   fail(typeof s==='string'&&s.length<=20000,'quotes');
   const rows=s.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').split('\n'),out=[];
   for(const [index,line] of rows.entries()){
     const at=index+1;
     if(!line.trim())continue;
     const cols=line.split('\t');
     fail(cols.length<=2,'cols',at);
     const label=cols.length===2?cols[0].trim():'',q=cols.at(-1).trim();
     fail(q.length>=4&&q.length<=limit.length&&!unsafe.test(q),'length',at);
     let key='',pages=null;
     if(label){
       const m=/^([A-Fa-f])(?:[:：]([0-9]{1,6}|[ivxlcdmIVXLCDM]{1,12})(?:[-–]([0-9]{1,6}|[ivxlcdmIVXLCDM]{1,12}))?)?$/.exec(label);
       fail(m,'address',at);key=m[1].toUpperCase();
       if(m[2])pages=[m[2],m[3]||m[2]];
     }
     const split=q.split(/\[(?:…|\.{3})\]/u);
     const parts=split.map(p=>flat(p.trim()).text);
     fail(parts.length<=2&&parts.every(k=>k.length>=4&&/[\p{L}\p{N}]/u.test(k)),'gap',at);
     out.push({q,parts,key,pages,at});
   }
   fail(out.length>0&&out.length<=limit.items,'quotes');
   return out;
 }
 function address(query){return query.key+(query.pages?':'+query.pages[0]+(query.pages[1]!==query.pages[0]?'-'+query.pages[1]:''):'');}
 function claim(query,doc,first,last){
   if(!query.key)return 'any';
   if(query.key!==doc.key)return 'source';
   if(!query.pages)return 'document';
   return query.pages[0]===value(doc,first)&&query.pages[1]===value(doc,last)?'same':'page';
 }
 return {limit,fail,letter,unsafe,document,flat,locate,parse,offset,display,pageLabel,value,claim,address,boundary};
})();
if(typeof module==='object')module.exports=QuoteMap;
