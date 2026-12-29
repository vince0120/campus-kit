'use strict';
// Work on stored field results. Never evaluate a Word instruction.
const Xref=(()=>{
 const limit=(v,k='limit')=>{if(!v)throw Error(k);};
 const trim=v=>String(v??'').replace(/[\t\n\r \u00a0\u3000]+/g,' ').trim();
 const fold=s=>trim(s).toLowerCase();
 const norm=s=>fold(String(s??'').normalize('NFKC'));
 const safeName=s=>typeof s==='string'&&/^(?:[a-z][a-z0-9_]{0,39}|_Ref\d{1,36})$/i.test(s);
 const canLink=s=>!!s&&s.length<=255&&!/[\u0000-\u001f\s"{}\\]/.test(s);
 const errorText=/\bError\s*[!！:：]\s*(?:Reference\s+source\s+not\s+found|Bookmark\s+not\s+defined)\.?|(?:错误|錯誤)\s*[!！:：]\s*(?:(?:未找到|找不到|未能找到|沒有找到|没有找到)(?:引用源|引用來源|引用来源|參照來源)|(?:尚未|未|没有)定[义義](?:书签|書籤)|(?:书签|書籤)(?:尚未|未)定[义義])[。.]?/gi;
 const hasError=s=>{errorText.lastIndex=0;return errorText.test(s);};
 function tokens(code){
   const out=[];
   const scan=String(code).trim();
   let i=0;
   while(i<scan.length){
     if(/\s/.test(scan[i])){i++;continue;}
     let value='';
     if(scan[i]==='"'){
       i++;
       while(i<scan.length&&scan[i]!=='"'){
         if(scan[i]==='\\'&&scan[i+1]==='"')i++;
         value+=scan[i++];
       }
       if(i===scan.length)return {parts:out,bad:true};
       i++;
     }else if(scan[i]==='\\'){
       value+=scan[i++];
       if(i<scan.length)value+=scan[i++];
     }else{
       while(i<scan.length&&!/[\s"\\]/.test(scan[i]))value+=scan[i++];
     }
     out.push(value);
     if(out.length>256)return {parts:out,bad:true};
   }
   return {parts:out,bad:false};
 }
 function instruction(code){
   const {parts,bad}=tokens(code),kind=(parts[0]||'').toUpperCase();
   if(!kind)return {kind:'FIELD',bad:true};
   if(kind==='HYPERLINK'){
     const i=parts.findIndex((s,i)=>i&&s.toLowerCase()==='\\l');
     if(i<0)return {kind,ignore:true};
     // A fragment on a different file or web URL is not a local target.
     for(let j=1;j<parts.length;j++){
       const arg=parts[j].toLowerCase();
       if(['\\l','\\o','\\t'].includes(arg))j++;
       else if(arg&&arg[0]!=='\\')return {kind,ignore:true};
     }
     const name=parts[i+1]||'';
     return {kind,name,bad:bad||!canLink(name),local:true};
   }
   if(['ASK','SET'].includes(kind))return {kind,name:parts[1]||'',variable:true,bad};
   if(!['REF','NOTEREF','PAGEREF'].includes(kind))return {kind,ignore:true};
   const name=parts[1]||'';
   let plain=kind==='REF';
   for(let i=2;i<parts.length;i++){
     const flag=parts[i].toLowerCase();
     if(flag==='\\h')continue;
     if(flag==='\\*'&&/^(?:mergeformat|charformat)$/i.test(parts[i+1])){i++;continue;}
     plain=false;
   }
   return {kind,name,plain,local:true,bad:bad||!canLink(name)};
 }
 // The stream also handles complex fields that span several paragraphs.
 // Offsets are measured on visible text, independent of XML run boundaries.
 function story(info={}){
   const stack=[],starts=[],ends=[],fields=[],variables=[],issues=[],paragraphs=[],words=[];
   let length=0,fieldCount=0,current=null,hidden=0,rawFields=0,order=0;
   function row(){
     return {p:current?.i??paragraphs.length,offset:length};
   }
   function issue(reason,pos=row()){
     if(issues.length<1800)issues.push({...pos,reason});
   }
   function put(s){
     if(!s)return;
     length+=s.length;limit(length<=8000000);
     words.push(s);
   }
   function openParagraph(style){
     if(paragraphs.length)put('\n');
     current={i:paragraphs.length,start:length,style:style||'',end:length};
     paragraphs.push(current);
     limit(paragraphs.length<=90000);
   }
   function closeParagraph(){
     if(current)current.end=length;
     current=null;
   }
   function begin(type,props={}){
     limit(stack.length<100);
     if(type!=='anchor')fieldCount++;
     const parent=stack.at(-1);
     if(parent&&parent.phase==='code')parent.computed=true;
     stack.push({...row(),type,code:'',phase:type==='complex'?'code':'result',
       from:length,nested:!!hidden,ancestor:stack.some(x=>/^\s*TOC\b/i.test(x.code)),...props});
     if(type==='complex')hidden++;
   }
   function separate(){
     const f=stack.at(-1);
     if(!f||f.phase!=='code'){issue('separator');return;}
     f.phase='result';f.from=length;hidden--;
   }
   function instr(s){
     const f=stack.at(-1);
     if(!f||f.phase!=='code'){
       if(trim(s))issue('code');
       return;
     }
     if(f.code.length+s.length<=12288)f.code+=s;
     else f.long=true;
   }
   function complete(f,unclosed){
     if(f.phase==='code')hidden--;
     const spec=f.type==='anchor'?{kind:'LINK',name:f.name,local:true,bad:!canLink(f.name)}:instruction(f.code);
     if(unclosed)issue('unclosed',f);
     if(spec.variable&&canLink(spec.name))variables.push(spec.name);
     if(spec.bad&&!spec.local&&!unclosed)issue('empty',f);
     if(!spec.local)return;
     rawFields++;
     let reason='';
     if(unclosed||spec.bad||f.long)reason='syntax';
     else if(f.computed||f.nested)reason='computed';
     const a=f.phase==='code'?f.offset:f.from;
     fields.push({p:f.p,at:f.offset,from:a,to:length,kind:spec.kind,name:spec.name,plain:!!spec.plain,
       toc:f.ancestor,locked:!!f.locked,dirty:!!f.dirty,reason,format:f.type,hasResult:f.phase!=='code'});
     limit(fields.length<=45000);
   }
   function end(type){
     // An unmatched end cannot close an unrelated outer hyperlink.
     const i=stack.findLastIndex(f=>f.type===type);
     if(i<0){issue('end');return;}
     while(stack.length-1>i)complete(stack.pop(),true);
     complete(stack.pop(),false);
   }
   function startMark(props){starts.push({...row(),order:order++,field:!!stack.length,refs:rawFields,...props});limit(starts.length<=55000);}
   function endMark(props){ends.push({...row(),order:order++,field:!!stack.length,refs:rawFields,...props});limit(ends.length<=55000);}
   function finish(){
     closeParagraph();
     while(stack.length)complete(stack.pop(),true);
     const text=words.join('');
     // Non-field text may still contain an error after a reference was
     // flattened to plain text. Suppress duplicates inside known results.
     fields.sort((x,y)=>x.from-y.from||y.to-x.to);
     let i=0,covered=0;
     const literal=[];
     errorText.lastIndex=0;
     for(const m of text.matchAll(errorText)){
       while(fields[i]&&fields[i].from<=m.index)covered=Math.max(covered,fields[i++].to);
       if(covered>=m.index+m[0].length)continue;
       const p=locate(paragraphs,m.index);
       literal.push({p,at:m.index,from:m.index,to:m.index+m[0].length,kind:'TEXT',name:'',reason:'literal'});
       limit(literal.length<=8000);
     }
     return {...info,text,paragraphs,starts,ends,variables,issues,fieldCount,rawFields,items:fields.concat(literal)};
   }
   return {put,openParagraph,closeParagraph,begin,instr,separate,end,startMark,endMark,finish};
 }
 function locate(paras,offset){
   let lo=0,hi=paras.length;
   while(lo<hi){
     const mid=(lo+hi)>>1;
     if(paras[mid].start<=offset)lo=mid+1;else hi=mid;
   }
   return Math.max(0,lo-1);
 }
 function excerpt(s,offset,max=146){
   const a=Math.max(0,Math.min(s.length-max,offset-Math.floor(max/3))),b=Math.min(s.length,a+max);
   return (a>0?'…':'')+trim(s.slice(a,b))+(b<s.length?'…':'');
 }
 function context(st,p,offset){
   const i=st.paragraphs[p]??st.paragraphs.at(-1);
   if(!i)return '';
   return excerpt(st.text.slice(i.start,i.end),Math.max(0,offset-i.start));
 }
 function push(map,k,v){
   if(!map.has(k))map.set(k,[]);
   map.get(k).push(v);
 }
 function position(st,p){return Math.max(0,Math.min(p,st.paragraphs.length-1));}
 function analyze(stories){
   const marks=[],names=new Map(),variables=new Set(),issues=[],refs=[],groups=new Map();
   let fields=0,paras=0;
   for(const [part,st] of stories.entries()){
     fields+=st.fieldCount;paras+=st.paragraphs.length;
     st.variables.forEach(v=>variables.add(fold(v)));
     const ids=new Map(),pairs=new Map();
     const warn=(r,reason=r.reason)=>issues.push({part,p:position(st,r.p),reason,snippet:context(st,r.p,r.offset)});
     st.issues.forEach(r=>warn(r));
     for(const v of st.starts)push(ids,v.id,v);
     for(const v of st.ends)push(pairs,v.id,v);
     for(const v of st.ends)if(!ids.has(v.id))warn(v,'orphan');
     for(const s of st.starts){
       const end=pairs.get(s.id)?.[0],name=s.name??'',key=fold(name);
       const valid=/^-?\d+$/.test(s.id)&&canLink(name)&&end&&end.offset>=s.offset&&end.order>s.order&&
         ids.get(s.id).length===1&&pairs.get(s.id).length===1;
       if(!valid)warn(s,'pair');
       const n=valid?end.offset-s.offset:0;
       const p=position(st,s.p);
       const text=valid?trim(st.text.slice(s.offset,Math.min(end.offset,s.offset+480))):'';
       const para=st.paragraphs[p],before=para&&s.offset-para.start<=146?st.text.slice(para.start,s.offset):'';
       const m={index:marks.length,part,p,name,key,text,before,n,id:s.id,valid:!!valid,
         single:!!valid&&s.p===end.p,snippet:context(st,p,s.offset),start:s,stop:end};
       marks.push(m);
       if(key)push(names,key,m);
     }
     limit(marks.length<=70000&&issues.length<=35000);
   }
   for(const a of names.values())for(const m of a)m.unique=a.length===1;
   for(const [part,st] of stories.entries()){
     for(const f of st.items){
       const key=fold(f.name),found=names.get(key)||[];
       const target=found.length===1?found[0]:null;
       const stored=trim(st.text.slice(f.from,Math.min(f.to,f.from+480)));
       const p=position(st,f.p);
       const snippet=context(st,p,f.at);
       const cachedError=hasError(stored);
       const plain=f.plain&&!f.locked&&target?.single&&target.n<=420&&
        f.to-f.from<=420&&stored&&target.text&&
        !/[\uFFFC\n]/.test(st.text.slice(f.from,f.to));
       let reason=f.reason,level=1;
       if(!reason){
         if((f.kind==='LINK'||f.kind==='HYPERLINK')&&!found.length&&/^_(?:top|self|blank|parent)$/i.test(key))reason='special';
         else if(variables.has(key))reason='variable';
         else if(!found.length){reason='missing';level=0;}
         else if(found.length>1)reason='duplicate';
         else if(!target.valid)reason='pair';
         else if(cachedError)reason='error';
         else if(f.locked)reason='locked';
         else if(f.dirty||f.kind!=='LINK'&&(!stored||!f.hasResult))reason='refresh';
         else if(plain&&norm(stored)!==norm(target.text))reason='changed';
         else if(f.kind==='REF'&&!target.text&&f.plain)reason='emptyTarget';
         else {reason='exists';level=2;}
       }
       const ref={...f,key,part,p,target,stored,cachedError,snippet,reason,level,index:refs.length};
       refs.push(ref);
       if(key)push(groups,key,ref);
       limit(refs.length<=50000);
     }
   }
   const counts=[0,0,0];
   for(const ref of refs)counts[ref.level]++;
   return {stories,marks,names,variables,issues,refs,groups,fields,paras,counts};
 }
 function signature(m){
   if(!m||!m.valid||!m.text||!m.single||m.n>420||m.start.refs!==m.stop.refs)return '';
   // Compare a caption across versions even when its ordinal changed.
   // Preserve other numbers, units and all words that distinguish captions.
   const clean=v=>norm(v).replace(/^(fig(?:ure)?\.?|table|eq(?:uation)?\.?|图|圖|表|式|公式)\s*[（(]?(?:[a-z][.-]?)?\d+(?:[.－—-]\d+)*[）)]?(?=$|[\s.:：、,，—\-]|[\u3400-\u9fff])/i,'$1 #')
     .replace(/\s+/g,'');
   const line=clean(m.snippet);
   if(line.length<6||line.includes('…')||/^(?:fig(?:ure)?\.?|table|eq(?:uation)?\.?|图|圖|表|式|公式)#[.:：、,，—-]*$/i.test(line))return '';
   // Two different bookmarked ranges in one caption are not equivalent.
   const span=clean(m.text),prefix=clean(m.before);
   const label=/^(?:fig(?:ure)?\.?|table|eq(?:uation)?\.?|图|圖|表|式|公式)\(?(?:[a-z][.-]?)?$/i.test(prefix);
   const role=label&&/^\d+(?:[.-]\d+)*$/.test(span)?'number':span;
   return JSON.stringify([line,prefix,role]);
 }
 function eligible(book){
   return book.marks.filter(m=>m.part===0&&m.valid&&m.unique&&m.single&&m.n>0&&m.n<=420&&
     m.text&&!m.text.includes('\uFFFC')&&!hasError(m.text)&&m.start.direct&&m.stop.direct&&
     m.start.allowed&&m.stop.allowed&&!/^_(?:toc|goback|hlt|mail|pid)/i.test(m.name)&&
     // Never point a field at a range containing another reference. A
     // sequence number such as SEQ Table can still sit inside a caption.
     !book.variables.has(m.key)&&!m.start.field&&!m.stop.field&&m.start.refs===m.stop.refs);
 }
 function proposal(book,previous){
   const choices=eligible(book),bySignature=new Map(),byName=new Map();
   for(const m of choices){
     const sig=signature(m);
     if(sig)push(bySignature,sig,m);
     byName.set(m.key,m);
   }
   const links=new Map(),priorRanges=new Map();
   for(const m of previous?.marks||[]){
     const sig=signature(m);
     if(!sig)continue;
     // Two names may surround the exact same range, e.g. a contents
     // bookmark and a cross-reference bookmark on the same heading.
     if(!priorRanges.has(sig))priorRanges.set(sig,new Set());
     priorRanges.get(sig).add([m.part,m.p,m.start.offset,m.stop.offset].join('/'));
   }
   for(const [key,rows] of book.groups){
     if(!rows.some(f=>f.reason==='missing'))continue;
     const before=previous?.names.get(key)||[];
     const old=before.length===1&&before[0].valid?before[0]:null;
     const sig=signature(old),ambiguous=priorRanges.get(sig)?.size>1;
     const match=sig&&!ambiguous?bySignature.get(sig)||[]:[];
     const name=rows[0].name;
     const allowed=safeName(name)&&!book.names.has(key)&&!book.variables.has(key)&&
       rows.every(x=>x.reason==='missing'&&!x.toc&&!x.locked&&x.name===name&&['PAGEREF','REF','LINK','HYPERLINK'].includes(x.kind));
     links.set(key,{key,name,old,count:rows.length,allowed,match,ambiguous});
   }
   return {links,choices,byName};
 }
 function plan(book,prior,selections,unavailable=false){
   limit(!unavailable,'readonly');
   limit(selections instanceof Map&&selections.size>0&&selections.size<=500,'choose');
   const possible=proposal(book,prior);
   const add=[];
   for(const [key,value] of selections){
     const group=possible.links.get(key),target=possible.byName.get(value);
     limit(group?.allowed&&target?.valid,'choose');
     add.push({name:group.name,key,count:group.count,target});
   }
   return add;
 }
 function quote(v){
   let s=String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ');
   if(/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(s))s="'"+s;
   return '"'+s.replaceAll('"','""')+'"';
 }
 function csv(rows){
   return '\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
 }
 return {limit,trim,fold,norm,canLink,safeName,instruction,hasError,story,analyze,signature,eligible,proposal,plan,csv,context};
})();
if(typeof module!=='undefined')module.exports=Xref;
