'use strict';
const Grades=(()=>{
 const check=(ok,message)=>{if(!ok)throw Error(message);};
 // Inputs in hundredths. Only presentation and chart coordinates use floating point.
 function hundredths(val,label,limit=100000){
   const s=String(val??'').normalize('NFKC').trim();
   check(/^(?:\d{1,7}(?:\.\d{1,2})?|\.\d{1,2})$/.test(s),label+'请填非负数，最多两位小数');
   const [whole,dec='']=s.split('.');
   const n=Number(whole)*100+Number(dec.padEnd(2,'0'));
   check(n<=limit,label+'不能超过 '+limit/100);
   return n;
 }
 const plain=n=>Number((n/100).toFixed(2)).toString();
 const cmp=(x,y)=>x<y?-1:x>y?1:0;
 function gcd(n,d){while(d)[n,d]=[d,n%d];return n;}
 function frac(a,b=1){
   const n=BigInt(a),d=BigInt(b);
   check(d>0n&&n>=0n,'计分范围有误');
   const g=gcd(n,d);
   return {n:n/g,d:d/g};
 }
 const plus=(a,b)=>frac(a.n*b.d+b.n*a.d,a.d*b.d);
 const times=(a,f)=>frac(a.n*BigInt(f),a.d);
 const same=(x,y)=>x.n*y.d===y.n*x.d;
 function round(x,unit){
   if(unit===0)return x;
   const u=BigInt(unit);
   return frac(((2n*x.n+u*x.d)/(2n*u*x.d))*u);
 }
 // Format a (possibly fractional) number of hundredths as decimal points.
 function display(x,places=2){
   const ten=10n**BigInt(places);
   const rounded=(2n*x.n*ten+100n*x.d)/(200n*x.d);
   if(!places)return String(rounded);
   return String(rounded/ten)+'.'+String(rounded%ten).padStart(places,'0');
 }
 function item(input,idx){
   const locked=input.startsWith('!');
   const parts=(locked?input.slice(1):input).split('/');
   const tag='第 '+(idx+1)+' 项';
   check(parts.length<=2,tag+'只允许一个满分分隔符');
   const max=hundredths(parts[1]??'100',tag+'满分');
   check(max>0,tag+'满分必须为正数');
   const [lo,hi,...more]=parts[0].split(/[~～至]/u);
   check(!more.length,tag+'区间请写作 70~85');
   const unknown=lo==='?'&&hi===undefined;
   const low=unknown?0:hundredths(lo,tag+'得分',max);
   const high=unknown?max:hi===undefined?low:hundredths(hi,tag+'上限',max);
   check(low<=high,tag+'下限高于上限');
   return {idx,low,high,max,locked};
 }
 function parseGroup(raw,i){
   check(raw&&typeof raw.name==='string'&&raw.name.length<=48&&!/[\r\n]/.test(raw.name),'分组名称应在 48 个字符内');
   const title=raw.name.trim()||'第 '+(i+1)+' 组';
   try{
     const weight=hundredths(raw.weight,'占比',10000);
     check(weight>0,'占比必须大于 0，未计分组请移除');
     check(raw.method==='points'||raw.method==='equal','请选择计分方式');
     check(typeof raw.items==='string'&&raw.items.length<=3000,'项目列表过长');
     const normalized=raw.items.normalize('NFKC').trim().replace(/\s*([/~至])\s*/gu,'$1').replace(/!\s+/gu,'!');
     check(normalized&&!/^[,;、]|[,;、]\s*[,;、]|[,;、]$/.test(normalized),'请填写分数，未公布项用 ? 表示，勿留空');
     const tokens=normalized.split(/[\s,;、]+/);
     check(tokens.length<=50,'每组最多 50 项');
     const items=tokens.map(item);
     check(/^\d{1,2}$/.test(String(raw.drop)),'去掉次数请填整数');
     const drop=Number(raw.drop);
     check(drop<items.length,'去掉后每组至少保留一项');
     check(drop<=items.filter(t=>!t.locked).length,'锁定的项目不能去掉，请减小去掉次数');
     return {title,method:raw.method,weight,drop,items};
   }catch(e){throw Error(title+' · '+e.message);}
 }
 function bestPoints(items,keep,side){
   if(keep===items.length)return items.slice();
   const fixed=items.filter(t=>t.locked),free=items.filter(t=>!t.locked);
   const slots=keep-fixed.length;
   if(!slots)return fixed;
   // For a trial ratio p/q, sorting earned*q - possible*p maximizes the sum.
   // Distinct achievable ratios are at least 1/D² apart when denominators <= D.
   const D=BigInt(items.reduce((s,t)=>s+t.max,0)),q=D*D+1n;
   const value=(t,p)=>BigInt(t[side])*q-BigInt(t.max)*p;
   function select(p){
     const ranked=free.map(t=>({t,v:value(t,p)})).sort((a,b)=>cmp(b.v,a.v)||a.t.idx-b.t.idx);
     return fixed.concat(ranked.slice(0,slots).map(t=>t.t));
   }
   let lo=0n,hi=q+1n;
   while(hi-lo>1n){
     const mid=(lo+hi)/2n;
     if(select(mid).reduce((total,t)=>total+value(t,mid),0n)>=0n)lo=mid;
     else hi=mid;
   }
   return select(lo);
 }
 function groupAt(g,side){
   const {method,items,drop,weight}=g;
   const keep=items.length-drop;
   let selected,ratio;
   if(method==='equal'){
     selected=items.slice().sort((a,b)=>Number(b.locked)-Number(a.locked)||
       b[side]*a.max-a[side]*b.max||a.idx-b.idx).slice(0,keep);
     const sum=selected.reduce((total,t)=>plus(total,frac(t[side],t.max)),frac(0));
     ratio=frac(sum.n,sum.d*BigInt(keep));
   }else{
     selected=bestPoints(items,keep,side);
     ratio=frac(selected.reduce((s,t)=>s+t[side],0),selected.reduce((s,t)=>s+t.max,0));
   }
   const chosen=new Set(selected);
   return {points:times(ratio,weight),percentage:times(ratio,10000),dropped:items.filter(t=>!chosen.has(t)).map(t=>t.idx+1)};
 }
 function prepare(raw){
   check(raw&&Array.isArray(raw.groups)&&raw.groups.length<=10,'最多 10 个平时分组');
   check(typeof raw.name==='string'&&raw.name.length<=60&&!/[\r\n]/.test(raw.name),'课程名应在 60 个字符内');
   const max=hundredths(raw.max,'期末满分'),step=hundredths(raw.step,'卷面步长');
   check(max>=100&&[1,10,25,50,100].includes(step)&&max%step===0,'期末满分至少 1 分，且须为所选步长的整数倍');
   const floor=hundredths(raw.floor,'卷面门槛',max);
   const target=hundredths(raw.target,'总评目标',10000);
   const unit=({none:0,tenth:10,unit:100})[raw.rounding];check(Number.isInteger(unit),'请选择总评取整规则');
   const groups=raw.groups.map(parseGroup);
   const weight=10000-groups.reduce((s,g)=>s+g.weight,0);
   check(weight>0,'平时各组占比之和必须小于 100%，请留出期末占比');
   let low=frac(0),high=frac(0),unpublished=0;
   for(const g of groups){
     g.low=groupAt(g,'low');g.high=groupAt(g,'high');
     low=plus(low,g.low.points);high=plus(high,g.high.points);
     unpublished+=g.items.filter(t=>t.low!==t.high).length;
   }
   return {name:raw.name.trim()||'本门课程',target,max,step,floor,unit,weight,low,high,groups,unpublished};
 }
 function at(plan,exam,side){
   const raw=plus(plan[side],frac(exam*plan.weight,plan.max));
   return {raw,recorded:round(raw,plan.unit)};
 }
 function passes(plan,exam,side,target=plan.target){
   if(exam<plan.floor)return false;
   const x=at(plan,exam,side).recorded;
   return x.n>=BigInt(target)*x.d;
 }
 function needed(plan,side,target=plan.target){
   if(!passes(plan,plan.max,side,target))return null;
   let lo=-1,hi=plan.max/plan.step;
   while(hi-lo>1){
     const k=Math.floor((lo+hi)/2);
     if(passes(plan,k*plan.step,side,target))hi=k;else lo=k;
   }
   return hi*plan.step;
 }
 function solve(raw){
   const p=prepare(raw);
   const best=needed(p,'high'),safe=needed(p,'low');
   return {...p,best,safe,targets:[...new Set([6000,7000,8000,8500,9000,p.target])].sort((a,b)=>a-b)
     .map(goal=>({goal,best:needed(p,'high',goal),safe:needed(p,'low',goal)}))};
 }
 function serialize(raw,onlyRules=false){
   const p=prepare(raw);
   const course={name:onlyRules?'':p.name,target:onlyRules?'60':plain(p.target),max:plain(p.max),step:plain(p.step),
     floor:plain(p.floor),rounding:raw.rounding,groups:p.groups.map((g,i)=>({
       name:onlyRules?'第 '+(i+1)+' 组':g.title,weight:plain(g.weight),drop:String(g.drop),method:g.method,
       items:g.items.map(t=>(t.locked?'!':'')+(onlyRules?'?':t.low===t.high?plain(t.low):
         t.low===0&&t.high===t.max?'?':plain(t.low)+'~'+plain(t.high))+(t.max===10000?'':'/'+plain(t.max))).join('  ')
     }))};
   return {version:'campuskit-grade-1',scope:onlyRules?'rules':'course',course};
 }
 function read(payload){
   check(payload?.version==='campuskit-grade-1'&&['rules','course'].includes(payload.scope),'请选择期末要几分保存的 JSON 文件');
   return serialize(payload.course,payload.scope==='rules').course;
 }
 return {hundredths,plain,display,plus,frac,same,round,prepare,solve,at,passes,needed,groupAt,serialize,read};
})();
if(typeof module!=='undefined')module.exports=Grades;
