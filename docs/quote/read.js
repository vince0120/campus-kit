'use strict';
// The document stays open only to let the reader inspect candidate pages.
// Matching uses the text layer in file order. Boxes indicate entire runs,
// not individual glyphs. No OCR or reading-order correction is inferred.
const QuoteReader=(()=>{
 const M=typeof module==='object'?require('./map'):QuoteMap;
 const {fail,limit}=M;
 const check=signal=>fail(!signal?.aborted,'cancel');
 function pageData(view,body){
   const size=RowText.dimensions(view),runs=[];
   let s='',prev=null,skipped=0;
   const nl=()=>{if(s&&!s.endsWith('\n'))s+='\n';prev=null;};
   for(const item of body.items){
     if(typeof item.str!=='string')continue;
     const t=item.str.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ');
     if(prev&&t){
       const a=prev.transform,b=item.transform,em=Math.max(3,prev.height,item.height);
       if(Math.abs(a[5]-b[5])>em*.67)nl();
       else if(!/\s$/u.test(s)&&!/^\s/u.test(t)&&b[4]-a[4]-prev.width>Math.max(1,prev.height*.2))s+=' ';
     }
     if(t.trim()){
       const style=body.styles?.[item.fontName];
       const box=style?.vertical||item.dir==='ttb'?null:RowText.item(size,view.transform,item,style);
       if(box){
         const {x,y,w,h}=box;runs.push({x,y,w,h,a:s.length,b:s.length+t.length});
       }else skipped++;
     }
     s+=t;fail(s.length<=limit.page,'page');
     if(item.hasEOL)nl();else if(t)prev=item;
   }
   return {text:s.trimEnd(),runs,skipped};
 }
 async function open(file,{signal,step=()=>{}}={}){
   check(signal);fail(file?.size>0&&file.size<=limit.source*1024**2,'size');
   const head=new TextDecoder('latin1').decode(await file.slice(0,1024).arrayBuffer());
   fail(head.includes('%PDF-'),'pdf');
   let doc;
   try{doc=await Reader.open(file);}catch{throw Error('pdf');}
   try{
     fail(!doc.isPureXfa&&doc.numPages>0&&doc.numPages<=limit.pages,'pages');
     let chars=0,count=0;const pages=[];
     for(let i=1;i<=doc.numPages;i++){
       check(signal);step(i,doc.numPages);
       const p=await doc.getPage(i);
       try{
         const v=p.getViewport({scale:1}),body=await p.getTextContent({disableNormalization:true});
         const data=pageData(v,body);
         chars+=data.text.length+1;count+=data.runs.length;
         fail(chars<=limit.chars&&count<=120000,'chars');pages.push(data);
       }finally{p.cleanup();}
     }
     const tags=await doc.getPageLabels().catch(()=>null);
     check(signal);
     return {name:file.name,pages,tags,doc,size:file.size};
   }catch(e){await Reader.close(doc);check(signal);throw e;}
 }
 function plain(name,raw){
   fail(typeof raw==='string'&&raw.trim().length>0&&raw.length<=limit.chars,'plain');
   const pages=raw.replace(/\r\n?/g,'\n').split(/^(?:---)[ \t]*$|\f/gm).map(s=>({text:s.trim(),runs:[]}));
   fail(pages.length<=limit.pages,'pages');
   return {name,pages,tags:null,size:0};
 }
 function attach(src,key,num=null,skip=false){
   let omitted=0;
   const result=M.document(src.pages.map((page,i)=>{
     if(!skip)return page.text;
     const label=num===null?src.tags?.[i]??String(i+1):String(i+num);
     if(!/^[1-9]\d{0,5}$/.test(label))return page.text;
     let text=page.text;
     for(const r of page.runs){
       if((r.y>.91||r.y+r.h<.09)&&text.slice(r.a,r.b).trim()===label){
         const a=text.lastIndexOf('\n',r.a-1)+1,b=text.indexOf('\n',r.b);
         if(text.slice(a,b<0?text.length:b).trim()!==label)continue;
         text=text.slice(0,r.a)+' '.repeat(r.b-r.a)+text.slice(r.b);omitted++;
       }
     }
     return text;
   }),key,src.tags);
   result.offset=num;
   return Object.assign(result,{src,omitted,blank:src.pages.filter(v=>!v.text.trim()).length});
 }
 function boxes(doc,hit,page){
   const offset=doc.starts[page];
   return doc.src.pages[page].runs.filter(r=>doc.raw.slice(offset+r.a,offset+r.b).trim()&&hit.spans.some(([a,b])=>r.a+offset<b&&r.b+offset>a));
 }
 async function paint(doc,hit,i,mark=true,zoom=1){
   const c=document.createElement('canvas');
   await Reader.render(doc.src.doc,i+1,c,zoom);
   const rects=boxes(doc,hit,i);
   if(mark){
     const g=c.getContext('2d');g.fillStyle='#fbce396b';g.strokeStyle='#c45310';g.lineWidth=2;
     for(const r of rects){
       g.fillRect(r.x*c.width,r.y*c.height,r.w*c.width,r.h*c.height);
       g.beginPath();g.moveTo(r.x*c.width,(r.y+r.h)*c.height);g.lineTo((r.x+r.w)*c.width,(r.y+r.h)*c.height);g.stroke();
     }
   }
   return {canvas:c,rects};
 }
 async function dispose(entries){
   await Promise.allSettled(entries.map(src=>src.doc?Reader.close(src.doc):null));
 }
 return {pageData,open,plain,attach,boxes,paint,dispose};
})();
if(typeof module==='object')module.exports=QuoteReader;
