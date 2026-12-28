'use strict';
// Every original cue belongs to exactly one study group. Time in this
// module is always integer milliseconds. Text stays on the local device.
const Parallel=(()=>{
 const T=typeof module==='undefined'?CueTiming:require('../sync/timing.js');
 const LIMIT=6000,MAX=3600000000;
 const check=(ok,code='invalid')=>{if(!ok)throw Error(code);};
 const clean=s=>s.replace(/\s+/g,' ').trim().normalize('NFC');
 const clock=T.clock;
 const ts=(t,fmt='srt')=>clock(t,true,fmt==='srt'?',':'.');
 function parse(src){
   check(typeof src==='string'&&src.length<=2600000,'size');
   const raw=src.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').trim();
   const blocks=raw.split(/\n(?:[ \t]*\n)+/),fixes=[];
   const times=[],empty=new Set();
   // A specific recoverable error occurs even in published academic SRTs.
   // Keep the text in order. Changes must be confirmed before exporting.
   for(let i=0;i<blocks.length;i++){
     const lines=blocks[i].split('\n');
     if(/^WEBVTT(?:\s|$)/.test(raw)&&(!i||/^(?:NOTE(?: |$|\t)|STYLE$|REGION$)/.test(lines[0])))continue;
     const k=lines[0].includes('-->')?0:1;
     const m=/^[ \t]*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*-->\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)([ \t]+.*)?$/.exec(lines[k]||'');
     check(m,'syntax');
     const a=T.time(m[1]),b=T.time(m[2]);
     check(!times.length||times.at(-1).a<=a,'order');
     if(!lines.slice(k+1).join('').trim()){
       // Retain the time slot. The strict parser expects a text line.
       empty.add(times.length);
       blocks[i]=lines.slice(0,k+1).join('\n')+'\n…';
     }
     times.push({a,b,k,block:i,tail:m[3]||''});
     check(times.length<=LIMIT,'size');
   }
   for(const [i,v] of times.entries()){
     if(v.b>v.a)continue;
     const end=Math.min(MAX-1,v.a+2000,times[i+1]?.a>v.a?times[i+1].a:MAX-1);
     check(end>v.a,'order');
     const lines=blocks[v.block].split('\n');
     lines[v.k]=ts(v.a,'vtt')+' --> '+ts(end,'vtt')+v.tail;
     blocks[v.block]=lines.join('\n');
     fixes.push({i,a:v.a,b:v.b,end});
   }
   const doc=T.parse(blocks.join('\n\n'));
   check(doc.cues.length===times.length,'syntax');
   const cues=doc.cues.map(({a,b,title,label},i)=>{
     const text=empty.has(i)?'':clean(title);
     check(text.length<=4000,'text');
     return {a,b,text,i,label};
   });
   return {raw,fmt:doc.fmt,cues,fixes};
 }
 function corrected(doc,edits={},texts={}){
   const result=doc.cues.slice();
   for(const [key,end] of Object.entries(edits)){
     const i=Number(key),cue=result[i];
     check(Number.isInteger(i)&&String(i)===key&&cue&&Number.isInteger(end)&&end>cue.a&&end<MAX,'time');
     result[i]={...cue,b:end};
   }
   let budget=0;
   for(const [key,s] of Object.entries(texts)){
     const i=Number(key),cue=result[i];
     check(Number.isInteger(i)&&String(i)===key&&cue&&typeof s==='string'&&clean(s)&&s.length<=4000&&!/[\0\ufffd]/.test(s),'text');
     check((budget+=s.length)<=2600000,'size');
     result[i]={...cue,text:clean(s)};
   }
   return result;
 }
 function clockMap(left,right,settings={}){
   const {shift=0,pins=[]}=settings;
   check(Number.isInteger(shift)&&Math.abs(shift)<=3600000&&Array.isArray(pins)&&pins.length<=20,'points');
   const args=pins.map(pair=>{
     check(Array.isArray(pair)&&pair.length===2&&pair.every(Number.isInteger),'points');
     const [i,k]=pair;
     check(left[i]&&right[k],'points');
     return {a:right[k].a,t:left[i].a};
   }).sort((x,y)=>x.a-y.a);
   for(let i=1;i<args.length;i++){
     const dt=args[i].t-args[i-1].t,da=args[i].a-args[i-1].a;
     check(dt>0&&da>0&&dt/da>=.5&&dt/da<=2,'sequence');
   }
   const convert=ms=>{
     if(!args.length)return ms+shift;
     const k=args.findIndex(x=>x.a>=ms);
     if(k<=0){
       const p=k<0?args.at(-1):args[0];
       return ms+(p.t-p.a)+shift;
     }
     const p=args[k-1],q=args[k];
     const dx=BigInt(ms-p.a),dt=BigInt(q.t-p.t),da=BigInt(q.a-p.a);
     return p.t+Number((2n*dx*dt+da)/(2n*da))+shift;
   };
   return right.map(c=>{
     const a=convert(c.a),b=convert(c.b);
     check(b>a&&a>=0&&b<MAX,'range');
     return {...c,a,b};
   });
 }
 const terminal=/[.？！。!?\u0964…]["'”’»』」】)\]]*$/u;
 const stops=s=>terminal.test(s)&&!/(?:\b(?:Dr|Mr|Ms|Mrs|Prof|Fig|vs|i\.e|e\.g|etc|[A-Z])\.)$/i.test(s);
 function lower(list,time){
   let i=0,j=list.length;
   while(i<j){
     const k=(i+j)>>1;
     if(list[k].a<time)i=k+1;else j=k;
   }
   return i;
 }
 function estimate(left,right){
   // Vote using independent cue starts and ends in a ±60 second window.
   // It is an optional hypothesis, never applied on load. Keep ties visible.
   const bins=new Float64Array(1201),offsets=[];
   const n=Math.max(1,Math.ceil(right.length/700)),limited=left.length>2500;
   const index=(list,key)=>list.map(c=>({a:c[key],stop:stops(c.text)})).sort((u,v)=>u.a-v.a);
   let votes=0;
   for(const key of ['a','b']){
     const a=index(left,key),b=index(right,key);
     for(let i=0;i<b.length;i+=n){
       const y=b[i],lo=lower(a,y.a-60000),hi=lower(a,y.a+60001);
       if(hi-lo>180&&limited)continue;
       for(let j=lo;j<hi;j++){
         const v=a[j].a-y.a;
         const weight=key==='b'&&a[j].stop&&y.stop?2.5:1;
         const k=600+Math.round(v/100);
         bins[k]+=weight;votes++;
         (offsets[k]??=[]).push(v);
       }
     }
   }
   if(!votes)return null;
   const ranked=Array.from(bins,(_,k)=>({k,score:bins[k]+.62*((bins[k-1]||0)+(bins[k+1]||0))+.22*((bins[k-2]||0)+(bins[k+2]||0))})).sort((a,b)=>b.score-a.score||Math.abs(a.k-600)-Math.abs(b.k-600));
   const best=ranked[0],alt=ranked.find(b=>Math.abs(b.k-best.k)>8);
   const close=[-1,0,1].flatMap(d=>offsets[best.k+d]||[]).sort((a,b)=>a-b);
   const ms=close[Math.floor(close.length/2)];
   if(!Number.isInteger(ms))return null;
   const clear=left.length>=4&&right.length>=4&&best.score>=7&&best.score>(alt?.score||0)*1.35;
   return {ms,clear,usable:ms+right[0].a>=0&&ms+right.at(-1).b<MAX};
 }
 const unit=(i,j,k,l)=>({i,j,k,l});
 const key=u=>[u.i,u.j,u.k,u.l].join(':');
 function verify(units,n,m){
   let i=0,k=0;
   check(Array.isArray(units)&&units.length>0&&units.length<=n+m);
   for(const u of units){
     check(u&&u.i===i&&u.k===k&&Number.isInteger(u.j)&&Number.isInteger(u.l)&&
       u.j>=i&&u.l>=k&&u.j<=n&&u.l<=m&&(u.j>i||u.l>k));
     i=u.j;k=u.l;
   }
   check(i===n&&k===m);
   return units;
 }
 function ranges(cues){
   const ends=cues.map(c=>stops(c.text));
   const withStops=ends.filter(Boolean).length>=cues.length*.095;
   return cues.map((c,i)=>{
     const list=[];
     let b=c.b,inside=0;
     for(let j=i;j<Math.min(i+8,cues.length);j++){
       const item=cues[j];
       if(j>i){
         const gap=item.a-b;
         if(gap>1800||item.b-c.a>27000)break;
         inside+=(ends[j-1]?1:0)+Math.max(0,gap-360)*.001+.025;
       }
       b=Math.max(b,item.b);
       const end=ends[j]||j+1===cues.length||cues[j+1].a-b>660;
       list.push({a:c.a,b,startEnd:c.b,lastStart:item.a,end,inside,
         cuts:withStops&&!end ? 0.6 : 0,split:withStops,j:j+1});
     }
     return list;
   });
 }
 function score(a,b){
   const s=Math.max(a.a,b.a),e=Math.min(a.b,b.b),span=Math.max(a.b,b.b)-Math.min(a.a,b.a);
   if(e<=s||e-s<0.2*span)return -Infinity;
   // A stale cue near a gap should not be swallowed just to cover more text.
   if(Math.min(a.startEnd,b.startEnd)+140<s||Math.max(a.lastStart,b.lastStart)-140>e)return -Infinity;
   const start=Math.abs(a.a-b.a),end=Math.abs(a.b-b.b);
   if(start>2700||end>2700)return -Infinity;
   const d=(start+end)*0.00066+1.8*(1-(e-s)/span);
   const boundary=a.end&&b.end ? .58 : !a.split&&!b.split ? .24 : 0;
   return .82+(e-s)*.00038+boundary-d-a.inside-b.inside-a.cuts-b.cuts;
 }
 function align(left,right){
   const n=left.length,m=right.length;
   check(n&&m&&n<=LIMIT&&m<=LIMIT,'size');
   const A=ranges(left),B=ranges(right);
   // Maximum-weight non-crossing chain of interval pairs. Before row i,
   // publish only candidates ending by i. The prefix tree gives the best
   // predecessor ending by the next start on the other track.
   const tree=Array(m+2).fill(null),pending=Array.from({length:n+1},()=>new Map());
   function push(node){
     for(let p=node.u.l+1;p<tree.length;p+=p&-p){
       if(!tree[p]||tree[p].value<node.value)tree[p]=node;
     }
   }
   function best(k){
     let result=null;
     for(let p=k+1;p>0;p-=p&-p)if(tree[p]&&(!result||tree[p].value>result.value))result=tree[p];
     return result;
   }
   let pairs=0;
   for(let i=0;i<=n;i++){
     for(const node of pending[i].values())push(node);
     pending[i].clear();
     if(i===n)break;
     const lo=lower(right,left[i].a-2700),hi=lower(right,left[i].a+2701);
     check((pairs+=hi-lo)<=220000,'dense');
     for(let k=lo;k<hi;k++){
       const prior=best(k),base=prior?.value||0;
       for(const a of A[i]){
         for(const b of B[k]){
           if(b.b>a.b+2700)break;
           const rating=score(a,b);
           if(rating<=0)continue;
           const value=base+rating,slot=pending[a.j];
           if((slot.get(b.j)?.value??0)<value)slot.set(b.j,{value,u:unit(i,a.j,k,b.j),prior});
         }
       }
     }
   }
   const matches=[];
   for(let node=best(m);node;node=node.prior)matches.push(node.u);
   const units=[];
   let i=0,k=0;
   function skipped(j,l){
     while(i<j||k<l){
       if(i<j&&(k===l||left[i].a<=right[k].a)){units.push(unit(i,i+1,k,k));i++;}
       else{units.push(unit(i,i,k,k+1));k++;}
     }
   }
   for(const u of matches.reverse()){
     skipped(u.i,u.k);units.push(u);i=u.j;k=u.l;
   }
   skipped(n,m);
   return verify(units,n,m);
 }
 function lengthOf(s){
   return Math.max(1,Array.from(s.replace(/[^\p{L}\p{N}]/gu,'')).length);
 }
 function sentences(cues){
   const runs=[];
   let start=0,total=0,numbers=[];
   for(const [i,c] of cues.entries()){
     total+=lengthOf(c.text);
     numbers.push(...(c.text.normalize('NFKC').match(/\d+(?:\.\d+)?/g)||[]).slice(0,8));
     if(i+1===cues.length||i-start>=7||stops(c.text)){
       runs.push({start,end:i+1,len:total,nums:[...new Set(numbers)].slice(0,10)});
       start=i+1;total=0;numbers=[];
     }
   }
   return runs;
 }
 function byLength(left,right){
   // Alternative for different edits of the same lecture. No time feature.
   // Use punctuation to propose sentences, then allow 1:2 and 2:1 steps,
   // skips and modest differences in the number of visible characters.
   const a=sentences(left),b=sentences(right),n=a.length,m=b.length;
   check(n&&m&&n<=LIMIT&&m<=LIMIT,'size');
   const total=seq=>seq.reduce((s,v)=>s+v.len,0);
   const ratio=total(a)/total(b);
   const pos=(runs,i)=>i?runs[i-1].end:0;
   const stride=m+1,back=new Uint8Array((n+1)*stride);
   const cache=Array.from({length:3},()=>new Float64Array(stride).fill(Infinity));
   const band=n*m>1600000?Math.max(100,Math.ceil(m*.065)):m;
   const costs=(runs,i)=>{
     if(!i)return [];
     const t=runs[i-1],p=runs[i-2];
     return p?[null,t,{len:t.len+p.len,nums:t.nums.concat(p.nums)}]:[null,t];
   };
   const A=a.map((_,i)=>costs(a,i+1)),B=b.map((_,i)=>costs(b,i+1));
   const pair=(x,y)=>{
     const L=x.len,R=y.len*ratio;
     const gap=Math.abs(Math.log((L+6)/(R+6)));
     let v=2.9*gap*Math.min(1,Math.sqrt((L+R)/65));
     if(x.nums.length&&y.nums.length)v+=x.nums.some(z=>y.nums.includes(z))?-.5:.72;
     return v;
   };
   for(let i=0;i<=n;i++){
     const row=cache[i%3],prev=cache[(i+2)%3],prev2=cache[(i+1)%3];
     row.fill(Infinity);
     const k=Math.round(m*i/n);
     for(let j=Math.max(0,k-band);j<=Math.min(m,k+band);j++){
       if(!i&&!j){row[0]=0;continue;}
       let cost=Infinity,step=0;
       if(i&&j){
         const x=A[i-1],y=B[j-1];
         cost=prev[j-1]+pair(x[1],y[1]);step=5;
         if(i>=2){
           const v=prev2[j-1]+1.65+pair(x[2],y[1]);
           if(v<cost){step=9;cost=v;}
         }
         if(j>=2){
           const v=prev[j-2]+1.65+pair(x[1],y[2]);
           if(v<cost){step=6;cost=v;}
         }
       }
       if(i&&prev[j]+2.55<cost){cost=prev[j]+2.55;step=4;}
       if(j&&row[j-1]+2.55<cost){cost=row[j-1]+2.55;step=1;}
       row[j]=cost;back[i*stride+j]=step;
     }
   }
   check(Number.isFinite(cache[n%3][m]),'dense');
   const units=[];
   for(let i=n,j=m;i||j;){
     const step=back[i*stride+j];check(step,'dense');
     const l=i-(step>>2),r=j-(step&3);
     units.push(unit(pos(a,l),pos(a,i),pos(b,r),pos(b,j)));
     i=l;j=r;
   }
   return verify(units.reverse(),left.length,right.length);
 }
 function extent(cues){
   return cues.reduce((b,c)=>Math.max(b,c.b),0)-cues[0].a;
 }
 function shape(left,right){
   const a=extent(left),b=extent(right);
   const punctuated=side=>side.filter(c=>stops(c.text)).length>=.1*side.length;
   const different=Math.abs(a-b)>Math.max(10000,.12*Math.max(a,b));
   return {a,b,different,recommend:different&&punctuated(left)&&punctuated(right)?'length':'time'};
 }
 function pair(left,right,method='auto'){
   const plan=shape(left,right);
   const mode=method==='auto'?plan.recommend:method;
   check(mode==='time'||mode==='length');
   return {mode,units:mode==='time'?align(left,right):byLength(left,right),plan};
 }
 function split(groups,index,x,y){
   const u=groups[index];
   check(u&&[x,y].every(Number.isInteger)&&x>=0&&y>=0&&x<=u.j-u.i&&y<=u.l-u.k&&x+y>0&&x+y<u.j-u.i+u.l-u.k,'split');
   const cuts=[unit(u.i,u.i+x,u.k,u.k+y),unit(u.i+x,u.j,u.k+y,u.l)];
   if(u.star)for(const cut of cuts)cut.star=true;
   return [...groups.slice(0,index),...cuts,...groups.slice(index+1)];
 }
 function merge(groups,index){
   const u=groups[index],v=groups[index+1];check(u&&v,'merge');
   check(v.j-u.i<=24&&v.l-u.k<=24,'long');
   const group=unit(u.i,v.j,u.k,v.l);
   if(u.star||v.star)group.star=true;
   return [...groups.slice(0,index),group,...groups.slice(index+2)];
 }
 function join(cues){
   let result='';
   for(const c of cues){
     const close=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。！？；、：]$/u.test(result)&&
       /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。！？；、：]/u.test(c.text);
     if(result&&!close&&c.text)result+=' ';
     result+=c.text;
   }
   return result;
 }
 function segment(list,i,j){
   if(i===j)return null;
   const cues=list.slice(i,j);
   return {a:cues[0].a,b:Math.max(...cues.map(c=>c.b)),text:join(cues),blank:cues.some(c=>!c.text),count:j-i};
 }
 function numeric(text){
   const nums=text.normalize('NFKC').match(/\d+(?:\.\d+)?/g)||[];
   return [...new Set(nums)].sort().join('|');
 }
 function report(left,right,units,fixes={a:[],b:[]}){
   verify(units,left.length,right.length);
   const x=new Set(fixes.a.map(f=>f.i)),y=new Set(fixes.b.map(f=>f.i));
   const rows=units.map((u,index)=>{
     const A=segment(left,u.i,u.j),B=segment(right,u.k,u.l);
     const {a,b}=A||B,flags=[];
     if(!A||!B)flags.push('single');
     else{
       const overlap=Math.max(0,Math.min(A.b,B.b)-Math.max(A.a,B.a));
       const span=Math.max(A.b,B.b)-Math.min(A.a,B.a);
       if(overlap/span<.6||Math.max(Math.abs(A.a-B.a),Math.abs(A.b-B.b))>1100)flags.push('drift');
       const m=numeric(A.text),n=numeric(B.text);
       if(m&&n&&m!==n)flags.push('number');
     }
     const repaired=left.slice(u.i,u.j).some(c=>x.has(c.i))||right.slice(u.k,u.l).some(c=>y.has(c.i));
     if(repaired)flags.push('repair');
     const blank=A?.blank||B?.blank||false;
     if(blank)flags.push('blank');
     if(b-a>15000||[A,B].some(s=>s&&(s.count>5||s.text.length>180)))flags.push('denseText');
     return {index,u,A,B,a,b,flags,blank,repaired,blocked:blank||repaired&&!u.checked};
   });
   const sorted=rows.slice().sort((u,v)=>u.a-v.a||u.index-v.index);
   let last=null;
   for(const r of sorted){
     if(last&&last.b>r.a){
       if(!last.flags.includes('overlap'))last.flags.push('overlap');
       r.flags.push('overlap');
     }
     if(!last||last.b<r.b)last=r;
   }
   for(const r of rows)r.review=r.blank||!!r.flags.length&&!r.u.checked;
   const paired=rows.filter(r=>r.A&&r.B);
   return {rows,sorted,paired:paired.length,unpaired:rows.length-paired.length,
      multi:paired.filter(r=>r.A.count!==1||r.B.count!==1).length,
      review:rows.filter(r=>r.review).length,blocked:rows.filter(r=>r.blocked).length,
      stars:rows.filter(r=>r.u.star).length};
 }
 function assertReady(rows){
   check(rows.length&&rows.every(r=>!r.blocked),'review');
 }
 function subtitle(rows,format,reverse=false){
   assertReady(rows);check(['srt','vtt'].includes(format));
   const vtt=format==='vtt';
   // The left track supplies study times. Unmatched right cues keep
   // their own corrected times and can overlap a neighbouring group.
   const escape=s=>s?.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
   const body=rows.slice().sort((a,b)=>a.a-b.a||a.index-b.index).map(({A,B,a,b},i)=>{
     const text=(reverse?[B,A]:[A,B]).map(escape).filter(Boolean).join('\n');
     check(text.length<=12000,'long');
     return (i+1)+'\n'+ts(a,format)+' --> '+ts(b,format)+'\n'+text;
   });
   const raw=(vtt?'WEBVTT\n\n':'')+body.join('\n\n')+'\n';
   check(raw.length<=3000000,'size');
   check(T.parse(raw).cues.length===body.length);
   return raw.replace(/\n/g,'\r\n');
 }
 const numbers=(i,j)=>i===j?'—':(i+1)+(i+1===j?'':'–'+j);
 function markdown(rows,reverse=false){
   assertReady(rows);
   const render=value=>value.replace(/[\\\x60*_{}\[\]()<>#+.!|~&$-]/g,c=>'\\'+c);
   const lines=['# CampusKit · Parallel Captions',''];
   for(const {u,A,B,a,b,index} of rows){
     lines.push('## '+(index+1)+' · '+clock(a,true)+' – '+clock(b,true)+(u.star?' ★':''),'');
     for(const side of (reverse?['B','A']:['A','B'])){
       const s=side==='A'?A:B;
       if(!s)continue;
       const n=side==='A'?numbers(u.i,u.j):numbers(u.k,u.l);
       lines.push('**'+side+' '+n+'**  '+render(s.text),'');
     }
   }
   return lines.join('\n');
 }
 function flashcards(rows,reverse=false){
   const eligible=rows.filter(r=>r.A&&r.B);
   check(eligible.length,'both');assertReady(eligible);check(eligible.length<=2000,'stack');
   const field=s=>{
     const value=/^[\t\r\n ]*[=+@-]/.test(s)?"'"+s:s;
     return '"'+value.replace(/"/g,'""')+'"';
   };
   const body=['ID\tFront\tBack\tTags\tSource'];
   for(const {u,A,B,a} of eligible){
     check(A.text.length<=11998&&B.text.length<=11998,'long');
     body.push(['A'+(u.i+1)+'-'+u.j+(reverse?'-BA':'-AB'),...(reverse?[B.text,A.text]:[A.text,B.text]),'Parallel',clock(a,true)].map(field).join('\t'));
   }
   const text=body.join('\r\n')+'\r\n';
   check(text.length<=4000000,'stack');
   return text;
 }
 function compute(docs,state){
   const left=corrected(docs[0],state.edits[0].ends,state.edits[0].texts);
   const base=corrected(docs[1],state.edits[1].ends,state.edits[1].texts);
   const right=clockMap(left,base,state.clock);
   const plan=shape(left,right);
   const analysis=report(left,right,state.units,{a:docs[0].fixes,b:docs[1].fixes});
   return {left,right,base,plan,analysis};
 }
 function initialize(docs){
   const [a,b]=docs;
   const {units,mode}=pair(a.cues,b.cues);
   return {edits:[{ends:{},texts:{}},{ends:{},texts:{}}],clock:{pins:[],shift:0},mode,units};
 }
 function regroup(docs,state,clock,method){
   const {left,right}=compute(docs,{...state,clock});
   const {units,mode}=pair(left,right,method);
   // Keep starred phrases when a regrouping changes the number of rows.
   const A=new Set(),B=new Set();
   for(const u of state.units)if(u.star){
     for(let j=u.i;j<u.j;j++)A.add(j);
     for(let j=u.k;j<u.l;j++)B.add(j);
   }
   for(const u of units){
     if(left.slice(u.i,u.j).some(c=>A.has(c.i))||right.slice(u.k,u.l).some(c=>B.has(c.i)))u.star=true;
   }
   return {...state,mode,units,clock};
 }
 function project(docs,state,focus){
   const text=JSON.stringify({format:'CampusKit/Parallel',version:1,tracks:docs.map(d=>d.raw),state,focus});
   check(text.length<=14000000,'size');
   return text;
 }
 function restore(value){
   check(typeof value==='string'&&value.length<=14000000,'size');
   let data;
   try{data=JSON.parse(value);}catch{throw Error('project');}
   check(data?.format==='CampusKit/Parallel'&&data.version===1&&Array.isArray(data.tracks)&&data.tracks.length===2,'project');
   const docs=data.tracks.map(parse);
   const src=data.state;
   check(src&&['length','time'].includes(src.mode)&&Array.isArray(src.edits)&&src.edits.length===2,'project');
   const edits=src.edits.map(change=>{
     check(change&&[change.ends,change.texts].every(x=>x&&typeof x==='object'&&!Array.isArray(x)),'project');
     return {ends:change.ends,texts:change.texts};
   });
   const clock=src.clock;
   check(clock&&Array.isArray(clock.pins)&&Number.isInteger(clock.shift),'project');
   const units=verify(src.units,docs[0].cues.length,docs[1].cues.length).map(u=>{
     check(u.j-u.i<=24&&u.l-u.k<=24&&[u.star,u.checked].every(v=>v===undefined||typeof v==='boolean'),'project');
     return {...unit(u.i,u.j,u.k,u.l),star:!!u.star,checked:!!u.checked};
   });
   const state={edits,mode:src.mode,clock:{shift:clock.shift,pins:clock.pins},units};
   check(Number.isInteger(data.focus)&&units[data.focus],'project');
   compute(docs,state);
   return {docs,state,focus:data.focus};
 }
 return {parse,clock,time:T.time,corrected,clockMap,estimate,shape,align,byLength,pair,verify,key,report,
   merge,split,numbers,subtitle,markdown,flashcards,compute,initialize,regroup,project,restore};
})();
if(typeof module!=='undefined')module.exports=Parallel;
