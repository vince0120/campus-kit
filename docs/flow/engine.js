'use strict';
const ReadFlow=(()=>{
 const ok=(condition,code='format')=>{if(!condition)throw Error(code);};
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 const normalize=s=>s.normalize('NFKC').replace(/[\u00ad\u200b\ufeff\s]/gu,'').toLowerCase();
 const plain=s=>s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/gu,'').replace(/\s+/gu,' ');
 const median=xs=>{
   const mid=xs.slice().sort((a,b)=>a-b);
   return mid[Math.floor(mid.length/2)]||0;
 };
 function geometry({w,h,mat},content){
   ok([w,h].every(s=>Number.isFinite(s)&&s>0&&s<=10000)&&w/h>=.18&&w/h<=5,'size');
   ok(Array.isArray(mat)&&mat.length===6&&mat.every(Number.isFinite));
   const [a,b,c,d,e,f]=mat;
   const scale=Math.hypot(a,b);
   const words=[];
   let prev,space=false,skipped=0,sideways=0,rtl=0,total=0,marks=0;
   ok(content.items.length<=30000,'limit');
   for(const item of content.items){
     if(typeof item.str!=='string')continue;
     total+=item.str.length;ok(total<=100000,'limit');
     const cleaned=plain(item.str),s=cleaned.trim();
     if(s){
       const [xx,yx,xy,yy,x,y]=item.transform;
       const X=a*x+c*y+e,Y=b*x+d*y+f;
       const dx=a*xx+c*yx,dy=b*xx+d*yx;
       const height=Math.hypot(a*xy+c*yy,b*xy+d*yy)||scale*item.height;
       const width=scale*item.width;
       const style=content.styles?.[item.fontName];
       const ascent=clamp(style?.ascent>0?style.ascent:.8,.55,1.2);
       const top=Y-height*ascent,bottom=Y+height*clamp(-style?.descent||.2,.1,.45);
       if(item.dir==='rtl')rtl++;
       if(/[\u0080-\u009f\ufffd\uE000-\uF8FF]/u.test(s))marks++;
       if(dx<=0||Math.abs(dy)>.12*dx||style?.vertical){
         sideways++;
         prev=null;space=false;
       }else if(![X,Y,height,width,top,bottom].every(Number.isFinite)||height<=0||width<0||
         height>h||width>w*2||X+width<0||X>w||bottom<0||top>h){
         skipped++;prev=null;space=false;
       }else{
         const token={s,n:words.length,x:X,r:X+width,y:Y,t:top,b:bottom,h:height,
           space:space||cleaned[0]===' ',eol:false};
         words.push(token);prev=token;space=cleaned.endsWith(' ');
       }
     }else if(cleaned.length)space=true;
     if(item.hasEOL){if(prev)prev.eol=true;prev=null;space=false;}
   }
   ok(words.length<=6500,'limit');
   const rows=[];
   const sorted=words.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
   for(const part of sorted){
     const last=rows.at(-1);
     if(!last||part.y-last.y>.32*Math.min(part.h,last.h)){
       rows.push({y:part.y,h:part.h,parts:[part]});
     }else last.parts.push(part);
   }
   ok(rows.length<=750,'limit');
   for(const [i,row] of rows.entries()){
     row.parts.sort((a,b)=>a.x-b.x||a.n-b.n);
     row.i=i;row.h=median(row.parts.map(p=>p.h));
     row.t=Math.min(...row.parts.map(p=>p.t));row.b=Math.max(...row.parts.map(p=>p.b));
     row.center=(row.t+row.b)/2;
   }
   return {w,h,rows,words,total,skipped,sideways,rtl,marks};
 }
 // Measure gutter support across baselines, not across blank pixels.
 // A line can be left only, right only, both, or cross the divider.
 function measure(row,x){
   let left=-Infinity,right=Infinity,cut=false;
   for(const p of row.parts){
     if(p.r<=x)left=Math.max(left,p.r);
     else if(p.x>=x)right=Math.min(right,p.x);
     else cut=true;
   }
   const both=Number.isFinite(left)&&Number.isFinite(right);
   return {both,cut,left,right};
 }
 const round=x=>Math.round(x*10)/10;
 function suggest(page){
   const {rows,w,h}=page;
   const def={x:45,top:0,bottom:100,dual:false,reason:'weak',aligned:0};
   if(rows.length<3)return def;
   const gap=Math.max(.011*w,.45*median(rows.map(row=>row.h)));
   const trials=[];
   // Check all interior 0.5 percentage points. Narrow date columns and
   // shallow indents should not turn every single-column CV into two.
   for(let p=16;p<=84;p+=.5){
     const x=p*w/100;
     let l=0,r=0,cross=0,paired=0,ls=Infinity,rs=-Infinity,min=Infinity;
     let start=Infinity,end=-1;
     const al=[],ar=[];
     for(const row of rows){
       const m=measure(row,x);
       if(m.cut||(m.both&&m.right-m.left<.47*row.h)){cross++;continue;}
       if(Number.isFinite(m.left)){
         l++;ls=Math.min(ls,row.i);rs=Math.max(rs,row.i);
         al.push([row.i,row.parts[0].x,m.left]);
       }
       if(Number.isFinite(m.right)){
         r++;start=Math.min(start,row.i);end=Math.max(end,row.i);
         ar.push([row.i,m.right,row.parts.at(-1).r]);
       }
       if(m.both)paired++;
       min=Math.min(min,x-m.left,m.right-x);
     }
     if(l<3||r<3||Math.min(rs,end)<Math.max(ls,start))continue;
     const a=Math.max(ls,start),z=Math.min(rs,end);
     const inBody=x=>x[0]>=a&&x[0]<=z;
     const left=al.filter(inBody),right=ar.filter(inBody);
     if(left.length<2||right.length<2)continue;
     const leftEdge=median(left.map(u=>u[1])),rightEdge=median(right.map(u=>u[1]));
     const margin=median(right.map(u=>u[2]));
     const aligned=right.filter(u=>Math.abs(u[1]-rightEdge)<=gap*1.7),sparse=aligned.length;
     const thin=rightEdge>.72*w&&margin-rightEdge<.20*w;
     const wide=rightEdge-leftEdge>.13*w;
     const support=Math.min(left.length,right.length);
     const strong=wide&&!thin&&cross<=rows.length*.42&&
       (paired>=3||paired>=2&&support>=4||support>=4&&sparse>=3&&cross<=rows.length*.22);
     if(!strong)continue;
     // Include adjacent single-column lines at the start/end of the body
     // unless there is a large vertical break or a line crosses the gutter.
     let lo=a,hi=z;
     const close=aligned.filter(u=>Math.abs(u[1]-rightEdge)<gap);
     if(close.length>=3){
       lo=Math.max(lo,close[0][0]);
       hi=Math.min(hi,close.at(-1)[0]);
     }
     const extend=(one,other)=>{
       if(!one||!other||measure(one,x).cut)return false;
       const earlier=one.y<other.y;
       const m=measure(one,x);
       if(earlier&&m.both&&Math.abs(m.right-rightEdge)<=gap*2.8&&
         Math.abs(one.parts[0].x-leftEdge)<=gap*2.8&&other.y-one.y<=Math.max(one.h,other.h)*3)return true;
       if(Math.abs(one.y-other.y)>(earlier?Math.min(one.h,other.h)*2.85:Math.max(one.h,other.h)*4.5))return false;
       if(earlier&&m.both)return false;
       const origin=one.parts[0].x;
       return !earlier||Math.min(Math.abs(origin-leftEdge),Math.abs(origin-rightEdge))<=gap*2;
     };
     while(lo&&extend(rows[lo-1],rows[lo]))lo--;
     while(hi+1<rows.length&&extend(rows[hi+1],rows[hi]))hi++;
     const active=u=>u[0]>=lo&&u[0]<=hi;
     const edge=Math.min(...left.filter(active).map(u=>x-u[2]),...right.filter(active).map(u=>u[1]-x));
     const alignedPairs=rows.slice(lo,hi+1).filter(r=>{const m=measure(r,x);return m.both&&!m.cut;}).length;
     const weight=support*1.5+alignedPairs*1.2-cross*2.1+sparse*1.75-(right.length-sparse)*1.1+Math.min(edge/gap,6)*.85+Math.min(min/gap,3)*.13;
     trials.push({x:p,lo,hi,aligned:alignedPairs,weight,edge});
   }
   const best=trials.sort((a,b)=>b.weight-a.weight||b.edge-a.edge||Math.abs(a.x-50)-Math.abs(b.x-50))[0];
   if(!best)return def;
   const {lo,hi,x,aligned}=best;
   const top=lo===0?0:round((rows[lo-1].center+rows[lo].center)*50/h);
   const bottom=hi===rows.length-1?100:round((rows[hi+1].center+rows[hi].center)*50/h);
   return {x,top:clamp(top,0,99.8),bottom:clamp(bottom,.2,100),dual:true,reason:'gap',aligned};
 }

 function line(parts,side,row){
   const x=Math.min(...parts.map(p=>p.x)),r=Math.max(...parts.map(p=>p.r));
   const t=Math.min(...parts.map(p=>p.t)),b=Math.max(...parts.map(p=>p.b));
   let text='',prev;
   for(const p of parts){
     if(prev&&((p.n===prev.n+1&&p.space)||Math.max(p.x-prev.r,prev.x-p.r)>Math.min(p.h,prev.h)*.22))text+=' ';
     text+=p.s;prev=p;
   }
   return {text,side,x,r,t,b,row,ids:parts.map(p=>p.n)};
 }
 function turns(lines){
   let count=0,prev='';
   for(const row of lines){
     if(row.side&&prev&&prev!==row.side)count++;
     prev=row.side;
   }
   return count;
 }
 function build(page,layout){
   const {w,h,rows,words}=page;
   const {x,top,bottom,dual}=layout;
   ok([x,top,bottom].every(Number.isFinite)&&x>=4&&x<=96&&top>=0&&bottom<=100&&bottom>top,'divider');
   const divider=x*w/100;
   const column=[],visual=[],owner=new Map(),warnings=[];
   let left=[],right=[];
   const finish=()=>{
     if(layout.rightFirst)column.push(...right,...left);else column.push(...left,...right);
     left=[];right=[];
   };
   function unit(row,side,parts){
     if(!parts.length)return;
     const item=line(parts,side,row.i);
     visual.push(item);
     for(const p of parts)owner.set(p.n,item);
     if(side==='L')left.push(item);else if(side==='R')right.push(item);else column.push(item);
   }
   for(const row of rows){
     const within=dual&&row.center>=top*h/100&&row.center<=bottom*h/100;
     const m=measure(row,divider);
     if(!within||m.cut){
       if(within&&m.cut)warnings.push(row.i);
       finish();unit(row,'',row.parts);
     }else{
       unit(row,'L',row.parts.filter(p=>p.r<=divider));
       unit(row,'R',row.parts.filter(p=>p.r>divider));
     }
   }
   finish();
   const file=[];
   let current,prev,chain=[];
   const flush=()=>{if(chain.length)file.push(line(chain,current.side,current.row));chain=[];};
   for(const word of words){
     const item=owner.get(word.n);
     if(item!==current||prev?.eol)flush();
     current=item;prev=word;chain.push(word);
   }
   flush();
   for(const lines of [column,visual,file]){
     const indices=lines.flatMap(r=>r.ids);
     ok(indices.length===words.length&&new Set(indices).size===words.length,'coverage');
   }
   const order=lines=>lines.flatMap(r=>r.ids);
   const original=order(file),sorted=order(column);
   const moved=sorted.filter((id,i)=>id!==original[i]).length;
   const leftCount=column.filter(l=>l.side==='L').length,rightCount=column.filter(l=>l.side==='R').length;
   return {column,visual,file,warnings,moved,leftCount,rightCount,
     switches:{column:turns(column),visual:turns(visual),file:turns(file)}};
 }
 const text=lines=>lines.map(x=>x.text).join('\n');
 function manual(lines,sequence){
   if(!sequence)return lines;
   ok(Array.isArray(sequence)&&sequence.length===lines.length&&new Set(sequence).size===sequence.length&&
     sequence.every(i=>Number.isInteger(i)&&i>=0&&i<lines.length),'order');
   return sequence.map(i=>lines[i]);
 }
 function move(size,sequence,from,to){
   const order=sequence?sequence.slice():Array.from({length:size},(_,i)=>i);
   ok(Number.isInteger(from)&&Number.isInteger(to)&&Math.min(from,to)>=0&&Math.max(from,to)<size,'order');
   const [item]=order.splice(from,1);order.splice(to,0,item);
   return order;
 }
 function inspect(lines,other){
   ok(typeof other==='string'&&other.length<=125000,'paste');
   // Prefer an exact standalone line to a second occurrence inside a longer
   // sentence. Fall back to a continuous stream when a form reflows a line.
   const parts=other.split(/\r\n?|\n/).map(normalize);
   const raw=parts.join(''),whole=new Map();
   let offset=0;
   for(const key of parts){
     if(key)whole.set(key,whole.has(key)?-1:offset);
     offset+=key.length;
   }
   const offsets=lines.map(({text},i)=>{
     const key=normalize(text);
     if(!key)return {i,kind:'blank'};
     const standalone=whole.get(key);
     if(standalone>=0)return {i,a:standalone,b:standalone+key.length,kind:'ok'};
     const a=raw.indexOf(key);
     if(a<0)return {i,kind:'miss'};
     if(raw.indexOf(key,a+1)>=0)return {i,kind:'repeat'};
     return {i,a,b:a+key.length,kind:'ok'};
   });
   const candidates=offsets.filter(x=>x.kind==='ok').sort((a,b)=>a.a-b.a||b.b-a.b);
   let far;
   for(const x of candidates){
     if(far&&x.a<far.b){x.kind='overlap';far.kind='overlap';}
     if(!far||x.b>far.b)far=x;
   }
   let previous=null,jumps=0;
   for(const x of offsets){
     if(x.kind!=='ok')continue;
     if(previous&&previous.b>x.a){x.jump=true;jumps++;}
     previous=x;
   }
   const n=k=>offsets.filter(x=>x.kind===k).length;
   return {offsets,jumps,unique:n('ok'),missing:n('miss'),ambiguous:n('repeat')+n('overlap')+n('blank')};
 }
 return {geometry,suggest,build,line,turns,text,manual,move,inspect,normalize};
})();
if(typeof module==='object')module.exports=ReadFlow;
