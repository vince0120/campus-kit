'use strict';
// Offline bridge for the numerical control scripts. Input is one JSON record
// per line. Return statistics, never input samples or arbitrary source fields.
const fs=require('node:fs'),readline=require('node:readline');
const L=require('../docs/swing/ingest.js'),M=require('../docs/swing/meter.js');
function measure(q){
  const opt={time:0,a:1,b:2,unit:'s'};
  const tab=q.file?L.parse(fs.readFileSync(q.file,'utf8')):{
    cols:q.cols.map(c=>c.map(v=>v===null?NaN:v)),rows:q.cols[0].map((_,i)=>i+2),valid:[0,1,2],names:['t','a','b']
  };
  const guess=q.file?M.choose(tab,L):opt;
  const data=L.timed(tab,{...guess,...q.fields});
  const sw=q.steady?M.steady(L.segment(data)):null;
  if(q.steady&&!sw)return {noWindow:true};
  function run(which){
    const s=L.segment(data,which,sw?.from??q.from,sw?.to??q.to);
    const x=M.measure(s,q.direction),stat=x.overall;
    for(const it of x.intervals){
      if(it.group!==it.a.group||it.group!==it.b.group)throw Error('joined runs');
      const k=s.groups[it.group];
      if(it.a.at<k.t[0]||it.b.at>k.t.at(-1))throw Error('outside run');
    }
    const v={n:stat.n,ok:stat.ok,span:stat.period,mean:stat.mean,sd:stat.sd,missing:s.missing,groups:s.groups.length,ignored:x.intervals.length-stat.n};
    return {stat,v};
  }
  const a=run('A'),b=run('B');
  const cmp=M.compare(a.stat,b.stat);
  return {a:a.v,b:b.v,kind:cmp.kind,ratio:cmp.ratio,window:sw?[sw.from,sw.to]:undefined,guess};
}
const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
rl.on('line',s=>console.log(JSON.stringify(measure(JSON.parse(s)))));
