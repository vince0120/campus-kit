'use strict';
// Count and display all ways to interleave ordered sides. There is no
// probability model. A missing position never defaults to the last sheet.
const SheetPair=(()=>{
 const limits={sheets:120,source:264,bytes:90*1024*1024,file:55*1024*1024,output:140*1024*1024,pixels:32000000};
 const guard=(ok,key='state',detail={})=>{if(!ok)throw Object.assign(Error(key),{reason:key,...detail});};
 const int=(v,a,b,key='state')=>{guard(Number.isInteger(v)&&v>=a&&v<=b,key);return v;};
 const mark=v=>['blank','skip'].includes(v);
 const id=v=>typeof v==='string'&&/^[ABR][1-9]\d{0,2}$/.test(v);
 const span=(n,first=1)=>Array.from({length:n},(_,i)=>first+i);
 function choose(n,k){
   int(n,0,limits.sheets);int(k,0,n);
   let ret=1n;
   for(let i=1;i<=Math.min(n-k,k);i++)ret=ret*BigInt(n+1-i)/BigInt(i);
   return ret;
 }
 function solve(n,order,pins={},marks={}){
   int(n,1,limits.sheets,'count');
   guard(order.every(id)&&new Set(order).size===order.length);
   const slots=span(n).map(sheet=>({sheet,kind:'open',ids:[],empty:true}));
   const page={},fixed=[];
   for(const [key,token] of Object.entries(marks)){
     const k=int(Number(key),1,n,'slot');
     guard(String(k)===key&&(mark(token)||id(token)&&token.startsWith('R')),'slot');
     const s=slots[k-1];s.mark=token;
     if(mark(token))s.kind=token;
     else{
       guard(!fixed.includes(token));fixed.push(token);s.kind='patch';
       s.ids=[token];s.empty=false;page[token]=[k];
     }
   }
   const free=slots.filter(s=>!s.mark).map(s=>s.sheet);
   guard(free.length>=order.length,'tooMany',{extra:order.length-free.length});
   const anchors=Object.entries(pins).map(([code,k])=>{
     const i=order.indexOf(code),j=free.indexOf(k);
     guard(i>=0,'pin',{code});guard(j>=0,'collision',{sheet:k,code});
     return {i,j,code};
   }).sort((a,b)=>a.i-b.i);
   const blocks=[];let i0=0,j0=0,ways=1n;
   for(const a of anchors.concat({i:order.length,j:free.length})){
     const count=a.i-i0,room=a.j-j0;
     guard(room>=count,'cross',{code:a.code,count,room});
     const holes=room-count;
     const ids=order.slice(i0,a.i),sheets=free.slice(j0,a.j);
     const options=choose(room,count);ways*=options;
     if(room)blocks.push({ids,sheets,holes,ways:options});
     for(let i=0;i<count;i++){
       // This item must leave room for its predecessors and successors.
       const k=ids[i];page[k]=sheets.slice(i,i+holes+1);
       for(const sheet of page[k])slots[sheet-1].ids.push(k);
     }
     for(let j=0;j<room;j++){
       const s=slots[sheets[j]-1];
       s.empty=holes>0;
       s.kind=!count?'gap':!holes?'placed':'uncertain';
     }
     if(a.code){
       const k=free[a.j];page[a.code]=[k];
       Object.assign(slots[k-1],{kind:'pin',ids:[a.code],empty:false});
     }
     i0=a.i+1;j0=a.j+1;
   }
   return {n,slots,page,blocks,ways,gaps:free.length-order.length,order:order.slice()};
 }
 const pile=list=>({order:list.slice(),pins:{},marks:{},parked:[]});
 function start(a,b,count=Math.max(a.length,b.length)){
   const state={count,sides:[pile(a),pile(b)],turn:{},omit:[]};
   analyze(state);return state;
 }
 const active=s=>s.order.filter(code=>!s.parked.includes(code));
 const rotation=(v=0)=>(int(v/90,-4,4,'angle')*90+360)%360;
 function analyze(state){
   guard(state&&state.sides?.length===2);
   const n=int(state.count,1,limits.sheets,'count');
   const all=[],sides=state.sides.map((side,sideNo)=>{
     const {pins,order,marks,parked}=side;
     guard(order.every(id)&&parked.every(p=>order.includes(p)));
     guard(new Set(parked).size===parked.length);
     all.push(...order,...Object.values(marks).filter(id));
     try{return solve(n,active(side),pins,marks);}
     catch(e){e.side=sideNo;throw e;}
   });
   guard(all.length<=limits.source&&new Set(all).size===all.length,'source');
   for(const [code,v] of Object.entries(state.turn)){
     guard(all.includes(code));rotation(v);
   }
   guard(state.omit.every(v=>all.includes(v))&&new Set(state.omit).size===state.omit.length);
   const gaps=sides[0].gaps+sides[1].gaps,ways=sides[0].ways*sides[1].ways;
   const records=[];let emitted=0;
   for(let k=0;k<n;k++)for(const side of [0,1]){
     const slot=sides[side].slots[k];
     const code=!slot.empty&&slot.ids.length===1?slot.ids[0]:null;
     const skip=slot.kind==='skip'||!!code&&state.omit.includes(code);
     const blank=slot.kind==='blank';
     const row={sheet:k+1,face:k*2+side+1,side,kind:slot.kind,code,skip,blank,rotation:code?rotation(state.turn[code]):0,
       out:(gaps===0&&!skip&&(code||blank))?++emitted:null};
     records.push(row);
   }
   const real=records.filter(r=>r.out&&r.code);
   const files=records.filter(r=>r.out);
   const ready=!gaps&&!!real.length;
   return {n,all,records,sides,gaps,ways,emitted,files,ready,real,
     parked:state.sides.flatMap(s=>s.parked),skipped:records.filter(r=>r.skip),blanks:records.filter(r=>r.blank)};
 }
 function change(input,op){
   const b=structuredClone(input),{key,code,sheet}=op;
   const side=op.side===undefined?null:b.sides[int(op.side,0,1)];
   const list=side?active(side):[];
   const slot=()=>int(sheet,1,b.count,'slot');
   const found=()=>guard(list.includes(code),'state');
   switch(key){
     case 'count':
       b.count=int(op.value,1,limits.sheets,'count');break;
     case 'pin':
       found();if(sheet===null)delete side.pins[code];else side.pins[code]=slot();break;
     case 'pinList':
       guard(op.entries.length===list.length,'entries');
       side.pins={};
       op.entries.forEach((v,i)=>{if(v!==null)side.pins[list[i]]=int(v,1,b.count,'slot');});break;
     case 'unpin':
       side.pins={};break;
     case 'reverse':
       side.order.reverse();side.pins={};break;
     case 'shift':{
       found();
       const j=int(op.index,0,list.length-1,'slot'),i=list.indexOf(code);
       list.splice(i,1);list.splice(j,0,code);
       let k=0;side.order=side.order.map(c=>side.parked.includes(c)?c:list[k++]);
       delete side.pins[code];break;
     }
     case 'mark':{
       slot();
       const before=side.marks[sheet];
       if(id(before)){
         delete b.turn[before];b.omit=b.omit.filter(c=>c!==before);
       }
       if(op.value===null)delete side.marks[sheet];
       else side.marks[sheet]=op.value;break;
     }
     case 'park':
       found();delete side.pins[code];
       b.omit=b.omit.filter(v=>v!==code);side.parked.push(code);break;
     case 'restore':
       guard(side.parked.includes(code));side.parked=side.parked.filter(v=>v!==code);break;
     case 'omit':
       b.omit=b.omit.includes(code)?b.omit.filter(c=>c!==code):b.omit.concat(code);break;
     case 'rotate':
       b.turn[code]=rotation(rotation(b.turn[code])+rotation(op.value)-360);break;
     case 'rotatePile':
       for(const c of side.order)b.turn[c]=rotation(rotation(b.turn[c])+rotation(op.value)-360);
       break;
     default:guard(false);
   }
   analyze(b);return b;
 }
 function attempt(b,op){try{return change(b,op);}catch{return null;}}
 function anchors(text,side,count,mode='sheet'){
   guard(typeof text==='string'&&text.length<=2048&&[0,1].includes(side));
   const fields=text.trim().normalize('NFKC').split(/[\s,、，]+/);
   return fields.map((str,i)=>{
     if(/^[-?＿_]$/.test(str))return null;
     guard(/^\d{1,3}$/.test(str),'numbers',{at:i+1});
     const value=Number(str);
     if(mode==='face'){
       guard((value-1)%2===side,'parity',{at:i+1});
       return int(Math.ceil(value/2),1,count,'slot');
     }
     return int(value,1,count,'slot');
   });
 }
 // A source manifest contains no file paths or detected page text.
 function manifest(state,pages){
   const s=analyze(state);
   guard(s.ready,'incomplete');
   const rows=['sheet,side,face,source,rotation_cw,action,output_page,file_in_selection,page_in_file'];
   const origin=code=>{
     const entry=code&&pages?.get(code);
     if(!entry||entry.kind==='sample')return ['',''];
     return [int(entry.part,1,limits.source),int(entry.at,1,limits.source)];
   };
   for(const p of s.records){
     const action=p.skip?'omit':p.blank?'insert_blank':p.kind==='patch'?'rescan':'keep';
     rows.push([p.sheet,p.side?'back':'front',p.face,p.code||'',p.rotation,action,p.out||'',...origin(p.code)].join(','));
   }
   for(const c of s.parked)rows.push([null,null,null,c,rotation(state.turn[c]),'set_aside',null,...origin(c)].join(','));
   return rows.join('\r\n')+'\r\n';
 }
 return {limits,guard,int,span,id,mark,choose,solve,start,active,rotation,analyze,change,attempt,anchors,manifest};
})();
if(typeof module==='object')module.exports=SheetPair;
