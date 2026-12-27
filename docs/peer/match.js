'use strict';
// One participant can be a reviewer, an author, or both. All state uses stable codes.
const Peer=(()=>{
 const limits={people:150,need:5,cap:8,code:20,bans:3000};
 const must=(value,why)=>{if(!value)throw Error(why);};
 const state={open:'待发',sent:'已发',done:'完成'};
 const key=(by,work)=>by+'>'+work;
 const label=t=>t.by+' → '+t.work;
 const locked=t=>t.state!=='open';
 const code=s=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,19}$/u.test(s)&&s.normalize('NFKC')===s;
 function integer(v,max,why){
   must(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max,why+'应为 0 至 '+max+' 的整数');
   return v;
 }
 function input(raw){
   must(raw&&typeof raw==='object'&&!Array.isArray(raw),'缺少分配规则');
   const {roster,rules,need,cap,groups,seed}=raw;
   must(typeof roster==='string'&&roster.length<=30000&&typeof rules==='string'&&rules.length<=140000,'名单或回避表过长');
   must(typeof groups==='boolean','请检查同组回避选项');
   integer(need,limits.need,'默认需收数');integer(cap,limits.cap,'默认可评数');integer(seed,4294967295,'抽签编号');
   return {roster,rules,need,cap,groups,seed};
 }
 const lines=s=>s.replace(/^\uFEFF/,'').normalize('NFKC').replace(/\r\n?/g,'\n').split('\n');
 const fieldsOf=line=>(/[\t,]/.test(line)?line.split(/[\t,]/):line.trim().split(/\s+/)).map(s=>s.trim());
 function parse(raw){
   const cfg=input(raw),people=[],ids=new Set(),unique=new Set(),bans=new Set();
   function value(s,def,max,why){
     if(s===undefined||s==='')return def;
     must(/^\d+$/.test(s),why+'应填非负整数');
     return integer(Number(s),max,why);
   }
   for(const [i,line] of lines(cfg.roster).entries()){
     if(!line.trim())continue;
     const where='名单第 '+(i+1)+' 行';
     const cells=fieldsOf(line);
     if(!people.length&&['代号,组别,需收,可评','代号,组别','id,group,need,cap','id,group'].includes(cells.join(',').toLowerCase()))continue;
     must(cells.length<=4,where+'最多四列，依次为代号、组别、需收、可评');
     const [id,group='',want,offer]=cells;
     must(code(id)&&(!group||code(group)),where+'的代号和组别限 1–20 个字母、汉字、数字、短横线或下划线，首字符应为字母、汉字或数字');
     must(!unique.has(id.toUpperCase()),where+'重复代号 '+id+'，大小写不能用于区分同学');
     unique.add(id.toUpperCase());ids.add(id);
     people.push({id,group,line:i,need:value(want,cfg.need,limits.need,where+'需收数'),cap:value(offer,cfg.cap,limits.cap,where+'可评数')});
     must(people.length<=limits.people,'一次最多 150 人');
   }
   must(people.length>=2,'请至少输入两位同学的代号');
   for(const [i,line] of lines(cfg.rules).entries()){
     if(!line.trim())continue;
     const fields=line.trim().split(/\s*[,>→]\s*|\s+/);
     const [by,work]=fields;
     must(fields.length===2&&ids.has(by)&&ids.has(work)&&by!==work,
       '回避表第 '+(i+1)+' 行请填名单中的两个不同代号，先写评阅人，再写作品代号。请核对大小写');
     bans.add(key(by,work));
     must(bans.size<=limits.bans,'回避关系最多 3000 条');
   }
   const index=new Map(people.map((p,i)=>[p.id,i]));
   const eligible=(r,w)=>r!==w&&!(cfg.groups&&r.group&&r.group===w.group)&&!bans.has(key(r.id,w.id));
   return {cfg,people,index,bans,eligible};
 }
 function tasks(list){
   must(Array.isArray(list)&&list.length<=limits.people*limits.need,'派发表格式或数量有误');
   const seen=new Set();
   return list.map(t=>{
     must(t&&code(t.by)&&code(t.work)&&t.by!==t.work&&typeof t.state==='string'&&Object.hasOwn(state,t.state),'评阅任务的代号或进度不合法');
     const {by,work,state:status}=t;
     must(!seen.has(key(by,work)),'重复评阅任务 '+label(t));
     seen.add(key(by,work));return {by,work,state:status};
   });
 }
 function count(model,list){
   const {people,index,eligible}=model;
   const rows=people.map(p=>({...p,out:[],incoming:[]}));
   const keys=new Set();
   for(const t of list){
     const i=index.get(t.by),j=index.get(t.work);
     const why=(locked(t)?'保留中的任务 ':'任务 ')+label(t);
     must(i!=null&&j!=null,why+' 涉及移除的代号');
     must(eligible(people[i],people[j]),why+' 与回避规则冲突');
     rows[i].out.push(t);rows[j].incoming.push(t);keys.add(key(t.by,t.work));
     must(rows[i].out.length<=rows[i].cap,why+' 超过 '+t.by+' 的可评上限');
     must(rows[j].incoming.length<=rows[j].need,why+' 超过 '+t.work+' 的需收数');
   }
   return {rows,keys};
 }
 function draw(seed){
   let x=seed;
   function random(){
     x=(x+0x6d2b79f5)>>>0;
     let t=Math.imul(x^(x>>>15),x|1);
     t^=t+Math.imul(t^(t>>>7),t|61);
     return ((t^(t>>>14))>>>0)/4294967296;
   }
   return a=>{
     for(let i=a.length-1;i>0;i--){
       const j=Math.floor(random()*(i+1));
       [a[i],a[j]]=[a[j],a[i]];
     }
     return a;
   };
 }
 // Unit capacity residual arcs. Reduced costs are nonnegative on reachable edges.
 // The graph is dense and has at most 302 nodes, so a linear minimum scan suffices.
 function flow(n){
   const edges=Array.from({length:n},()=>[]);
   function add(from,to,cost){
     const a={to,cost,free:true},b={to:from,cost:-cost,free:false};
     a.rev=b;b.rev=a;edges[from].push(a);edges[to].push(b);return a;
   }
   function send(s,t){
     const potential=new Float64Array(n),d=new Float64Array(n),used=new Uint8Array(n);
     const prev=new Array(n);
     while(true){
       d.fill(Infinity);used.fill(0);d[s]=0;
       for(let step=0;step<n;step++){
         let u=-1,best=Infinity;
         for(let i=0;i<n;i++)if(!used[i]&&d[i]<best){best=d[i];u=i;}
         if(u<0)break;
         used[u]=1;
         for(const e of edges[u]){
           if(!e.free||used[e.to])continue;
           const alt=best+e.cost+potential[u]-potential[e.to];
           if(alt<d[e.to]){d[e.to]=alt;prev[e.to]=e;}
         }
       }
       if(!Number.isFinite(d[t]))break;
       for(let i=0;i<n;i++)if(used[i])potential[i]+=d[i];
       for(let v=t;v!==s;){
         const e=prev[v];e.free=false;e.rev.free=true;v=e.rev.to;
       }
     }
   }
   return {add,send};
 }
 // A residual cut explains shared shortages. Pinned tasks are already consumed.
 function cut(model,rows,keys){
   const {people,index,eligible}=model,n=people.length,work=new Set(),reviewer=new Set(),queue=[];
   const add=(set,i)=>{if(!set.has(i)){set.add(i);queue.push(set===work?i:i+n);}};
   for(const [i,p] of rows.entries())if(p.incoming.length<p.need)add(work,i);
   if(!queue.length)return null;
   for(let head=0;head<queue.length;head++){
     const id=queue[head];
     if(id<n){
       for(let r=0;r<n;r++)if(eligible(people[r],people[id])&&!keys.has(key(rows[r].id,rows[id].id)))add(reviewer,r);
     }else{
       const r=rows[id-n];
       if(r.out.length<r.cap)return {improvable:true};
       for(const t of r.out)if(!locked(t))add(work,index.get(t.work));
     }
   }
   const want=[...work].reduce((s,i)=>s+rows[i].need-rows[i].incoming.filter(locked).length,0);
   const capacity=[...reviewer].reduce((s,i)=>s+rows[i].cap-rows[i].out.filter(locked).length,0);
   let outside=0;
   for(const w of work){
     for(const t of rows[w].incoming)if(!locked(t)&&!reviewer.has(index.get(t.by)))outside++;
   }
   return {improvable:false,works:[...work].map(i=>rows[i].id),reviewers:[...reviewer].map(i=>rows[i].id),
     options:[...reviewer].filter(i=>rows[i].cap<limits.cap).map(i=>rows[i].id),
     want,capacity,outside,missing:want-capacity-outside};
 }
 function inspect(raw,list){
   const model=parse(raw),links=tasks(list),{rows,keys}=count(model,links);
   const need=rows.reduce((s,p)=>s+p.need,0),covered=rows.filter(p=>p.incoming.length>0).length;
   const uncovered=rows.filter(p=>p.need&&!p.incoming.length).map(p=>p.id);
   const totals={open:0,sent:0,done:0};
   const mutual=[];
   for(const t of links){
     totals[t.state]++;
     if(t.by<t.work&&keys.has(key(t.work,t.by)))mutual.push([t.by,t.work]);
   }
   const gap=cut(model,rows,keys);
   if(gap&&!gap.improvable)must(gap.missing===need-links.length,'缺口核对失败');
   return {cfg:model.cfg,links,rows,need,covered,uncovered,totals,mutual,gap};
 }
 function diff(oldList,links){
   const before=new Set(oldList.map(t=>key(t.by,t.work))),after=new Set(links.map(t=>key(t.by,t.work)));
   return {added:links.filter(t=>!before.has(key(t.by,t.work))),removed:oldList.filter(t=>!after.has(key(t.by,t.work))),
     kept:links.filter(t=>before.has(key(t.by,t.work)))};
 }
 function solve(raw,previous=[],stable=true){
   const model=parse(raw),{people,index,cfg,eligible}=model;
   const old=tasks(previous),fixed=old.filter(locked);
   const prior=new Set(old.map(t=>key(t.by,t.work)));
   const {rows,keys}=count(model,fixed);
   const n=people.length,s=2*n,t=s+1,net=flow(t+1);
   const shuffle=draw(cfg.seed),items=people.map((_,i)=>i);
   const workOrder=shuffle([...items]),reviewOrder=shuffle([...items]);
   const need=rows.reduce((sum,p)=>sum+p.need,0);
   // A larger tier outweighs the entire range of every lower tier combined.
   // Max flow, then cover more distinct works, retain old edges, balance both loads.
   const change=n*(limits.cap**2+limits.need**2)+1,more=(need+1)*change;
   const refs=[];
   for(const [i,w] of workOrder.entries()){
     const p=rows[w];
     for(let j=p.incoming.length;j<p.need;j++)net.add(s,i,(j===0?0:more)+2*j+1);
     if(p.incoming.length===p.need)continue;
     for(const v of shuffle([...items])){
       const r=reviewOrder[v],q=rows[r];
       if(q.out.length===q.cap||!eligible(people[r],people[w]))continue;
       const k=key(q.id,p.id);
       if(keys.has(k))continue;
       const ref=net.add(i,v+n,stable&&!prior.has(k)?change:0);
       refs.push({by:q.id,work:p.id,ref});
     }
   }
   for(const [v,r] of reviewOrder.entries()){
     const q=rows[r];
     for(let j=q.out.length;j<q.cap;j++)net.add(v+n,t,2*j+1);
   }
   net.send(s,t);
   const links=[...fixed,...refs.filter(e=>!e.ref.free).map(({by,work})=>({by,work,state:'open'}))];
   links.sort((a,b)=>index.get(a.by)-index.get(b.by)||index.get(a.work)-index.get(b.work));
   const result=inspect(cfg,links);
   must(!result.gap?.improvable,'仍有可增派路径');
   return {...result,delta:diff(old,links)};
 }
 return {limits,state,key,label,locked,parse,inspect,solve,diff,lines,fieldsOf};
})();
if(typeof module!=='undefined')module.exports=Peer;
