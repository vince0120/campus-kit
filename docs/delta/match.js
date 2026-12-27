'use strict';
// Match physical pages, including deck reordering. No PDF code here.
const DeltaMatch=(()=>{
 const GW=36,GH=24,CELLS=GW*GH;
 const range=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
 const fail=code=>{throw Error(code);};
 const cap=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const index=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
 function image(pixels,w,h){
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h*4!==pixels.length)fail('dimensions');
   // One channel of edge energy and one of local colour variation, on
   // normalized page coordinates. Contrast is robust to light/dark themes.
   const grids=new Float32Array(CELLS*2);
   const columns=range(w,x=>Math.floor(x*GW/w));
   let sum=0,colour=0,min=255,max=0;
   for(let y=0;y<h;y++){
     const row=Math.floor(y*GH/h)*GW;
     for(let x=0;x<w;x++){
       const i=4*(y*w+x);
       const a=x?i-4:i,b=y?i-4*w:i;
       const r=pixels[i],g=pixels[i+1],bl=pixels[i+2];
       const edge=Math.abs(r-pixels[a])+Math.abs(g-pixels[a+1])+Math.abs(bl-pixels[a+2])+
         Math.abs(r-pixels[b])+Math.abs(g-pixels[b+1])+Math.abs(bl-pixels[b+2]);
       const c=Math.abs(r-g)+Math.abs(bl-g)+Math.abs(bl-r);
       grids[row+columns[x]]+=edge;
       grids[CELLS+row+columns[x]]+=c;
       sum+=edge;colour+=c;
       const lum=(r+2*g+bl)/4;
       if(lum>max)max=lum;
       if(lum<min)min=lum;
     }
   }
   const scale=CELLS/(w*h);
   for(let i=0;i<grids.length;i++){
     const avg=grids[i]*scale;
     grids[i]=i<CELLS?Math.log1p(avg/7):.42*Math.log1p(avg/45);
   }
   const blank=max-min<5&&sum/w/h<.015;
   return {grids,blank,detail:sum/w/h,colour:colour/w/h};
 }
 function plain(s){return s.normalize('NFKC').replace(/\s+/gu,' ').trim();}
 function grams(s){
   const chars=Array.from(plain(s).toLowerCase().replace(/\s+/gu,''));
   if(!chars.length)return new Set();
   if(chars.length<4)return new Set([chars.join('')]);
   const out=new Set();
   for(let i=0;i+2<chars.length;i++){
     if(i===1600&&chars.length>3202)i=chars.length-1602;
     out.add(chars[i]+chars[i+1]+chars[i+2]);
   }
   return out;
 }
 // Detect a short first/last line whose numeric part advances in step
 // with the PDF page for most of a deck. It is ignored for retrieving
 // candidates only, never for classification or the highlighted changes.
 function retrieval(pages){
   const lines=pages.map(p=>p.text.split('\n'));
   if(pages.length>=4)for(const edge of [0,-1]){
     const votes=new Map();
     const keys=lines.map((ls,i)=>{
       if(ls.length<2)return null;
       const s=plain(ls.at(edge));
       const m=s.length<=44&&/^(.*?)(\d{1,4})(\s*(?:\/|of|共)\s*\d{1,4}\s*页?|\s*页)?$/i.exec(s);
       if(!m)return null;
       const key=JSON.stringify([m[1],Number(m[2])-i,m[3]||'']);
       votes.set(key,1+(votes.get(key)||0));return key;
     });
     keys.forEach((k,i)=>{
       if(k&&votes.get(k)>=Math.ceil(.7*pages.length))lines[i].splice(edge,1);
     });
   }
   return lines.map((ls,i)=>({text:ls.join('\n'),lines:ls.length,ignored:pages[i].text.split('\n').length-ls.length}));
 }
 function textScores(pages,a,b){
   // Inverted lists avoid scanning all text for each candidate pair.
   const ids=new Map(),lengths=new Float64Array(pages.length);
   pages.forEach((page,i)=>{
     for(const token of grams(page.text)){
       if(!ids.has(token))ids.set(token,[]);
       ids.get(token).push(i);
     }
   });
   const dots=range(a,()=>new Float64Array(b));
   for(const list of ids.values()){
     const idf=(.12+Math.log((1+pages.length)/(1+list.length)))**2;
     let first=list.length;
     for(let k=0;k<list.length;k++){
       const i=list[k];
       if(i>=a&&k<first)first=k;
       lengths[i]+=idf;
     }
     if(!first||first===list.length)continue;
     for(let k=0;k<first;k++){
       const row=dots[list[k]];
       for(let j=first;j<list.length;j++)row[list[j]-a]+=idf;
     }
   }
   return (i,j)=>{
     const base=lengths[i]*lengths[j+a];
     return base?cap(dots[i][j]/Math.sqrt(base)):0;
   };
 }
 function unit(array){
   let length=0;for(const k of array)length+=k*k;
   if(length>0){
     length=Math.sqrt(length);
     for(let i=0;i<array.length;i++)array[i]/=length;
   }
   return array;
 }
 function dot(a,b){
   let v=0;for(let i=0;i<a.length;i++)v+=a[i]*b[i];
   return cap(v);
 }
 function visualScores(pages,left){
   // Down-weight logos, template borders and repeated headers. Keep a
   // smaller unadjusted channel for short decks with little variation.
   const d=pages[0].grids.length;
   const center=new Float32Array(d);
   for(let i=0;i<d;i++){
     const values=pages.map(p=>p.grids[i]).sort((a,b)=>a-b);
     center[i]=values[Math.floor((values.length-1)*.45)];
   }
   const vectors=pages.map(p=>{
     const positive=p.grids.map((x,i)=>Math.max(0,x-center[i]));
     return {raw:unit(p.grids.slice()),unique:unit(positive)};
   });
   return (i,j)=>{
     const x=vectors[i],y=vectors[left+j];
     const base=dot(x.raw,y.raw);
     const detail=pages.length<=3?base:dot(x.unique,y.unique);
     return .3*base+.7*detail;
   };
 }
 function measure(left,right){
   const a=left.length,b=right.length;
   if(!index(a-1,240)||!index(b-1,240))fail('count');
   const all=left.concat(right),body=retrieval(left).concat(retrieval(right));
   const text=textScores(body,a,b),look=visualScores(all,a);
   const rich=body.map(p=>plain(p.text).replace(/\s/g,'').length);
   const matrix=range(a,i=>range(b,j=>{
     const p=left[i],q=right[j];
     const sameSize=Math.abs(p.width-q.width)<.05&&Math.abs(p.height-q.height)<.05;
     const pixels=p.digest===q.digest,same=pixels&&p.text===q.text&&sameSize;
     const visual=look(i,j),words=text(i,j);
     const len=Math.min(rich[i],rich[a+j]);
     const ratio=Math.min(p.width*q.height/(p.height*q.width),p.height*q.width/(p.width*q.height));
     const mass=Math.min(1,len/22);
     const wt=len ? .34+.41*mass : 0;
     const x=body[i].lines,y=body[j+a].lines;
     const lineRatio=len>8&&Math.min(x,y)>=3?Math.min(x,y)/Math.max(x,y):1;
     const combined=(wt*words+(1-wt)*visual)*(.70+.30*lineRatio);
     let score=cap(combined*(.82+.18*ratio));
     if(pixels)score=Math.max(score,.995);
     if(!pixels&&!p.blank&&!q.blank&&len>=16&&words>.97)score=Math.max(score,.80*words+.19*visual);
     if(!pixels&&(p.blank||q.blank))score*=.2;
     if(same)score=1;
     return {score,pixels,same,sameSize,visual,words,len,ignored:body[i].ignored+body[j+a].ignored};
   }));
   return {matrix,a,b,left,right};
 }
 // Hungarian assignment maximizes total benefit, with zero-weight filler
 // edges discarded. A unique exact match outweighs all fuzzy gains.
 function assign(weights){
   const n=weights.length;
   if(!n)return [];
   const m=weights[0].length;
   if(!m)return Array(n).fill(-1);
   const count=Math.max(n,m);
   const u=new Float64Array(count+1),v=new Float64Array(count+1);
   const person=new Int32Array(count+1),path=new Int32Array(count+1);
   for(let i=1;i<=count;i++){
     const cost=new Float64Array(count+1).fill(Infinity);
     const used=new Uint8Array(count+1);
     person[0]=i;
     let k=0;
     do{
       used[k]=1;
       const row=person[k];
       let next=0,best=Infinity;
       for(let j=1;j<=count;j++)if(!used[j]){
         const w=row<=n&&j<=m?weights[row-1][j-1]:0;
         const d=-w-u[row]-v[j];
         if(d<cost[j]){cost[j]=d;path[j]=k;}
         if(cost[j]<best){next=j;best=cost[j];}
       }
       for(let j=0;j<=count;j++){
         if(used[j]){u[person[j]]+=best;v[j]-=best;}
         else cost[j]-=best;
       }
       k=next;
     }while(person[k]);
     do{
       const before=path[k];person[k]=person[before];k=before;
     }while(k);
   }
   const output=Array(n).fill(-1);
   for(let j=1;j<=m;j++){
     const i=person[j]-1;
     if(i>=0&&i<n&&weights[i][j-1]>0)output[i]=j-1;
   }
   return output;
 }
 function locks(records,a,b){
   const rows=new Set(),cols=new Set();
   if(!Array.isArray(records)||records.length>a+b)fail('locks');
   for(const pair of records){
     if(!Array.isArray(pair)||pair.length!==2)fail('locks');
     const [i,j]=pair;
     if((!index(i,a)&&i!==-1)||(!index(j,b)&&j!==-1)||(i===-1&&j===-1))fail('locks');
     if(i>=0){if(rows.has(i))fail('locks');rows.add(i);}
     if(j>=0){if(cols.has(j))fail('locks');cols.add(j);}
   }
   return {rows,cols};
 }
 const floor=.56;
 function match(data,decisions=[]){
   const {matrix,a,b,left,right}=data;
   const {rows,cols}=locks(decisions,a,b);
   const x=range(a).filter(i=>!rows.has(i)),y=range(b).filter(j=>!cols.has(j));
   const mapping=Array(a).fill(-1);
   for(const [i,j] of decisions)if(i>=0)mapping[i]=j;
   // Avoid joining two leftovers just because the better counterpart was
   // assigned elsewhere. Retain them in the manual candidate list.
   const bestOld=matrix.map(r=>Math.max(...r.map(d=>d.score)));
   const bestNew=range(b,j=>Math.max(...matrix.map(r=>r[j].score)));
   const weights=x.map(i=>y.map(j=>{
     const d=matrix[i][j],near=1/(1+Math.abs(i-j));
     const threshold=d.len>=5?floor:.66;
     const penalty=.35*Math.max(0,Math.max(bestOld[i],bestNew[j])-d.score-.05);
     return d.same?a+b+1+.0005*near:Math.max(0,d.score-threshold-penalty+.0001*near);
   }));
   assign(weights).forEach((col,k)=>{if(col>=0)mapping[x[k]]=y[col];});
   const used=new Set(mapping);
   const result=mapping.map((j,i)=>{
     const manual=rows.has(i);
     if(j<0)return {i,j,manual,kind:'old',needs:!manual};
     const entry=matrix[i][j],p=left[i],q=right[j];
     let other=0,duplicate=false;
     function compare(d){
       if(d.pixels&&entry.pixels)duplicate=true;
       other=Math.max(other,d.score);
     }
     for(let c=0;c<b;c++)if(c!==j)compare(matrix[i][c]);
     for(let r=0;r<a;r++)if(r!==i)compare(matrix[r][j]);
     const margin=entry.score-other;
     const uncertain=!!(p.blank||q.blank||p.warning||q.warning||duplicate)||
       (!entry.same&&(entry.score<.75||margin<.13||entry.len<5));
     const kind=entry.same?'same':'changed';
     // Approximate page suggestions are never authoritative for note remapping.
     const needs=!manual&&(uncertain||!entry.same);
     return {i,j,manual,kind,needs,margin,uncertain,duplicate,entry};
   });
   for(const row of result){
     row.cross=row.j>=0&&result.some(r=>r.j>=0&&(r.i-row.i)*(r.j-row.j)<0);
   }
   for(let j=0;j<b;j++)if(!used.has(j)){
     const manual=cols.has(j);
     result.push({i:-1,j,manual,kind:'new',needs:!manual});
   }
   return result;
 }
 function candidates(data,side,id,count=5){
   const {a,b,matrix}=data;
   return range(side==='old'?b:a,k=>({id:k,entry:side==='old'?matrix[id][k]:matrix[k][id]}))
     .sort((x,y)=>y.entry.score-x.entry.score||Math.abs(x.id-id)-Math.abs(y.id-id)||x.id-y.id).slice(0,count);
 }
 function decide(data,records,current,next){
   const eq=(p,v)=>v&&(p[0]===v.i&&p[1]===v.j);
   const out=records.filter(p=>!eq(p,current));
   if(next)out.push(next);
   locks(out,data.a,data.b);
   return out;
 }
 return {image,plain,grams,retrieval,measure,match,assign,locks,decide,candidates,floor};
})();
if(typeof module!=='undefined')module.exports=DeltaMatch;
