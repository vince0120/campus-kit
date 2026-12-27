'use strict';
const MixRecords=(()=>{
 const engine=typeof module!=='undefined'?require('./scheduler.js'):Mix;
 const fail=message=>{throw Error(message);};
 function name(value){
   if(typeof value!=='string'||/[\x00-\x1F\x7F-\x9F\u2028\u2029\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/.test(value))fail('name');
   const clean=value.trim().normalize('NFC');
   if(!clean||Array.from(clean).length>24)fail('name');
   return clean;
 }
 function aliases(list){
   if(!Array.isArray(list)||list.length<4||list.length>120)fail('class');
   const out=list.map(name);
   if(new Set(out.map(x=>x.normalize('NFKC').toLowerCase())).size!==out.length)fail('unique');
   return out;
 }
 const roster=value=>aliases(value.split(/\r\n?|\n/).filter(s=>s.trim()));
 const codes=n=>Array.from({length:n},(_,j)=>'P'+String(j+1).padStart(String(n).length,'0'));
 function example(n=16,groups=4,rounds=5){
   const spec={n,groups,rounds,seed:8532,absent:Array.from({length:rounds},()=>[]),apart:[]};
   engine.context(spec);
   return {spec,names:codes(n),fixed:0,table:engine.solve(spec).table,demo:true};
 }
 function restore(raw){
   if(typeof raw!=='string'||raw.length>180000)fail('file');
   let data;
   try{data=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{fail('file');}
   if(data?.format!=='CampusKit-Mix/1'||!data.spec)fail('file');
   const names=aliases(data.names);
   const {n,groups,rounds,seed,absent,apart}=data.spec;
   if(n!==names.length)fail('file');
   const spec={n,groups,rounds,seed,absent,apart};
   const {table,fixed}=data;
   if(!Number.isInteger(fixed))fail('file');
   engine.analyze(spec,table,fixed);
   return {spec,names,table,fixed,demo:false};
 }
 const save=({names,spec,table,fixed})=>JSON.stringify({format:'CampusKit-Mix/1',names,spec,table,fixed});
 function csv(state,en){
   const {spec,names,table,fixed}=state;
   const label=t=>en?'Round '+(t+1):'第 '+(t+1)+' 轮';
   const columns=[en?'Alias':'代号',...table.map((_,t)=>label(t))];
   const rows=engine.analyze(spec,table,fixed).people.map(({id,seat})=>[names[id],...seat.map(i=>i===-1?'':String(i+1))]);
   const field=s=>'"'+(/^[=+@\-]/.test(s.normalize('NFKC'))?"'":'')+s.replaceAll('"','""')+'"';
   return '\uFEFF'+[columns,...rows].map(row=>row.map(field).join(',')).join('\r\n')+'\r\n';
 }
 return {name,aliases,roster,codes,example,restore,save,csv};
})();
if(typeof module!=='undefined')module.exports=MixRecords;
