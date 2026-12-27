'use strict';
// A closed expression grammar. Each scalar carries SI dimensions, its
// gradient and a Hessian in the original input coordinates.
const MeasureMath=(()=>{
 const fail=(code,info='')=>{throw Object.assign(Error(code+' '+info),{code,info:String(info)});};
 const check=(ok,code,info)=>{if(!ok)fail(code,info);};
 const finite=(n,info)=>{check(Number.isFinite(n),'range',info);return n;};
 const numberPattern=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;
 const canon=s=>String(s).replace(/−/g,'-').replace(/[×·⋅]/g,'*').replace(/÷/g,'/').trim();
 function number(s){
   s=canon(s);const body=s.replace(/^[+-]/,'');
   check(body.length>0&&body.length<48&&body.match(numberPattern)?.[0]===body,'number',s.slice(0,28));
   const v=Number(s);
   check(Number.isFinite(v)&&Math.abs(v)<=1e60&&(!/[1-9]/.test(body.split(/[eE]/)[0])||Math.abs(v)>=1e-60),'range',s.slice(0,28));
   return v;
 }
 const base=['kg','m','s','A','K','mol','cd'];
 const zero=[0,0,0,0,0,0,0];
 const same=(x,y)=>x.every((v,i)=>v===y[i]);
 const compose=(x,y,k=1)=>x.map((v,i)=>v+k*y[i]);
 const unitMap=new Map();
 function define(names,scale,...dim){
   const d=zero.map((_,i)=>dim[i]||0);
   for(const name of names.split(' '))unitMap.set(name,{d,scale});
 }
 define('1 rad',1);define('%',.01);define('deg °',Math.PI/180);define('mrad',.001);
 define('kg',1,1);define('g',1e-3,1);define('mg',1e-6,1);define('ug',1e-9,1);
 define('m',1,0,1);define('km',1000,0,1);define('dm',.1,0,1);define('cm',.01,0,1);
 define('mm',.001,0,1);define('um',1e-6,0,1);define('nm',1e-9,0,1);
 define('L l',.001,0,3);define('mL ml',1e-6,0,3);define('uL ul',1e-9,0,3);
 define('s',1,0,0,1);define('ms',.001,0,0,1);define('us',1e-6,0,0,1);define('ns',1e-9,0,0,1);
 define('min',60,0,0,1);define('h',3600,0,0,1);
 define('K',1,0,0,0,0,1);define('mol',1,0,0,0,0,0,1);define('cd',1,0,0,0,0,0,0,1);
 define('bar',1e5,1,-1,-2);
 const derived={
   A:[0,0,0,1],Hz:[0,0,-1],N:[1,1,-2],Pa:[1,-1,-2],J:[1,2,-2],W:[1,2,-3],
   V:[1,2,-3,-1],C:[0,0,1,1],ohm:[1,2,-3,-2],F:[-1,-2,4,2],H:[1,2,-2,-2],
   T:[1,0,-2,-1],Wb:[1,2,-2,-1],S:[-1,-2,3,2]
 };
 for(const [name,d] of Object.entries(derived))for(const [prefix,scale] of Object.entries({'':1,p:1e-12,n:1e-9,u:1e-6,m:1e-3,k:1e3,M:1e6,G:1e9})){
   define(prefix+name,scale,...d);
 }
 const names=[...unitMap.keys()];
 function dimensions(d){
   if(same(d,zero))return '1';
   for(const name of names){
     const u=unitMap.get(name);
     if(u.scale===1&&same(d,u.d))return name==='ohm'?'Ω':name;
   }
   return base.map((s,i)=>d[i]?s+(d[i]===1?'':'^'+d[i]):'').filter(Boolean).join('*');
 }
 function unit(s=''){
   check(typeof s==='string'&&s.length<=64,'unit',String(s).slice(0,40));
   const text=canon(s).replace(/[µμ]/g,'u').replace(/[ΩΩ]/g,'ohm').replace(/²/g,'^2').replace(/³/g,'^3').replace(/\s*([*/^])\s*/g,'$1')||'1';
   const parts=text.split(/([*/])/);let scale=1,d=zero;
   check(parts.length<28,'unit',text);
   for(let i=0;i<parts.length;i+=2){
     const m=/^([A-Za-z%°]+|1)(?:\^([+-]?\d{1,2}))?$/.exec(parts[i]);
     const u=m&&unitMap.get(m[1]);check(u,'unit',parts[i]||text);
     const k=(parts[i-1]==='/'?-1:1)*Number(m[2]||1);
     check(k&&Math.abs(k)<=12,'unit',text);
     d=compose(d,u.d,k);scale*=u.scale**k;
     check(scale>=1e-60&&scale<=1e60,'range',text);
   }
   return {d,scale,name:s.trim()||'1'};
 }
 const functions=['sqrt','exp','log','ln','log10','sin','cos','tan','abs'];
 const valid=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z_0-9]{0,11}$/.test(s)&&![...functions,'pi','PI'].includes(s);

 function compile(input){
   check(typeof input==='string'&&input.length<=240,'formula');
   let text=canon(input).replace(/π/g,'pi');
   const tokens=[],used=new Set();
   while(text){
     const match=text.match(numberPattern)||text.match(/^[A-Za-z][A-Za-z0-9_]*/)||text.match(/^[()+*/^-]/);
     check(match&&tokens.length<150,'formula',text.slice(0,18));
     tokens.push(match[0]);text=text.slice(match[0].length).trimStart();
   }
   let i=0;
   const take=word=>tokens[i]===word&&!!(++i);
   const expect=word=>check(take(word),'formula',tokens[i]||word);
   function atom(){
     if(take('(')){const a=add();expect(')');return a;}
     const word=tokens[i++];
     check(word,'formula','…');
     if(word==='pi'||word==='PI')return {op:'const',value:Math.PI};
     if(functions.includes(word)){
       expect('(');const a=add();expect(')');return {op:word,a};
     }
     if(valid(word)){used.add(word);return {op:'input',name:word};}
     check(numberPattern.test(word),'formula',word);
     return {op:'const',value:number(word)};
   }
   function unary(){
     if(take('+'))return unary();
     if(take('-'))return {op:'neg',a:unary()};
     const a=atom();
     if(!take('^'))return a;
     const par=take('('),sign=take('-')?-1:1;
     if(sign===1)take('+');
     const token=tokens[i++];
     check(/^\d{1,2}$/.test(token)&&Number(token)<=12,'exponent',token);
     if(par)expect(')');
     return {op:'pow',a,k:sign*Number(token)};
   }
   function join(child,ops){
     let a=child();
     while(ops.includes(tokens[i])){const op=tokens[i++];a={op,a,b:child()};}
     return a;
   }
   const mul=()=>join(unary,['*','/']),add=()=>join(mul,['+','-']);
   const tree=add();check(i===tokens.length,'formula',tokens[i]);
   return {tree,used:[...used]};
 }
 // g and h are in user-entered units. Scale SI intermediate results only
 // at the leaves and once for the requested display unit.
 function evaluate(plan,inputs,output='',sigma=()=>0){
   const n=inputs.length,rows=new Map(inputs.map((v,i)=>[v.name,i])),alerts=new Set();
   const make=(v,d,g,h)=>{
     check(Number.isFinite(v)&&g.every(Number.isFinite)&&h.every(Number.isFinite)&&d.every(k=>Math.abs(k)<=60),'range');
     return {v,d,g,h};
   };
   const constant=v=>make(v,zero,Array(n).fill(0),Array(n*n).fill(0));
   function unary(a,v,d,first,second=0){
     return make(v,d,a.g.map(g=>g*first),a.h.map((h,k)=>first*h+second*a.g[Math.floor(k/n)]*a.g[k%n]));
   }
   function product(a,b){
     return make(a.v*b.v,compose(a.d,b.d),a.g.map((g,i)=>g*b.v+a.v*b.g[i]),
       a.h.map((h,k)=>{
         const i=Math.floor(k/n),j=k%n;
         return h*b.v+a.v*b.h[k]+a.g[i]*b.g[j]+a.g[j]*b.g[i];
       }));
   }
   const near=(a,op)=>{
     const u=sigma(a.g);
     if(u&&Math.abs(a.v)<=2*u)alerts.add(op);
   };
   function pow(a,k){
     if(k<=0)check(a.v!==0,'domain',k?'1/0':'0^0');
     if(k<0)near(a,'divide');
     if(k===0)return constant(1);
     if(k===1)return a;
     const v=a.v**k;
     check(!a.v||v!==0,'range','^');
     return unary(a,v,a.d.map(i=>i*k),k*a.v**(k-1),k*(k-1)*a.v**(k-2));
   }
   function calc(t){
     const {op}=t;
     if(op==='const')return constant(t.value);
     if(op==='input'){
       const i=rows.get(t.name);check(i!==undefined,'unknown',t.name);
       const {average,unit}=inputs[i];
       const x=constant(average*unit.scale);x.d=unit.d;x.g[i]=unit.scale;
       return x;
     }
     const a=calc(t.a),b=t.b?calc(t.b):null,x=a.v;
     if(op==='+'||op==='-'){
       check(same(a.d,b.d),'sumUnit',dimensions(a.d)+' '+op+' '+dimensions(b.d));
       const sign=op==='+'?1:-1;
       return make(x+sign*b.v,a.d,a.g.map((v,i)=>v+sign*b.g[i]),a.h.map((v,i)=>v+sign*b.h[i]));
     }
     if(op==='neg')return unary(a,-x,a.d,-1);
     if(op==='*')return product(a,b);
     if(op==='/'){
       check(b.v!==0,'domain','1/0');near(b,'divide');
       const y=x/b.v;
       // Differentiate y*b=a directly so x/x cancels exactly.
       const g=a.g.map((v,i)=>(v-y*b.g[i])/b.v);
       return make(y,compose(a.d,b.d,-1),g,a.h.map((v,k)=>{
         const i=Math.floor(k/n),j=k%n;
         return (v-y*b.h[k]-g[i]*b.g[j]-g[j]*b.g[i])/b.v;
       }));
     }
     if(op==='pow')return pow(a,t.k);
     if(op==='abs'){
       check(x!==0,'domain','abs(0)');near(a,'corner');
       return unary(a,Math.abs(x),a.d,Math.sign(x));
     }
     if(op==='sqrt'){
       check(x>0,'domain','sqrt');
       check(a.d.every(v=>v%2===0),'rootUnit',dimensions(a.d));
       near(a,'root');const y=Math.sqrt(x);
       return unary(a,y,a.d.map(k=>k/2),.5/y,-.25/(x*y));
     }
     check(same(a.d,zero),'unitless',op);
     if(op==='sin')return unary(a,Math.sin(x),zero,Math.cos(x),-Math.sin(x));
     if(op==='cos')return unary(a,Math.cos(x),zero,-Math.sin(x),-Math.cos(x));
     if(op==='tan'){
       const y=Math.tan(x),c=Math.cos(x);
       check(Math.abs(c)>1e-12,'domain','tan');
       if(Math.asin(Math.abs(c))<=2*sigma(a.g))alerts.add('pole');
       return unary(a,y,zero,1+y*y,2*y*(1+y*y));
     }
     if(op==='exp'){
       const y=Math.exp(x);check(y>0,'range',op);
       return unary(a,y,zero,y,y);
     }
     if(['log','ln','log10'].includes(op)){
       check(x>0,'domain',op);near(a,'root');
       const k=op==='log10'?Math.LN10:1;
       return unary(a,Math.log(x)/k,zero,1/(k*x),-1/(k*x*x));
     }
     fail('formula',op);
   }
   const result=calc(plan.tree);
   const target=output.trim()?unit(output):{name:dimensions(result.d),d:result.d,scale:1};
   check(same(result.d,target.d),'outUnit',dimensions(result.d)+' → '+target.name);
   const y=unary(result,result.v/target.scale,target.d,1/target.scale);
   return {...y,unit:target.name,alerts:[...alerts]};
 }
 return {check,fail,finite,number,unit,dimensions,valid,compile,evaluate,names};
})();
if(typeof module!=='undefined')module.exports=MeasureMath;
