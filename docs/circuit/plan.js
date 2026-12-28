'use strict';
const LabPlan=((C)=>{
 const {MAX_G,MAX_S,MAX_R}=C;
 const flat=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const copy=grid=>grid.map(row=>row.slice());
 const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
 const check=(ok,code='settings')=>{if(!ok)throw Object.assign(Error(code),{code});};
 const key=s=>String.fromCharCode(s+65);
 const name=g=>'G'+(g+1);
 const clock=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
 const time=(p,r)=>p.start+r*(p.run+p.gap);
 const range=(p,r)=>clock(time(p,r))+'–'+clock(time(p,r)+p.run);
 const end=(p,n)=>time(p,n)-p.gap;
 const rounds=p=>p.c[0].length;
 const fixed=p=>p.past[0]?.length||0;
 const validateTime=(p,n)=>{
   check(int(p.start,0,1439)&&int(p.run,1,180)&&int(p.gap,0,60),'time');
   check(end(p,n)<=1440,'midnight');
 };
 const cleanLabel=s=>{
   check(typeof s==='string'&&Array.from(s).length<=28&&!/[\p{Cf}\p{Cc}]/u.test(s),'name');
   return s.trim();
 };
 function sample(){
   return {v:1,g:6,start:510,run:15,gap:3,base:[2,2,2,2],past:[],prior:[],demo:true,
     c:[[2,0,2,2],[2,2,2,2],[2,2,2,2],[2,2,2,2]],labels:['','','',''],groups:[]};
 }
 function read(obj){
   check(obj?.v===1&&Array.isArray(obj.past)&&Array.isArray(obj.prior),'file');
   C.validate(obj.g,obj.c,obj.past);
   const {v,g,start,run,gap,c,base,labels,groups,past,prior}=obj;
   validateTime(obj,c[0].length);
   check(Array.isArray(base)&&base.length===c.length&&Array.from(base).every(v=>int(v,1,MAX_G)));
   check(Array.isArray(labels)&&labels.length===c.length&&Array.isArray(groups)&&(groups.length===0||groups.length===g),'name');
   const cleanGroups=Array.from(groups,cleanLabel);
   check(cleanGroups.every(Boolean)&&new Set(cleanGroups).size===cleanGroups.length,'groups');
   const same=prior.length===g&&prior.every(row=>Array.isArray(row)&&row.length===c[0].length&&row.every(s=>int(s,-1,c.length-1)));
   return {v,g,start,run,gap,c:copy(c),base:base.slice(),labels:Array.from(labels,cleanLabel),groups:cleanGroups,
     past:copy(past),prior:same&&past.length?copy(prior):[],demo:obj.demo===true};
 }
 function settings(p,options){
   const {g,r,start,run,gap,base,groups,labels}=options;
   const lock=fixed(p);
   check(int(g,1,MAX_G)&&int(r,1,MAX_R)&&int(base.length,1,MAX_S));
   if(lock)check(g===p.g&&r>=lock&&base.length===p.base.length&&start===p.start&&gap===p.gap&&run===p.run,'prefix');
   const c=base.map((b,s)=>flat(r,t=>{
     const old=p.c[s]?.[t];
     return old!==undefined&&(t<lock||old!==p.base[s])?old:b;
   }));
   const prior=p.prior.map(row=>flat(r,t=>row[t]??-1));
   return read({...p,g,start,run,gap,base,groups,labels,c,prior,demo:false});
 }
 function more(p,delta){
   check(int(delta,1,MAX_R-rounds(p)),'rounds');
   const c=p.c.map((row,s)=>row.concat(Array(delta).fill(p.base[s])));
   return read({...p,c,prior:p.prior.map(row=>row.concat(Array(delta).fill(-1))),demo:false});
 }
 function amend(p,changes){
   const c=copy(p.c);
   for(const {s,r,cap} of changes){
     check(int(r,fixed(p),rounds(p)-1)&&int(s,0,c.length-1),'prefix');
     check(int(cap,0,MAX_G),'cap');
     c[s][r]=cap;
   }
   return read({...p,c,demo:false});
 }
 function freeze(p,table,n){
   check(int(n,0,rounds(p)),'prefix');
   if(!n)return read({...p,past:[],prior:[],demo:false});
   check(Array.isArray(table)&&C.verify(p.g,p.c,table,p.past),'prefix');
   return read({...p,past:table.map(row=>row.slice(0,n)),prior:copy(table),demo:false});
 }
 const solve=(p,budget)=>C.solve(p.g,p.c,{baseline:p.base,prefix:p.past,prior:p.prior,budget});

 // The class link stores times and the round index of each station on each
 // route. Never serialize names, configuration objects, notes or file paths.
 const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
 const tally=values=>values.reduce((k,v)=>(k*257+v+1)%65521,23);
 const tag=n=>n.toString(16).toUpperCase().padStart(4,'0');
 function token(p,table){
   check(C.verify(p.g,p.c,table,p.past),'route');
   const values=[1,p.g,p.c.length,rounds(p),p.start>>>8,p.start&255,p.run,p.gap];
   const entries=table.flatMap(row=>p.c.map((_,s)=>row.indexOf(s)));
   const sum=tally(values.concat(entries)),data=[...values,sum>>>8,sum&255];
   let carry=0,bits=0,str='';
   function add(number,n){
     carry=(carry<<n)|number;bits+=n;
     while(bits>=6){bits-=6;str+=alpha[(carry>>>bits)&63];}
   }
   data.forEach(x=>add(x,8));entries.forEach(x=>add(x,5));
   if(bits)str+=alpha[(carry<<(6-bits))&63];
   return {id:tag(sum),code:str};
 }
 function decode(str){
   check(typeof str==='string'&&str.length<=660&&/^[a-zA-Z0-9_-]+$/.test(str),'route');
   let carry=0,bits=0,i=0;
   function take(n){
     while(bits<n){
       check(i<str.length,'route');
       carry=(carry<<6)|alpha.indexOf(str[i++]);bits+=6;
     }
     bits-=n;
     return (carry>>>bits)&((1<<n)-1);
   }
   const header=flat(8,()=>take(8));
   const [v,g,s,r,hi,lo,run,gap]=header;
   const sum=take(16);
   check(v===1&&int(g,1,MAX_G)&&int(s,1,MAX_S)&&int(r,s,MAX_R),'route');
   const p={start:256*hi+lo,run,gap,g,s,r,id:tag(sum)};
   validateTime(p,r);
   const values=header.slice();
   p.table=flat(g,()=>{
     const row=Array(r).fill(-1);
     for(let k=0;k<s;k++){
       const j=take(5);check(j<r&&row[j]===-1,'route');
       values.push(j);row[j]=k;
     }
     return row;
   });
   check(i===str.length&&(carry&((1<<bits)-1))===0&&tally(values)===sum,'route');
   return p;
 }
 const link=(code,en)=>'https://vince0120.github.io/campus-kit/circuit/'+(en?'?lang=en':'')+'#route='+code;
 function csv(rows){
   const cell=v=>{
     const value=String(v).replace(/[\r\n\t]/g,' ').trim();
     return '"'+(/^[=+\-@＝＋－＠]/u.test(value)?"'":'')+value.replaceAll('"','""')+'"';
   };
   return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 }
 return {key,name,clock,time,range,end,rounds,fixed,sample,read,settings,more,amend,freeze,solve,token,decode,link,csv};
})(typeof module!=='undefined'?require('./rotation.js'):LabCircuit);
if(typeof module!=='undefined')module.exports=LabPlan;
