'use strict';
// Reconcile an expense list in integer minor units. Nothing on the suggested
// side is included in an export until a person confirms the actual documents.
const ReceiptMatch=(()=>{
 const MAX=120,MAX_CENTS=9999999999,EDGE_LIMIT=6000;
 const isInt=Number.isSafeInteger;
 const idOf=x=>(x.side==='p'?'P':'I')+x.id;
 function fail(code,detail=''){throw Object.assign(new Error(code),{code,detail});}
 function cents(value){
   if(typeof value!=='string'||value.length>48)fail('money');
   const s=value.normalize('NFKC').trim().replace(/^[¥￥]\s*/,'');
   const m=/^([+-]?)(\d{1,8}|\d{1,3}(?:,\d{3}){1,2})(?:\.(\d{1,2}))?$/.exec(s);
   if(!m)fail('money');
   const amount=Number(m[2].replaceAll(',',''))*100+Number((m[3]||'').padEnd(2,'0'));
   if(!amount||amount>MAX_CENTS)fail('money');
   return m[1]==='-'?-amount:amount;
 }
 function decimal(n){
   const x=Math.abs(n);
   return (n<0?'-':'')+Math.floor(x/100)+'.'+String(x%100).padStart(2,'0');
 }
 const fmt=x=>(x<0?'−':'')+'¥'+decimal(Math.abs(x)).replace(/\B(?=(\d{3})+\.)/g,',');
 const total=items=>items.reduce((n,x)=>n+x.amount,0);
 function amounts(items){
   const p=items.filter(x=>x.side==='p'),i=items.filter(x=>x.side==='i');
   const paid=total(p),billed=total(i);
   return {paid,billed,diff:paid-billed,balanced:p.length>0&&i.length>0&&paid===billed};
 }
 function text(s,limit,required=false){
   if(typeof s!=='string'||s.length>limit||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s)||required&&!s.trim())fail('text');
   return s.trim();
 }
 const keyOf=r=>r.side+':'+r.ref.normalize('NFKC').replace(/\s/g,'').toUpperCase();
 const format='CampusKit Receipt Match 1';
 function validate(input){
   if(!input||input.format!==format||!Array.isArray(input.items)||!Array.isArray(input.groups))fail('project');
   if(input.items.length>MAX||input.groups.length>MAX/2)fail('limit');
   const ids=new Map(),refs=new Map(),digests=new Set();
   let bytes=0;
   const items=input.items.map(r=>{
     if(!r||!isInt(r.id)||r.id<=0||r.id>=1000000||ids.has(r.id)||!['p','i'].includes(r.side))fail('project');
     if(!isInt(r.amount)||!r.amount||Math.abs(r.amount)>MAX_CENTS)fail('money');
     const item={id:r.id,side:r.side,title:text(r.title,70,true),amount:r.amount,ref:text(r.ref,80),evidence:[]};
     if(item.ref){
       const k=keyOf(item);
       if(refs.has(k))fail('ref',idOf(refs.get(k))+' + '+idOf(item));
       refs.set(k,item);
     }
     if(!Array.isArray(r.evidence)||r.evidence.length>8)fail('count');
     item.evidence=r.evidence.map(f=>{
       if(!f||!['pdf','jpg','png','webp'].includes(f.ext)||!isInt(f.bytes)||f.bytes<1||f.bytes>20*1024*1024||
          typeof f.digest!=='string'||!/^[0-9a-f]{64}$/.test(f.digest)||
          !(r.side==='i'?f.role==='invoice':f.role==='order'||f.role==='payment'))fail('evidence');
       if(digests.has(f.digest))fail('repeat');
       bytes+=f.bytes;
       digests.add(f.digest);
       return {digest:f.digest,ext:f.ext,bytes:f.bytes,role:f.role};
     });
     ids.set(item.id,item);
     return item;
   });
   if(bytes>200*1024*1024)fail('bytes');
   const used=new Set();
   const groups=input.groups.map(g=>{
     if(!Array.isArray(g)||g.length<2||g.length>MAX)fail('group');
     const rows=g.map(id=>{
       if(!ids.has(id)||used.has(id))fail('group');
       used.add(id);return ids.get(id);
     });
     if(!amounts(rows).balanced)fail('balance');
     return g.slice();
   });
   return {format,title:text(input.title,64),items,groups};
 }
 const blank=(title='')=>({format,title,items:[],groups:[]});
 const remaining=data=>{
   const used=new Set(data.groups.flat());
   return data.items.filter(r=>!used.has(r.id));
 };
 function restore(str){
   if(typeof str!=='string'||str.length>1000000)fail('project');
   let data;
   try{data=JSON.parse(str.replace(/^\ufeff/,''));}catch{fail('project');}
   return validate(data);
 }
 const nextId=items=>1+Math.max(0,...items.map(x=>x.id));
 function addMany(data,side,rows){
   const first=nextId(data.items);
   return validate({...data,items:[...data.items,...rows.map((r,k)=>
     ({id:first+k,side,title:r.title,amount:r.amount,ref:r.ref||'',evidence:r.evidence||[]}))]});
 }
 function confirm(data,ids){
   return validate({...data,groups:[...data.groups,ids]});
 }
 // Edges contain either a single payment and up to three invoices or
 // a single invoice and two/three payments. Only positive values enter
 // the suggestion engine. Manual groups can include refunds on either side.
 function enumerate(items,pick,add){
   const p=items.filter(r=>r.side==='p'&&r.amount>0),i=items.filter(r=>r.side==='i'&&r.amount>0);
   const emit=(single,many,allowOne)=>{
     const targets=new Map();
     for(const r of single){
       if(!targets.has(r.amount))targets.set(r.amount,[]);
       targets.get(r.amount).push(r);
     }
     const ceiling=Math.max(0,...targets.keys());
     const sorted=many.slice().sort((a,b)=>a.amount-b.amount||a.id-b.id);
     const subset=[];
     function visit(start,sum,contains){
       for(let j=start;j<sorted.length;j++){
         const item=sorted[j],next=sum+item.amount;
         if(next>ceiling)break;
         const selected=contains||item.id===pick;
         subset.push(item.id);
         if((allowOne||subset.length>1)&&targets.has(next)){
           for(const s of targets.get(next)){
             if(pick!=null&&!selected&&s.id!==pick)continue;
             if(!add({ids:[s.id,...subset].sort((a,b)=>a-b),amount:next}))return false;
           }
         }
         if(subset.length<3&&!visit(j+1,next,selected))return false;
         subset.pop();
       }
       return true;
     }
     return visit(0,0,false);
   };
   return emit(p,i,true)&&emit(i,p,false);
 }
 function local(items,id,limit=80){
   const edges=[];
   const complete=enumerate(items,id,e=>{
     if(edges.length>=limit)return false;
     edges.push({...e,status:'local'});return true;
   });
   return {edges,complete};
 }
 // Exact set packing on one connected component. Choose a pivot record,
 // either leave it unmatched or commit one incident edge. This decomposition
 // counts every optimal partition once, including the empty one.
 function solve(ids,edges){
   const index=new Map(ids.map((id,j)=>[id,j]));
   const touching=ids.map(()=>[]);
   const scale=ids.length+1;
   const weighted=edges.map(e=>{
     const mask=e.ids.reduce((m,id)=>m|(1<<index.get(id)),0);
     const w={edge:e,mask,score:e.amount*scale+e.ids.length};
     for(const id of e.ids)touching[index.get(id)].push(w);
     return w;
   });
   const cache=new Map([[0,{score:0,ways:1n}]]);
   function best(mask){
     if(cache.has(mask))return cache.get(mask);
     if(cache.size>=65000)fail('complexity');
     const pivot=mask&-mask;
     let {score,ways}=best(mask^pivot);
     const pos=31-Math.clz32(pivot);
     for(const w of touching[pos]){
       if((mask&w.mask)!==w.mask)continue;
       const tail=best(mask^w.mask),candidate=tail.score+w.score;
       if(candidate>score){score=candidate;ways=tail.ways;}
       else if(candidate===score)ways+=tail.ways;
     }
     const answer={score,ways};cache.set(mask,answer);return answer;
   }
   const all=(1<<ids.length)-1,opt=best(all);
   const marks=weighted.map(w=>{
     const rest=best(all^w.mask);
     return rest.score+w.score!==opt.score?'other':rest.ways===opt.ways?'fixed':'choice';
   });
   edges.forEach((e,j)=>{e.status=marks[j];});
   return {amount:Math.floor(opt.score/scale),count:opt.score%scale,ways:opt.ways};
 }
 function suggest(items){
   const edges=[],byId=new Map(items.map(r=>[r.id,[]]));
   const complete=enumerate(items,null,e=>{
     if(edges.length>=EDGE_LIMIT)return false;
     edges.push(e);return true;
   });
   // A truncated list cannot justify uniqueness. Only provide on-demand
   // local options when a dense input crosses the global enumeration cap.
   if(!complete)return {dense:true,edges:[],byId,components:[],limited:true};
   for(const e of edges)for(const id of e.ids)byId.get(id).push(e);
   const seen=new Set(),components=[];
   let limited=false;
   for(const r of items){
     if(!byId.get(r.id).length||seen.has(r.id))continue;
     const ids=[r.id],group=new Set();
     seen.add(r.id);
     for(const i of ids)for(const e of byId.get(i)){
       if(group.has(e))continue;
       group.add(e);
       for(const j of e.ids)if(!seen.has(j)){seen.add(j);ids.push(j);}
     }
     const members=[...group];
     let optimum=null;
     if(ids.length<=18&&members.length<=100){
       try{optimum=solve(ids,members);}catch(err){if(err.code!=='complexity')throw err;}
     }
     if(!optimum){limited=true;members.forEach(e=>{e.status='local';});}
     components.push({ids,optimum});
   }
   const order={fixed:0,choice:1,other:2,local:3};
   const compare=(a,b)=>order[a.status]-order[b.status]||a.ids.length-b.ids.length||a.ids[0]-b.ids[0];
   edges.sort(compare);for(const list of byId.values())list.sort(compare);
   return {edges,byId,components,limited,dense:false};
 }
 return {MAX,fail,cents,decimal,fmt,total,amounts,blank,validate,restore,addMany,confirm,remaining,nextId,suggest,local,idOf};
})();
if(typeof module!=='undefined')module.exports=ReceiptMatch;
