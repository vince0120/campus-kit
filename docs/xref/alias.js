'use strict';
// Write only additional bookmark pairs. No serialization of existing
// elements or evaluation of fields. Preserve every original character.
const AliasXML=(()=>{
 const X=typeof module==='undefined'?Xref:require('./core.js');
 const check=v=>X.limit(v,'markup');
 function ranges(xml){
   const open=[],close=[];
   let i=0;
   while((i=xml.indexOf('<',i))>=0){
     const special=xml.startsWith('<!--',i)?'-->':xml.startsWith('<![CDATA[',i)?']]>':xml.startsWith('<?',i)?'?>':null;
     if(special){
       const end=xml.indexOf(special,i+2);check(end>i);i=end+special.length;continue;
     }
     check(!xml.startsWith('<!',i));
     let k=i+1;
     while(k<xml.length&&!/[\s/>]/.test(xml[k]))k++;
     const tag=xml.slice(i+1,k),local=tag.split(':').at(-1);
     while(k<xml.length&&xml[k]!=='>'){
       if(xml[k]==='"'||xml[k]==="'"){
         const next=xml.indexOf(xml[k],k+1);check(next>k);k=next;
       }
       k++;
     }
     check(k<xml.length);
     if(local==='bookmarkStart'||local==='bookmarkEnd'){
       const dest=local==='bookmarkStart'?open:close;
       dest.push({a:i,b:k+1,tag,single:xml[k-1]==='/'});
     }
     i=k+1;
   }
   return {open,close};
 }
 function patch(xml,ops,baseId,counts){
   const {open,close}=ranges(xml);
   check(open.length===counts.open&&close.length===counts.close);
   check(Number.isSafeInteger(baseId)&&baseId>=0&&baseId+ops.length<2147483647);
   const changes=new Map(),used=new Set(),inserted=[];
   function push(at,text,front=false){
     const atPos=changes.get(at)||'';
     changes.set(at,front?text+atPos:atPos+text);
   }
   for(const [i,{name,target}] of ops.entries()){
     check(X.safeName(name)&&!used.has(X.fold(name)));used.add(X.fold(name));
     const a=open[target.start.ix],b=close[target.stop.ix];
     check(a?.single&&b?.single&&a.tag==='w:bookmarkStart'&&b.tag==='w:bookmarkEnd'&&a.b<b.a);
     const id=baseId+i;
     const start='<w:bookmarkStart w:id="'+id+'" w:name="'+name+'"/>';
     const stop='<w:bookmarkEnd w:id="'+id+'"/>';
     push(a.b,start);push(b.a,stop,true);
     inserted.push({id,name,start,stop});
   }
   const out=[],records=[];
   let previous=0,shift=0;
   for(const [at,text] of [...changes].sort((a,b)=>a[0]-b[0])){
     out.push(xml.slice(previous,at),text);
     records.push({at:at+shift,text});
     shift+=text.length;previous=at;
   }
   out.push(xml.slice(previous));
   return {xml:out.join(''),records,inserted};
 }
 function strip(xml,records){
   let from=0;
   const out=[];
   for(const {at,text} of records){
     check(at>=from&&xml.startsWith(text,at));
     out.push(xml.slice(from,at));from=at+text.length;
   }
   return out.join('')+xml.slice(from);
 }
 return {ranges,patch,strip};
})();
if(typeof module!=='undefined')module.exports=AliasXML;
