'use strict';
const PairStats=((Input)=>{
 const check=(value,msg)=>{if(!value)throw Error(msg);};
 const cache=new Map();
 // Student t: substituting t = sqrt(df) tan(theta) gives a density
 // proportional to cos(theta)^(df-1). Integrate by the reduction formula.
 function central(t,df){
   const angle=Math.atan(t/Math.sqrt(df)),c=Math.cos(angle),s=Math.sin(angle);
   const odd=df%2===0;
   let num=odd?s:angle,den=odd?1:Math.PI/2,power=odd?c*c:c;
   for(let n=odd?3:2;n<df;n+=2){
     num=(s*power+(n-1)*num)/n;
     den=(n-1)*den/n;
     power*=c*c;
   }
   return num/den;
 }
 function critical(df){
   check(Number.isSafeInteger(df)&&df>=1&&df<=12000,'自由度越界');
   if(cache.has(df))return cache.get(df);
   let lo=0,hi=14;
   for(let i=0;i<52;i++){
     const x=(lo+hi)/2;
     if(central(x,df)<0.95)lo=x;else hi=x;
   }
   const result=(lo+hi)/2;cache.set(df,result);return result;
 }
 function sum(values){
   let total=0,error=0;
   for(const x of values){
     const y=total+x;
     error+=Math.abs(total)>=Math.abs(x)?total-y+x:x-y+total;
     total=y;
   }
   return total+error;
 }
 function summary(values){
   const n=values.length;
   if(!n)return null;
   const sorted=[...values].sort((a,b)=>a-b);
   const mean=sum(values)/n;
   const median=(sorted[(n-1)>>1]+sorted[n>>1])/2;
   let sd=null;
   if(n>1){
     const centered=values.map(x=>x-mean);
     const ss=sum(centered.map(x=>x*x))-sum(centered)**2/n;
     sd=sorted[0]===sorted.at(-1)?0:Math.sqrt(Math.max(0,ss)/(n-1));
   }
   return {n,mean,median,sd,min:sorted[0],max:sorted.at(-1)};
 }
 function interval(summary){
   if(!summary||!summary.sd)return null;
   const {n,mean,sd}=summary,half=critical(n-1)*sd/Math.sqrt(n);
   return [mean-half,mean+half];
 }
 // Subtract the decimal forms of the two parsed scores before rounding the
 // difference to a Number. A CSV export of 81.6 minus 80 should read 1.6.
 function difference(b,a){
   const parts=value=>{
     const [coef,exp='0']=String(value).split('e');
     const [whole,fraction='']=coef.split('.');
     return [BigInt(whole+fraction),Number(exp)-fraction.length];
   };
   const [x,p]=parts(b),[y,q]=parts(a),k=Math.min(p,q);
   const d=x*10n**BigInt(p-k)-y*10n**BigInt(q-k);
   return Number(String(d)+'e'+k);
 }
 function validate(data,c){
   check(data&&Array.isArray(data.headers)&&Array.isArray(data.rows),'请先载入表格');
   const valid=i=>Number.isInteger(i)&&i>=0&&i<data.headers.length;
   check(c&&valid(c.method)&&valid(c.metric),'请选择方案列和数值指标列');
   check(c.status===-1||valid(c.status),'请检查运行状态列');
   check(c.left&&c.right&&c.left!==c.right,'请从同一列选择两个不同方案');
   check([c.left,c.right].every(x=>data.rows.some(r=>r.cells[c.method]===x)),'所选方案不在当前数据中');
   check(Array.isArray(c.keys)&&c.keys.length&&Array.isArray(c.controls),'请至少选择一个配对依据，如随机种子或样本编号');
   const used=[c.method,c.metric,...c.keys,...c.controls,...(c.status>=0?[c.status]:[])];
   check(used.every(valid)&&new Set(used).size===used.length,'方案、指标、状态、配对和核对列不能重复选择');
   check(c.status<0||Array.isArray(c.ok)&&c.ok.length,'请勾选表示实验完成的状态，或明确选择不筛选状态');
   check(typeof c.lower==='boolean','请选择指标方向');
   return used;
 }
 function compare(data,c){
   const used=validate(data,c);
   const map=new Map(),unassigned=[],records=[],pairs=[],extra=[],units=new Set(),ok=new Set(c.ok||[]);
   const H=data.headers;
   const reasons=new Map();
   let other=0,failed=0,invalid=0,missing=0;
   const on=(cells,list)=>list.map(i=>cells[i]);
   for(const r of data.rows){
     const name=r.cells[c.method];
     const side=name===c.left?'a':name===c.right?'b':'';
     if(!side){other++;if(!name)missing++;continue;}
     const key=on(r.cells,c.keys);
     const done=c.status<0||ok.has(r.cells[c.status]);
     const m=Input.measure(r.cells[c.metric]);
     const rec={...r,key,side,done,m,index:records.length};
     records.push(rec);
     if(!done)failed++;
     else if(!m)invalid++;
     if(key.includes('')){unassigned.push(rec);continue;}
     const id=JSON.stringify(key);
     if(!map.has(id))map.set(id,{key,a:[],b:[],problems:[],all:[]});
     const g=map.get(id);g.all.push(rec);
     if(done){g[side].push(rec);if(m)units.add(m.percent);}
   }
   check(units.size<=1,'完成记录中同时有百分号和普通数字，请先统一整列单位，例如全部填写 82.5%');
   const percent=units.has(true);
   const mark=(r,reason,delta=null)=>{
     r.reason=reason;r.delta=delta;
     if(reason)reasons.set(reason,(reasons.get(reason)||0)+1);
   };
   for(const r of unassigned)mark(r,'缺配对值');
   for(const g of map.values()){
     for(const side of ['a','b']){
       const tag=side.toUpperCase();
       const rows=g[side];
       if(!rows.length)g.problems.push('缺 '+tag+' 的完成记录');
       else if(rows.length>1)g.problems.push(tag+' 有 '+rows.length+' 条完成记录');
       else if(!rows[0].m)g.problems.push(tag+' 指标无效');
     }
     if(!g.problems.length){
       const a=g.a[0],b=g.b[0];
       for(const col of c.controls){
         const x=a.cells[col],y=b.cells[col];
         if(!x||!y)g.problems.push(H[col]+' 缺值');
         else if(x!==y)g.problems.push(H[col]+' 不同');
       }
       if(!g.problems.length){
         const delta=difference(b.m.x,a.m.x);
         g.pair={key:g.key,a,b,delta,better:delta===0?'tie':(c.lower?delta<0:delta>0)?'b':'a'};
         pairs.push(g.pair);mark(a,'',delta);mark(b,'',delta);
       }
     }
     if(g.problems.length)extra.push(g);
     for(const r of g.all){
       if(!r.done)mark(r,'状态未入选');
       else if(!g.pair)mark(r,g.problems.join('、'));
     }
   }
   const a=summary(pairs.map(x=>x.a.m.x)),b=summary(pairs.map(x=>x.b.m.x));
   const diff=summary(pairs.map(x=>x.delta));
   const count=key=>pairs.filter(p=>p.better===key).length;
   const interval95=c.ci?interval(diff):null;
   const unused=H.flatMap((name,i)=>used.includes(i)?[]:[i]);
   const varies=unused.flatMap(i=>{
     const different=pairs.reduce((n,p)=>n+(p.a.cells[i]!==p.b.cells[i]?1:0),0);
     return different?[{col:i,different}]:[];
   });
   return {data,c,records,pairs,a,b,diff,interval95,percent,unassigned,extra,reasons,
      total:map.size,other,missing,failed,invalid,omitted:records.length-2*pairs.length,
      wins:count('b'),losses:count('a'),ties:count('tie'),varies};
 }
 function fmt(x,sign=false,places=3){
   if(x==null||!Number.isFinite(x))return '—';
   if(Object.is(x,-0)||x===0)return '0';
   const text=Math.abs(x)<0.5*Math.pow(10,-places)||Math.abs(x)>=1e6?
     x.toExponential(3):String(Number(x.toFixed(places)));
   return (sign&&x>0?'+':'')+text;
 }
 // Save column names, never column indices, so reordered exports can be reused.
 function rule(data,c){
   validate(data,c);
   const name=i=>data.headers[i];
   return JSON.stringify({schema:'CampusKit/pair-rule/1',
     method:name(c.method),metric:name(c.metric),keys:c.keys.map(name),controls:c.controls.map(name),
     status:c.status<0?null:name(c.status),ok:c.status<0?[]:c.ok,
     left:c.left,right:c.right,lower:c.lower},null,2);
 }
 function loadRule(data,raw){
   let p;
   try{p=JSON.parse(raw.replace(/^\ufeff/,''));}catch{throw Error('请载入由本工具导出的规则 JSON');}
   check(p&&p.schema==='CampusKit/pair-rule/1'&&['keys','controls','ok'].every(k=>Array.isArray(p[k])&&p[k].every(s=>typeof s==='string')),'规则格式有误');
   const id=name=>{
     const pos=data.headers.indexOf(name);
     check(pos>=0,'原表缺少规则列 '+String(name).slice(0,130)+'，请检查表头');
     return pos;
   };
   const c={method:id(p.method),metric:id(p.metric),keys:p.keys.map(id),controls:p.controls.map(id),
     status:p.status===null?-1:id(p.status),ok:p.ok,left:p.left,right:p.right,lower:p.lower,ci:false};
   validate(data,c);
   if(c.status>=0){
     const actual=new Set(Input.values(data,c.status));
     check(c.ok.some(s=>actual.has(s)),'当前数据中没有规则指定的入选状态，请人工核对');
   }
   return c;
 }
 return {compare,summary,critical,interval,fmt,rule,loadRule};
})(typeof module!=='undefined'?require('./input.js'):PairInput);
if(typeof module!=='undefined')module.exports=PairStats;
