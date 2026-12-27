'use strict';
// All operations use the original timeline and whole milliseconds. A saved
// project never contains a media reference, and a point sheet contains no text.
const CueTiming=(()=>{
 const MAX=3600000000, LIMIT=30000;
 const integer=Number.isSafeInteger;
 const stamp=n=>integer(n)&&n>=0&&n<MAX;
 const validIndex=(i,doc)=>integer(i)&&i>=0&&i<doc.cues.length;
 function fail(code,line=0){throw Object.assign(new Error(code),{code,line});}
 const pad=(n,l=2)=>String(n).padStart(l,'0');
 function clock(ms,full=false,sep='.'){
   const n=Math.abs(ms),s=Math.floor(n/1000);
   return (ms<0?'−':'')+(full||s>=3600?pad(Math.floor(s/3600))+':':'')+
     pad(Math.floor(s/60)%60)+':'+pad(s%60)+sep+pad(n%1000,3);
 }
 function time(s,line=0){
   // Accept manual seconds, mm:ss or hh:mm:ss. A colon always starts
   // a two-digit field. No locale-dependent conversion or float rounding.
   const m=/^(?:(?:(\d{1,3}):)?(\d{1,2}):)?(\d{1,7})(?:[.,](\d{1,3}))?$/.exec(String(s).trim());
   if(!m||m[2]&&(m[3].length!==2||+m[3]>59||+m[2]>59))fail('time',line);
   const n=((+(m[1]||0)*60+Number(m[2]||0))*60+Number(m[3]))*1000+Number((m[4]||'').padEnd(3,'0'));
   if(!stamp(n))fail('time',line);
   return n;
 }
 const inline=/<((?:\d{2,3}:)?\d{2}:\d{2}\.\d{3})>/g;
 function plain(text){
   return text.replace(inline,'').replace(/<\/?(?:i|b|u|c|v|ruby|rt|lang|font)(?:[ .][^<>]*)?>/gi,'')
    .replace(/&(amp|lt|gt|nbsp|quot|apos|lrm|rlm);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',nbsp:' ',quot:'"',apos:"'",lrm:'\u200e',rlm:'\u200f'}[k]));
 }
 function parse(input){
   if(typeof input!=='string'||input.length>3000000)fail('size');
   if(/[\0\ufffd]/.test(input))fail('encoding');
   const raw=input.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/^\n+|\n+$/g,'');
   const isVtt=/^WEBVTT(?:[ \t\n]|$)/.test(raw);
   const fmt=isVtt?'vtt':'srt',blocks=[],cues=[];
   let cursor=0;
   const lines=raw.split('\n');
   while(cursor<lines.length){
     if(!lines[cursor].trim()){cursor++;continue;}
     const start=cursor,ln=start+1;
     while(cursor<lines.length&&lines[cursor].trim())cursor++;
     const block=lines.slice(start,cursor),first=block[0],value=block.join('\n');
     if(isVtt&&(start===0||/^(?:NOTE(?: |$|\t)|STYLE$|REGION$)/.test(first))){
       if(value.includes('-->'))fail('separator',ln);
       if(/^\s*X-TIMESTAMP-MAP\s*=/mi.test(value))fail('stream',ln);
       blocks.push(value);
       continue;
     }
     const p=first.includes('-->')?0:1;
     const m=/^[ \t]*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*-->\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)([ \t]+.*)?$/.exec(block[p]||'');
     if(!m)fail('syntax',ln);
     const a=time(m[1],ln+p),b=time(m[2],ln+p),label=p?first:'',tail=m[3]||'';
     const text=block.slice(p+1).join('\n');
     if(!text.trim()||text.length>12000)fail('caption',ln);
     if(text.includes('-->')||tail.includes('-->'))fail('separator',ln);
     if(a>=b||cues.length&&a<cues.at(-1).a)fail('order',ln);
     const marks=[];
     if(isVtt)for(const mt of text.matchAll(inline)){
       const t=time(mt[1],ln+p+1);
       if(t<=(marks.at(-1)??a)||t>=b)fail('word',ln);
       marks.push(t);
     }
     const title=plain(text);
     blocks.push(cues.length);
     cues.push({label,a,b,tail,text,title,marks});
     if(cues.length>LIMIT)fail('size');
   }
   if(!cues.length)fail('empty');
   return {fmt,blocks,cues,raw};
 }
 function check(doc,points,omit){
   if(!Array.isArray(points)||!Array.isArray(omit)||points.length+omit.length>doc.cues.length)fail('points');
   const seen=new Set();
   const visit=i=>{if(!validIndex(i,doc)||seen.has(i))fail('points');seen.add(i);};
   for(const i of omit)visit(i);
   for(const p of points){
     if(!p||!stamp(p.t)||typeof p.cut!=='boolean'||p.cut&&p.i===0)fail('points');
     visit(p.i);
   }
   return {points:points.map(({i,t,cut})=>({i,t,cut})).sort((a,b)=>a.i-b.i),omit:omit.slice().sort((a,b)=>a-b)};
 }
 // Interpolate between two pins with one final round-half-up. Ratios can
 // exceed Number's exact-integer range even when all timestamps are valid.
 function interpolate(x,left,right){
   const dx=BigInt(x-left.a),dt=BigInt(right.t-left.t),span=BigInt(right.a-left.a);
   return left.t+Number((2n*dx*dt+span)/(2n*span));
 }
 function mapper(pins){
   return x=>{
     if(!pins.length)return x;
     if(x<=pins[0].a)return x+pins[0].t-pins[0].a;
     if(x>=pins.at(-1).a)return x+pins.at(-1).t-pins.at(-1).a;
     let l=0,r=pins.length-1;
     while(l+1<r){
       const mid=(l+r)>>1;
       if(pins[mid].a<=x)l=mid;else r=mid;
     }
     return interpolate(x,pins[l],pins[r]);
   };
 }
 function align(doc,state,duration=null){
   const {points,omit}=check(doc,state.points,state.omit),skipped=new Set(omit);
   const sections=[{first:0,pins:[]}];
   const set=new Map(),warnPins=new Set();
   for(const p of points){
     const a=doc.cues[p.i].a;
     if(p.cut)sections.push({first:p.i,pins:[]});
     const pins=sections.at(-1).pins,q=pins.at(-1);
     if(q&&(q.a>=a||q.t>=p.t))fail('sequence',p.i+1);
     if(q&&10*Math.abs((p.t-q.t)-(a-q.a))>a-q.a)warnPins.add(p.i);
     pins.push({...p,a});set.set(p.i,p);
   }
   for(const s of sections)s.map=mapper(s.pins);
   const rows=[];
   let prior=null,lastEnd=null,sec=0,errors=0,warnings=0;
   doc.cues.forEach((cue,i)=>{
     if(i===sections[sec+1]?.first)sec++;
     const map=sections[sec].map,a=map(cue.a),b=map(cue.b);
     const row={i,a,b,sec,shift:a-cue.a,pin:set.get(i),skip:skipped.has(i),errors:[],warnings:[],marks:cue.marks.map(map)};
     rows.push(row);
     if(row.skip)return;
     if(!stamp(a)||!stamp(b)||a>=b)row.errors.push('range');
     if(row.marks.some((v,j,all)=>v<=(all[j-1]??a)||v>=b))row.errors.push('collapse');
     if(prior&&prior.a>a)row.errors.push('back');
     if(lastEnd&&lastEnd.b>a)row.warnings.push('overlap');
     if(warnPins.has(i))row.warnings.push('speed');
     if(integer(duration)&&b>duration)row.warnings.push('past');
     if(!lastEnd||lastEnd.b<b)lastEnd=row;
     prior=row;
     if(row.errors.length)errors++;
     if(row.warnings.length)warnings++;
   });
   return {rows,sections,errors,warnings,kept:rows.length-omit.length};
 }

 function write(doc,result,fmt=doc.fmt){
   if(!['vtt','srt'].includes(fmt)||result.errors||!result.kept||result.rows.length!==doc.cues.length)fail('unsafe');
   const same=fmt===doc.fmt,vt=fmt==='vtt',parts=[];
   if(vt&&!same)parts.push('WEBVTT');
   let k=0;
   for(const key of doc.blocks){
     if(typeof key==='string'){
       if(same)parts.push(key);
       continue;
     }
     const cue=doc.cues[key],r=result.rows[key];
     if(r.skip)continue;
     k++;
     const ts=t=>clock(t,true,vt?'.':',');
     const id=!vt&&(!same||/^\d+$/.test(cue.label))?String(k):same?cue.label:'';
     const run=(id?id+'\n':'')+ts(r.a)+' --> '+ts(r.b)+(same?cue.tail:'')+'\n';
     let text=cue.text;
     if(same&&vt){
       let j=0;text=cue.text.replace(inline,()=>'<'+ts(r.marks[j++])+'>');
     }else if(!same){
       text=cue.title.split('\n').filter(l=>l.trim()).join('\n');
       if(!text.trim()||text.includes('-->'))fail('convert',key+1);
       if(vt)text=text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
     }
     parts.push(run+text);
   }
   const resultText=(parts.join('\n\n')+'\n').replace(/\n/g,'\r\n');
   if(resultText.length>3000000)fail('size');
   return resultText;
 }
 const magic='CampusKit Caption Sync 1';
 function project(doc,state,focus){
   if(!validIndex(focus,doc))fail('file');
   align(doc,state);
   return JSON.stringify({format:magic,source:doc.raw,...check(doc,state.points,state.omit),focus});
 }
 function restore(data){
   if(typeof data!=='string'||data.length>21000000)fail('size');
   let obj;
   try{obj=JSON.parse(data);}catch{fail('file');}
   if(!obj||obj.format!==magic)fail('file');
   const doc=parse(obj.source),state=check(doc,obj.points,obj.omit);
   if(!validIndex(obj.focus,doc))fail('file');
   align(doc,state);
   return {doc,state,focus:obj.focus};
 }
 function sheet(doc,state){
   const {points,omit}=check(doc,state.points,state.omit);
   const lines=points.map(p=>[p.i+1,clock(doc.cues[p.i].a),clock(p.t),p.cut?'cut':'pin']);
   for(const i of omit)lines.push([i+1,clock(doc.cues[i].a),'-','skip']);
   return ['# cue\toriginal\ttarget\tmode',...lines.sort((a,b)=>a[0]-b[0]).map(l=>l.join('\t'))].join('\n');
 }
 function readSheet(doc,value){
   if(typeof value!=='string'||value.length>2500000)fail('size');
   const points=[],omit=[];
   for(const [j,line] of value.replace(/^\ufeff/,'').split(/\r\n?|\n/).entries()){
     if(!line.trim()||line.trim().startsWith('#'))continue;
     const [n,from,to,mode,...more]=line.trim().split(/\s+/);
     const i=Number(n)-1;
     if(!/^\d{1,5}$/.test(n)||!validIndex(i,doc)||more.length||!['pin','cut','skip'].includes(mode))fail('sheet',j+1);
     if(time(from,j+1)!==doc.cues[i].a)fail('match',j+1);
     if(mode==='skip'){
       if(to!=='-')fail('sheet',j+1);
       omit.push(i);
     }else points.push({i,t:time(to,j+1),cut:mode==='cut'});
     if(points.length+omit.length>doc.cues.length)fail('points');
   }
   if(!points.length&&!omit.length)fail('sheet');
   const state=check(doc,points,omit);
   align(doc,state);
   return state;
 }
 function audit(doc,result){
   const header='cue,start_ms,end_ms,adjusted_start_ms,adjusted_end_ms,shift_ms,section,action,review';
   const lines=result.rows.map((r,i)=>{
     const c=doc.cues[i];
     return [i+1,c.a,c.b,r.skip?'':r.a,r.skip?'':r.b,r.skip?'':r.shift,r.sec+1,
      r.skip?'skip':r.pin?.cut?'cut':r.pin?'pin':'map',[...r.errors,...r.warnings].join('|')].join(',');
   });
   return [header,...lines].join('\r\n');
 }
 function at(rows){
   // A binary search also works for a preview containing overlapping cues.
   // An interval tree stores the furthest end in each subtree.
   const list=rows.filter(r=>!r.skip&&!r.errors?.length).sort((a,b)=>a.a-b.a);
   let size=1;
   while(size<list.length)size*=2;
   const tree=new Float64Array(size*2);
   list.forEach((r,j)=>tree[size+j]=r.b);
   for(let j=size-1;j>0;j--)tree[j]=Math.max(tree[j*2],tree[j*2+1]);
   return t=>{
     const found=[];
     function visit(k,l,r){
       if(found.length>=3||l>=list.length||tree[k]<=t||list[l].a>t)return;
       if(l+1===r){found.push(list[l].i??l);return;}
       const mid=(l+r)>>1;
       visit(2*k,l,mid);visit(2*k+1,mid,r);
     }
     visit(1,0,size);return found;
   };
 }
 return {clock,time,parse,check,align,write,project,restore,sheet,readSheet,audit,at};
})();
if(typeof module!=='undefined')module.exports=CueTiming;
