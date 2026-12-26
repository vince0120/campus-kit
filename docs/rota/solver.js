'use strict';
const Rota=(({midnight,addDay,weekday,shortDate,week})=>{
  const maxPeople=16,maxDays=42;
  function text(s,max){
    if(typeof s!=='string'||!s.trim()||s.length>max||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s))throw Error('请核对名称或长度');
    return s.trim();
  }
  function validate(c){
    if(!c||!Array.isArray(c.people)||c.people.length<1||c.people.length>maxPeople)throw Error('请填写 1–16 位成员');
    if(!Number.isInteger(c.days)||c.days<1||c.days>maxDays)throw Error('排班范围为 1–42 天');
    const title=text(c.title,36);
    midnight(c.start);
    if(c.start<'2000-01-01'||c.start>'2099-10-31')throw Error('请选择有效的开始日期');
    const dates=Array.from({length:c.days},(_,i)=>addDay(c.start,i));
    const names=new Set();
    const people=c.people.map(x=>{
      const name=text(x.name,14);
      if(names.has(name))throw Error('成员称呼不能重复');
      names.add(name);
      const past=x.past??0;
      if(!Number.isInteger(past)||past<0||past>99)throw Error('以往次数请填 0–99 的整数');
      const off=x.off||[],away=x.away||[];
      if(!Array.isArray(off)||!Array.isArray(away)||off.some(v=>!Number.isInteger(v)||v<0||v>6)||away.some(d=>!dates.includes(d)))throw Error('请核对成员的请假日期');
      return {name,past,off:[...new Set(off)],away:[...new Set(away)]};
    });
    const locks={},old={};
    const skips=c.skips||[];
    if(!Array.isArray(skips)||skips.some(d=>!dates.includes(d)))throw Error('休息日不在当前范围内');
    for(const [d,name] of Object.entries(c.locks||{})){
      if(!dates.includes(d)||!names.has(name)||skips.includes(d))throw Error('锁定安排与日期或成员冲突');
      locks[d]=name;
    }
    for(const [d,name] of Object.entries(c.old||{})){
      if(!dates.includes(d))throw Error('原班表日期与当前范围不一致');
      old[d]=name===''?'':text(name,14);
    }
    const clock=c.clock||'20:00';
    if(typeof clock!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock))throw Error('请选择值日时间');
    return {title,start:c.start,days:c.days,people,skips:[...new Set(skips)],locks,old,clock,stable:!!c.stable};
  }
  function create(title,start,days,names,clock='20:00'){
    return validate({title,start,days,people:names.map(name=>({name})),clock});
  }
  function can(person,d){return !person.off.includes(weekday(d))&&!person.away.includes(d);}
  const weekend=d=>[0,6].includes(weekday(d));
  function network(n){
    const adj=Array.from({length:n},()=>[]);
    function edge(a,b,cost){
      const x={to:b,cost,capacity:1},y={to:a,cost:-cost,capacity:0};
      x.reverse=y;y.reverse=x;
      adj[a].push(x);adj[b].push(y);
      return x;
    }
    function send(source,sink,count){
      for(let unit=0;unit<count;unit++){
        const dist=Array(n).fill(Infinity),prev=Array(n),q=[source],inQ=Array(n).fill(false);
        dist[source]=0;inQ[source]=true;
        for(let j=0;j<q.length;j++){
          const u=q[j];inQ[u]=false;
          for(const e of adj[u]) {
            if(!e.capacity||dist[u]+e.cost>=dist[e.to])continue;
            prev[e.to]=e;dist[e.to]=dist[u]+e.cost;
            if(!inQ[e.to]){inQ[e.to]=true;q.push(e.to);}
          }
        }
        if(!prev[sink])throw Error('无法完成分配');
        for(let p=sink;p!==source;){
          const e=prev[p];e.capacity=0;e.reverse.capacity=1;p=e.reverse.to;
        }
      }
    }
    return {edge,send};
  }
  // Pair swaps and short cycles only break ties in the three primary objectives.
  // Spacing is a local improvement, not a fourth globally optimized objective.
  function space(days,c){
    const names=days.map(x=>x.who);
    const penalty=(a,b)=>names[a]&&names[a]===names[b]?(b-a===1?20:b-a===2?3:1):0;
    function count(){
      let score=0;
      for(let i=0;i<days.length;i++)for(let j=i+1;j<Math.min(i+4,days.length);j++)score+=penalty(i,j);
      return score;
    }
    const diff=(i,v)=>Number(Object.hasOwn(c.old,days[i].date)&&c.old[days[i].date]!==v);
    let score=count();
    for(let pass=0;pass<40&&score;pass++){
      let best=score,pair=null;
      for(let i=0;i<days.length;i++)for(let j=i+1;j<days.length;j++){
        if(!names[i]||!names[j]||names[i]===names[j]||days[i].locked||days[j].locked||days[i].weekend!==days[j].weekend)continue;
        if(!days[i].options.includes(names[j])||!days[j].options.includes(names[i]))continue;
        if(diff(i,names[i])+diff(j,names[j])!==diff(i,names[j])+diff(j,names[i]))continue;
        [names[i],names[j]]=[names[j],names[i]];
        const n=count();
        if(n<best){best=n;pair=[i,j];}
        [names[i],names[j]]=[names[j],names[i]];
      }
      if(!pair){
        // A direct swap can cost an extra change, while a three-way swap need not.
        const fixed=days.map((x,i)=>x.locked||!names[i]);
        const conflict=days.map((_,i)=>!!names[i]&&(names[i-1]===names[i]||names[i+1]===names[i]));
        let cycle=null;
        for(let i=0;i<days.length;i++){
          if(!conflict[i]||fixed[i])continue;
          for(let j=0;j<days.length;j++){
            if(fixed[j]||days[i].weekend!==days[j].weekend||names[i]===names[j]||!days[i].options.includes(names[j]))continue;
            for(let k=0;k<days.length;k++){
              if(fixed[k]||days[i].weekend!==days[k].weekend||names[k]===names[i]||names[k]===names[j])continue;
              const a=names[i],b=names[j],z=names[k];
              if(!days[j].options.includes(z)||!days[k].options.includes(a))continue;
              if(diff(i,a)+diff(j,b)+diff(k,z)!==diff(i,b)+diff(j,z)+diff(k,a))continue;
              names[i]=b;names[j]=z;names[k]=a;
              const v=count();
              if(v<best){best=v;cycle=[i,j,k];}
              names[i]=a;names[j]=b;names[k]=z;
            }
          }
        }
        if(!cycle)break;
        const [i,j,k]=cycle;
        [names[i],names[j],names[k]]=[names[j],names[k],names[i]];
        score=best;continue;
      }
      const [a,b]=pair;[names[a],names[b]]=[names[b],names[a]];score=best;
    }
    days.forEach((d,i)=>d.who=names[i]);
  }
  function solve(raw){
    const c=validate(raw),n=c.people.length;
    const days=Array.from({length:c.days},(_,i)=>{
      const date=addDay(c.start,i),locked=c.locks[date]||'',skip=c.skips.includes(date);
      const options=c.people.filter(x=>can(x,date)).map(x=>x.name);
      const issue=skip?'':locked&&!options.includes(locked)?'锁定的成员请假':!options.length?'全员请假':'';
      return {date,skip,options,locked,issue,weekend:weekend(date),who:'',changed:false};
    });
    const available=days.filter(d=>!d.skip&&!d.issue);
    // Source -> date -> (weekend bucket) -> person -> sink.
    // Increasing marginal costs 2k+1 sum to the square of each workload.
    const source=0,base=1+available.length,sink=base+n*2,graph=network(sink+1);
    const d=c.days;
    const weekendScale=c.stable?1:d+1;
    const totalScale=(d*d+1)*weekendScale;
    const changeScale=c.stable?((198*d+d*d+1)*totalScale):1;
    const choices=available.map((day,i)=>{
      graph.edge(source,i+1,0);
      const options=[];
      for(let k=0;k<n;k++){
        const name=c.people[k].name;
        if((day.locked&&day.locked!==name)||!day.options.includes(name))continue;
        const changed=Object.hasOwn(c.old,day.date)&&c.old[day.date]!==name;
        const edge=graph.edge(i+1,base+k+(day.weekend?n:0),changed?changeScale:0);
        options.push({edge,name});
      }
      return options;
    });
    for(let k=0;k<n;k++)for(let j=0;j<d;j++){
      graph.edge(base+n+k,base+k,(2*j+1)*weekendScale);
      graph.edge(base+k,sink,(2*(j+c.people[k].past)+1)*totalScale);
    }
    graph.send(source,sink,available.length);
    available.forEach((day,i)=>{day.who=choices[i].find(x=>!x.edge.capacity).name;});
    space(days,c);
    for(const day of days)day.changed=Object.hasOwn(c.old,day.date)&&c.old[day.date]!==day.who;
    const people=c.people.map(p=>{
      const shifts=days.filter(x=>x.who===p.name);
      return {...p,count:shifts.length,weekends:shifts.filter(x=>x.weekend).length};
    });
    const gaps=days.filter(x=>x.issue).length,changes=days.filter(x=>x.changed).length;
    const consecutive=days.filter((x,i)=>x.who&&x.who===days[i-1]?.who).length;
    return {days,people,gaps,changes,consecutive};
  }
  function snapshot(result){
    if(result.gaps)throw Error('仍有待补日期，请先处理');
    return Object.fromEntries(result.days.map(d=>[d.date,d.who]));
  }
  function summary(c,result,delta=false) {
    const lines=result.days.filter(d=>!delta||d.changed).map(d=>shortDate(d.date)+' '+week(d.date)+'　'+
      (delta?(c.old[d.date]||'休息')+' → ':'')+(d.skip?'休息':d.who||'待补'));
    return [c.title+(delta?' · 调整通知':' · 值日表'),c.start+' 起，每日 '+c.clock+'（北京时间）',...lines].join('\n');
  }
  function events(c,result,person='') {
    if(result.gaps)throw Error('仍有待补日期，请先处理');
    const [h,m]=c.clock.split(':').map(Number);
    return result.days.filter(d=>d.who&&(!person||d.who===person)).map(d=>{
      const t=midnight(d.date)+(h*60+m)*60000;
      return {title:c.title+' · '+d.who+' 值日',start:t,end:t+1800000,reminder:30};
    });
  }
  function restore(s){
    if(typeof s!=='string'||s.length>120000)throw Error('项目格式或大小异常');
    const obj=JSON.parse(s);
    if(obj?.format!=='campus-rota-1')throw Error('请选择值日表项目文件');
    return validate(obj.config);
  }
  return {create,validate,can,solve,snapshot,summary,events,restore};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit);
if(typeof module!=='undefined')module.exports=Rota;
