'use strict';
const ScanIndex=(()=>{
 const check=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
 const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
 const clean=s=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim();
 function merge(parts){
   let text='';
   const cjk=/[\p{Script=Han}\u3000-\u303f，。：！？；、（）【】《》]/u;
   for(const value of parts){
     let sep=text?' ':'';
     if(/^[,.;:!?%}\])，；。！？、：”）》】]/u.test(value)||/[([{“《（【]$/u.test(text))sep='';
     if(text&&cjk.test(Array.from(text.slice(-2)).at(-1))&&cjk.test(Array.from(value)[0]))sep='';
     text+=sep+value;
   }
   return text;
 }
 function parse(tsv,rect){
   const {x=0,y=0,w,h,width=w,height=h,pad=0,column=0}=rect;
   check([x,y,w,h,width,height,pad,column].every(Number.isFinite)&&w>=1&&h>=1&&pad>=0&&x>=0&&y>=0&&x+w<=width&&y+h<=height,'box');
   check(typeof tsv==='string'&&tsv.length<=3200000,'tooMany');
   // Use the line box where available. Individual LSTM word boxes can
   // overlap, especially where a Han compound has been segmented.
   const rows=new Map();
   for(const record of tsv.split(/\r?\n/)){
     const v=record.split('\t'),level=v[0];
     if(v.length<11||!['4','5'].includes(level))continue;
     const [left,top,bw,bh,score]=v.slice(6,11).map(Number);
     if(![left,top,bw,bh,score].every(Number.isFinite)||bw<=0||bh<=0)continue;
     const l=clamp(left-pad,0,w),r=clamp(left+bw-pad,0,w);
     const t=clamp(top-pad,0,h),b=clamp(top+bh-pad,0,h);
     if(r<=l||b<=t)continue;
     const key=v.slice(1,5).join(':');
     if(!rows.has(key))rows.set(key,{parts:[],box:null,scores:[],l:w,r:0,t:h,b:0});
     const row=rows.get(key);
     if(level==='4'){row.box={l,r,t,b};continue;}
     const value=clean(v.slice(11).join(' '));
     if(!value)continue;
     row.parts.push(value);row.scores.push(clamp(score,0,100));
     row.l=Math.min(row.l,l);row.t=Math.min(row.t,t);
     row.r=Math.max(row.r,r);row.b=Math.max(row.b,b);
   }
   const lines=[];
   for(const row of rows.values()){
     if(!row.parts.length)continue;
     const {l,t,r,b}=row.box||row;
     const box={x:(x+l)/width,y:(y+t)/height,w:(r-l)/width,h:(b-t)/height};
     const score=Math.round(row.scores.reduce((a,b)=>a+b,0)/row.scores.length);
     const low=Math.round(Math.min(...row.scores));
     const text=merge(row.parts);
     check(text.length<=1200&&lines.length<1200,'tooMany');
     lines.push({text,original:text,box,score,low,column,checked:false});
   }
   return lines;
 }
 const needs=l=>!l.checked&&(l.score<82||l.low<68);
 const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\u200b\u00ad]/gu,'');
 // A normalized character may expand to multiple code units. Retain an
 // original line and span for each one so matches point to real pixels.
 function sequence(lines,start,end){
   const loc=[];let text='';
   for(let i=start;i<end;i++){
     const raw=lines[i].text;
     const join=i+1<end&&/[a-zA-Z]-$/u.test(raw)&&/^[a-z]/u.test(lines[i+1].text);
     let j=0;
     for(const ch of raw){
       if(join&&j===raw.length-1)break;
       const token=normalize(ch);
       if(token){
         text+=token;
         const span={i,a:j,b:j+ch.length};
         for(let u=0;u<token.length;u++)loc.push(span);
       }
       j+=ch.length;
     }
   }
   return {text,loc};
 }
 // One edit only. Exact matches always win over near-overlapping ones.
 function near(s,q,i){
   let j=0;
   while(j<q.length&&s[i+j]===q[j])j++;
   if(j===q.length)return q.length;
   for(const [a,b] of [[1,1],[1,0],[0,1]]){
     let x=i+j+a,y=j+b;
     if(x>s.length)continue;
     while(y<q.length&&s[x]===q[y]){x++;y++;}
     if(y===q.length)return x-i;
   }
   return 0;
 }
 function hits(lines,query,fuzzy=false){
   const q=normalize(query);
   check(q.length<=128,'query');
   if(!q)return [];
   const loose=fuzzy&&Array.from(q).length>=4&&!/^\d+$/u.test(q);
   const results=[];
   for(let start=0;start<lines.length;){
     let end=start+1;
     while(end<lines.length&&lines[end].column===lines[start].column)end++;
     const {text,loc}=sequence(lines,start,end),seen=new Uint8Array(text.length);
     function add(i,count,guess){
       if(count<=0||i+count>text.length)return;
       const a=loc[i],b=loc[i+count-1];
       if(!a||!b||b.i-a.i>2)return;
       for(let k=i;k<i+count;k++)if(seen[k])return;
       seen.fill(1,i,i+count);
       const spans=[];
       for(let j=a.i;j<=b.i;j++)spans.push({row:j,start:j===a.i?a.a:0,end:j===b.i?b.b:lines[j].text.length});
       results.push({row:a.i,spans,guess});
     }
     let pos=0;
     while((pos=text.indexOf(q,pos))!==-1){add(pos,q.length,false);pos+=q.length;}
     if(loose)for(let i=0;i<=text.length-q.length+1;i++){
       if(seen[i])continue;
       const n=near(text,q,i);
       if(n)add(i,n,true);
     }
     start=end;
   }
   return results.sort((a,b)=>a.row-b.row||a.spans[0].start-b.spans[0].start);
 }
 function range(text,n){
   check(Number.isInteger(n)&&n>=1&&n<=200&&typeof text==='string'&&text.length<1500,'range');
   const selected=new Set();
   for(const token of text.replace(/[，、]/g,',').split(',')){
     const m=token.match(/^\s*([1-9]\d{0,2})(?:\s*[-–]\s*([1-9]\d{0,2}))?\s*$/);
     check(m,'range');
     const a=+m[1],b=+(m[2]||m[1]);check(a<=b&&b<=n,'range');
     for(let i=a-1;i<b;i++)selected.add(i);
   }
   return [...selected].sort((a,b)=>a-b);
 }
 function columns(box,ratio){
   if(ratio==null)return [{...box,column:0}];
   check(Number.isFinite(ratio)&&ratio>=.2&&ratio<=.8,'box');
   const left=Math.round(box.w*ratio);
   check(left>=24&&box.w-left>=24,'box');
   return [{...box,w:left,column:0},{...box,x:box.x+left,w:box.w-left,column:1}];
 }
 return {parse,clean,check,clamp,merge,needs,hits,normalize,range,columns};
})();
if(typeof module!=='undefined')module.exports=ScanIndex;
