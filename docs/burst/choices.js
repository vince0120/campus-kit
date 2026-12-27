'use strict';
const BurstChoices=((G)=>{
 const {check,limits}=G;
 const roles=['none','wide','moment','detail','group','poster'];
 const thresholds=[.78,.83,.91,1];
 const code=/^[a-f0-9]{16}$/;
 const schema='CampusKit/burst/1';
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');
 function fresh(n,key=random()){
   check(Number.isInteger(n)&&n>0&&n<=limits.count&&code.test(key),'count');
   return {key,threshold:.83,target:Math.min(6,n),roles:new Array(n).fill('none'),picks:[],aside:[],votes:[]};
 }
 function change(s,i,decision){
   check(Number.isInteger(i)&&i>=0&&i<s.roles.length&&['pick','aside','clear'].includes(decision),'index');
   if(decision==='pick'&&s.picks.includes(i)||decision==='aside'&&s.aside.includes(i))decision='clear';
   const picks=s.picks.filter(v=>v!==i),aside=s.aside.filter(v=>v!==i);
   if(decision==='pick'){check(picks.length<limits.chosen,'many');picks.push(i);}
   if(decision==='aside')aside.push(i);
   return {...s,picks,aside};
 }
 function move(s,i,to){
   check(s.picks.includes(i)&&Number.isInteger(to)&&to>=0&&to<s.picks.length,'index');
   const order=s.picks.filter(v=>v!==i);
   order.splice(to,0,i);
   return {...s,picks:order};
 }
 function assign(s,i,role){
   check(roles.includes(role)&&Number.isInteger(i)&&i>=0&&i<s.roles.length,'index');
   const a=s.roles.slice();a[i]=role;
   return {...s,roles:a};
 }
 function stats(s,groups){
   const chosen=new Set(s.picks),aside=new Set(s.aside);
   const status=s.roles.map((_,i)=>chosen.has(i)?'pick':aside.has(i)?'aside':'open');
   const missing=groups.filter(group=>group.every(i=>!chosen.has(i))&&group.some(i=>!aside.has(i)));
   const excess=groups.filter(group=>group.filter(i=>chosen.has(i)).length>=2);
   const counts=roles.map(r=>s.picks.filter(i=>s.roles[i]===r).length);
   const ratings=status.map(()=>0);
   s.votes.forEach(v=>v.ids.forEach(i=>ratings[i]++));
   return {missing,excess,counts,status,ratings,open:status.filter(v=>v==='open').length};
 }
 function validateList(ids,n,max,why){
   check(Array.isArray(ids)&&ids.length<=max&&new Set(ids).size===ids.length&&ids.every(i=>Number.isSafeInteger(i)&&i>=0&&i<n),why);
   return ids.slice();
 }
 // One response ID per opened ballot. A change by the same respondent must
 // be reviewed, not counted twice. The code is a convenience, not identity.
 function vote(s,line){
   check(typeof line==='string'&&line.length<=640,'vote');
   const m=/^BP1:([a-f0-9]{16}):([a-f0-9]{16}):([0-9]{1,3}(?:,[0-9]{1,3})*)$/.exec(line.trim());
   check(m,'vote');check(m[1]===s.key,'batch');
   const ids=validateList(m[3].split(',').map(t=>+t-1),s.roles.length,limits.chosen,'vote');
   const old=s.votes.find(v=>v.id===m[2]);
   if(old)check(old.ids.join(',')!==ids.join(','),'duplicate');
   check(old||s.votes.length<100,'full');
   return {id:m[2],ids,replaces:!!old};
 }
 function addVote(s,code,replace=false){
   const v=vote(s,code);
   check(!v.replaces||replace,'replace');
   return {...s,votes:[...s.votes.filter(t=>t.id!==v.id),{id:v.id,ids:v.ids}]};
 }
 function backup(s,items){
   check(items.length===s.roles.length&&items.every(x=>x.digest),'fingerprint');
   return JSON.stringify({schema,files:items.map(x=>x.digest),...s},null,1);
 }
 function restore(text,items){
   let d;
   try{d=JSON.parse(text.replace(/^\ufeff/,''));}catch{G.fail('backup');}
   const n=items.length,must=v=>check(v,'backup');
   must(d?.schema===schema&&Array.isArray(d.files)&&d.files.length<=limits.count&&
     d.files.every(v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)));
   check(d.files.length===n,'different');
   const map=new Map();
   items.forEach((item,i)=>{
     check(item.digest,'fingerprint');
     if(!map.has(item.digest))map.set(item.digest,[]);
     map.get(item.digest).push(i);
   });
   const order=d.files.map(v=>{
     const i=map.get(v)?.shift();
     check(i!==undefined,'different');return i;
   });
   must(n&&typeof d.key==='string'&&code.test(d.key)&&thresholds.includes(d.threshold)&&
     Number.isInteger(d.target)&&d.target>=1&&d.target<=Math.min(n,limits.chosen));
   must(Array.isArray(d.roles)&&d.roles.length===n&&d.roles.every(r=>roles.includes(r)));
   const picks=validateList(d.picks,n,limits.chosen,'backup'),aside=validateList(d.aside,n,n,'backup');
   must(!picks.some(i=>aside.includes(i))&&Array.isArray(d.votes)&&d.votes.length<=100);
   const ids=new Set();
   const votes=d.votes.map(v=>{
     must(typeof v?.id==='string'&&code.test(v.id)&&!ids.has(v.id));ids.add(v.id);
     const list=validateList(v.ids,n,limits.chosen,'backup');
     must(list.length);return {id:v.id,ids:list};
   });
   return {order,state:{key:d.key,threshold:d.threshold,target:d.target,roles:d.roles,picks,aside,votes}};
 }
 return {roles,thresholds,fresh,change,move,assign,stats,vote,addVote,backup,restore,random};
})(typeof module!=='undefined'?require('./group.js'):BurstGroup);
if(typeof module!=='undefined')module.exports=BurstChoices;
