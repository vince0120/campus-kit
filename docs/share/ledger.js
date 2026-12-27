'use strict';
const Ledger=(()=>{
 const max=99999999;
 const sum=a=>a.reduce((x,y)=>x+y,0);
 const zero=n=>Array(n).fill(0);
 function check(cond,err){if(!cond)throw Error(err);}
 function parse(s){
   const raw=String(s).normalize('NFKC').trim();
   check(/^\d{1,6}(\.\d{1,2})?$/.test(raw),'请输入 0 至 999999.99 的金额，最多两位小数');
   const [a,b='']=raw.split('.');
   return Number(a)*100+Number(b.padEnd(2,'0'));
 }
 function money(c){return (c<0?'−':'')+Math.floor(Math.abs(c)/100)+'.'+String(Math.abs(c)%100).padStart(2,'0');}
 function number(x,lo,hi,msg='请核对金额'){
   check(Number.isSafeInteger(x)&&x>=lo&&x<=hi,msg);return x;
 }
 function label(s,n,kind='名称'){
   check(typeof s==='string'&&s.trim().length>0&&s.trim().length<=n&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(s),kind+'请填写 1–'+n+' 个字符');
   return s.trim();
 }
 function names(list){
   check(Array.isArray(list)&&list.length>=2&&list.length<=80,'请填写 2–80 位成员');
   const v=Array.from(list,x=>label(x,18,'昵称'));
   check(new Set(v.map(x=>x.normalize('NFKC').toLowerCase())).size===v.length,'昵称有重复，给同名者加个称呼吧');
   return v;
 }
 // Floor shares first. Assign at most one extra cent per positive weight,
 // descending by fractional remainder. Rotate equal ties between bills.
 function divide(cents,weights,first=0){
   number(cents,0,max);
   check(weights.length>0&&weights.length<=80&&weights.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=max),'份数无效');
   const total=BigInt(sum(weights));check(total>0n,'至少一人分摊');
   const shares=zero(weights.length);
   const order=[];
   for(let i=0;i<weights.length;i++){
     if(!weights[i])continue;
     const product=BigInt(weights[i])*BigInt(cents);
     shares[i]=Number(product/total);
     order.push({i,remainder:Number(product%total),tie:(i-first%weights.length+weights.length)%weights.length});
   }
   order.sort((a,b)=>b.remainder-a.remainder||a.tie-b.tie);
   const missing=cents-sum(shares);
   for(let i=0;i<missing;i++)shares[order[i].i]++;
   return shares;
 }
 // An ordering with the most zero-sum prefixes partitions all nonzero
 // balances into the largest possible number of independent components.
 function groups(active,net){
   const n=active.length;
   if(n>17)return [active];
   const m=1<<n, sums=new Float64Array(m),score=new Uint8Array(m),last=new Uint8Array(m);
   for(let mask=1;mask<m;mask++){
     const bit=mask&-mask;
     sums[mask]=sums[mask^bit]+net[active[31-Math.clz32(bit)]];
     let best=-1;
     for(let x=mask;x;x&=x-1){
       const b=x&-x,prev=score[mask^b];
       if(prev>best){best=prev;last[mask]=31-Math.clz32(b);}
     }
     score[mask]=best+(sums[mask]===0);
   }
   let chunk=[],parts=[];
   for(let mask=m-1;mask;){
     const j=last[mask];chunk.push(active[j]);mask^=1<<j;
     if(!sums[mask]){parts.push(chunk);chunk=[];}
   }
   return parts;
 }
 function settle(net){
   check(net.length<=80&&net.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<1e12)&&sum(net)===0,'收支不平，请检查账目');
   const active=net.flatMap((v,i)=>v!==0?[i]:[]),rest=net.slice(),transfers=[];
   const send=(from,to)=>{
     const value=Math.min(-rest[from],rest[to]);rest[from]+=value;rest[to]-=value;
     transfers.push({from,to,value});
   };
   for(const g of groups(active,net)){
     const debt=g.filter(i=>rest[i]<0),credit=g.filter(i=>rest[i]>0);
     for(const a of debt){
       const b=credit.find(i=>rest[i]>0&&rest[i]===-rest[a]);
       if(b!==undefined)send(a,b);
     }
     while(true){
       const a=debt.sort((x,y)=>rest[x]-rest[y]||x-y)[0];
       if(a===undefined||!rest[a])break;
       const b=credit.sort((x,y)=>rest[y]-rest[x]||x-y)[0];
       send(a,b);
     }
   }
   check(rest.every(x=>x===0),'结算校验失败');
   return {exact:active.length<=17,transfers};
 }
 function compute(raw){
   check(raw&&raw.format==='CampusKit/share/1','请选择分分清项目 JSON');
   const name=label(raw.name,48,'活动名'),people=names(raw.people),n=people.length;
   check(Array.isArray(raw.rows)&&raw.rows.length<=500,'每个账本最多 500 条记录');
   const person=v=>number(v,0,n-1,'请选择成员');
   const vec=(xs,m,kind)=>{
     check(Array.isArray(xs)&&xs.length===n,kind+'人数不一致');
     return Array.from(xs,x=>number(x,0,m,kind+'必须使用非负整数'));
   };
   const ids=new Set(),bills=new Map(),rows=[],events=[];
   const stats=people.map(()=>({paid:0,returned:0,cost:0,sent:0,got:0,net:0}));
   let total=0,refunds=0;
   for(const r of raw.rows){
     check(r&&typeof r==='object','记录格式错误');
     const id=number(r.id,1,1e9,'记录编号无效'),type=r.type;
     check(!ids.has(id),'记录编号重复');ids.add(id);
     const common={id,type};
     if(type==='bill'){
       const title=label(r.title,50,'项目名'),paid=vec(r.paid,max,'垫付分数'),units=vec(r.units,9999,'分摊份数');
       const value=number(sum(paid),1,max,'每项总额应为 0.01 至 999999.99 元');
       const shares=divide(value,units,bills.size%n);
       paid.forEach((v,i)=>{stats[i].paid+=v;stats[i].cost+=shares[i];});
       total+=value;
       const event={...common,title,value,paid,units,shares,left:shares.slice(),remaining:value};
       bills.set(id,event);events.push(event);rows.push({...common,title,paid,units});
     }else if(type==='refund'){
       const of=number(r.of,1,1e9,'请选择原账单'),bill=bills.get(of);
       check(bill,'退款需要一笔在它之前登记的消费');
       const value=number(r.value,1,bill.remaining,'退款不能超过原单未退的金额');
       const to=person(r.to),shares=divide(value,bill.left);
       shares.forEach((v,i)=>{bill.left[i]-=v;stats[i].cost-=v;});
       bill.remaining-=value;stats[to].returned+=value;refunds+=value;
       rows.push({...common,of,value,to});events.push({...common,of,title:bill.title,value,to,shares});
     }else if(type==='paid'){
       const from=person(r.from),to=person(r.to),value=number(r.value,1,500*max,'转账金额无效');
       check(from!==to,'转出和收款应为不同成员');
       stats[from].sent+=value;stats[to].got+=value;
       rows.push({...common,from,to,value});events.push({...common,from,to,value});
     }else throw Error('记录类型不支持');
   }
   for(const s of stats)s.net=s.paid-s.returned+s.sent-s.got-s.cost;
   check(sum(stats.map(s=>s.cost))===total-refunds&&stats.every(s=>s.cost>=0),'分摊合计异常');
   const plan=settle(stats.map(s=>s.net));
   return {book:{format:raw.format,name,people,rows},stats,events,total,refunds,net:total-refunds,...plan};
 }
 function next(book){return Math.max(0,...book.rows.map(r=>r.id))+1;}
 function formatPlan(s,anonymous=false){
   const names=anonymous?s.book.people.map((_,i)=>'同学 '+(i+1)):s.book.people;
   return [(anonymous?'活动':s.book.name)+' · AA 核对单',
     '支出 ¥'+money(s.total)+'，已退 ¥'+money(s.refunds)+'，净支出 ¥'+money(s.net)+'。',
     ...s.stats.map((x,i)=>names[i]+' 分摊 ¥'+money(x.cost)+'，'+(x.net?(x.net>0?'待收':'待付')+' ¥'+money(Math.abs(x.net)):'已结清')),
     ...(s.transfers.length?['待核对的转账建议',...s.transfers.map(t=>names[t.from]+' → '+names[t.to]+' ¥'+money(t.value))]:['当前全部结清。']),
     '金额已扣除登记过的转账。请先核对账目，避免重复付款。'].join('\n');
 }
 function receipt(s,i){
   const n=s.book.people,x=s.stats[i];
   const lines=[s.book.name+' · '+n[i]+' 的明细'];
   for(const e of s.events){
     if(e.type==='paid'){
       if(e.from===i||e.to===i)lines.push((e.from===i?'已转给 '+n[e.to]:'已收到 '+n[e.from])+' ¥'+money(e.value));
     }else if(e.type==='refund'){
       if(e.shares[i]||e.to===i)lines.push(e.title+' · 退回分摊 ¥'+money(e.shares[i])+(e.to===i?'，实际收到退款 ¥'+money(e.value):''));
     }else if(e.shares[i]||e.paid[i]||e.units[i]){
       lines.push(e.title+' · 分摊 ¥'+money(e.shares[i])+(e.paid[i]?'，垫付 ¥'+money(e.paid[i]):''));
     }
   }
   lines.push('净分摊 ¥'+money(x.cost)+'，'+(x.net?(x.net>0?'待收':'待付')+' ¥'+money(Math.abs(x.net)):'已结清'));
   for(const t of s.transfers)if(t.to===i||t.from===i)lines.push('建议 '+n[t.from]+' → '+n[t.to]+' ¥'+money(t.value));
   return lines.join('\n');
 }
 return {parse,money,names,divide,settle,compute,formatPlan,receipt,next,sum};
})();
if(typeof module!=='undefined')module.exports=Ledger;
