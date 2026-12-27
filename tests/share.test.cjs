const test=require('node:test'),a=require('node:assert/strict');
const L=require('../docs/share/ledger.js');
const book=rows=>({format:'CampusKit/share/1',name:'周末活动',people:['甲','乙','丙','丁'],rows});
const bill={id:1,type:'bill',title:'车辆',paid:[5000,3000,0,0],units:[1,1,1,0]};
const refund={id:2,type:'refund',of:1,to:3,value:2001};
const transfer={id:3,type:'paid',from:2,to:1,value:300};
let seed=101;
function rnd(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;}
test('decimal parsing never rounds a third decimal in secret',()=>{
 for(const [s,c] of [['０.０１',1],['0.29',29],['1.9',190],['100',10000],['00000.00',0],['999999.99',99999999]])a.equal(L.parse(s),c);
 for(const v of ['-1','+8','3.456','1.','1e2','NaN','1000000',''])a.throws(()=>L.parse(v));
 a.equal(L.money(-1),'−0.01');
});
test('zero-weight nonparticipants never pay, ties rotate between bills',()=>{
 a.deepEqual(L.divide(100,[1,1,1,0]),[34,33,33,0]);
 a.deepEqual(L.divide(100,[1,1,1,0],2),[33,33,34,0]);
 a.deepEqual(L.divide(489,[1,2,0,3]),[82,163,0,244]);
 for(let i=0;i<800;i++){
   const cents=rnd(99999999),weights=Array.from({length:1+rnd(79)},()=>rnd(9999));weights[0]++;
   const parts=L.divide(cents,weights,rnd(80));
   a.equal(L.sum(parts),cents);
   parts.forEach((p,j)=>a.ok(Math.abs(p-cents*weights[j]/L.sum(weights))<1.000001));
 }
});
test('joint payers, partial participation, refund recipient and transfer all balance',()=>{
 const s=L.compute(book([bill,refund,transfer]));
 a.equal(s.net,5999);a.equal(s.stats[3].cost,0);a.equal(s.stats[3].net,-2001);
 a.equal(s.stats[2].sent,300);a.equal(s.stats[1].got,300);
 a.equal(L.sum(s.stats.map(x=>x.net)),0);
 a.deepEqual(L.compute(JSON.parse(JSON.stringify(s.book))),s);
 a.match(L.receipt(s,3),/实际收到退款 ¥20.01/);
 a.doesNotMatch(L.formatPlan(s,true),/甲|乙|丙|丁|周末活动|车辆/);
});
test('full refund after multiple partial refunds cancels each share to the cent',()=>{
 for(let i=0;i<150;i++){
   const total=100+rnd(99999898),units=[rnd(5),1+rnd(9999),rnd(9000),rnd(9000)];
   const n1=1+rnd(total-2),n2=1+rnd(total-n1-1);
   const rows=[{...bill,paid:[total,0,0,0],units},...[n1,n2,total-n1-n2].map((value,i)=>({...refund,id:2+i,value,to:0}))];
   const state=L.compute(book(rows));
   a.equal(state.net,0);a.equal(state.transfers.length,0);
   a.ok(state.stats.every(x=>x.cost===0&&x.net===0));
 }
});
test('bad data, duplicate people, missing parents and over-refunds are rejected',()=>{
 for(const rows of [[refund],[bill,bill],[bill,{...refund,value:8001}],[bill,{...refund,value:1.2}],[{...bill,units:[0,0,0,0]}],[{...bill,paid:[1,1]}],[{...transfer,to:2}],[{...bill,paid:[5,0,-1,0]}],[{...bill,units:[1,1,1,'1']}],[{...bill,title:'\u202egnp'}]])a.throws(()=>L.compute(book(rows)));
 a.throws(()=>L.names(['Ａ','a']));a.throws(()=>L.compute({}));a.throws(()=>L.settle([1,2]));
});
function brute(xs){
 const values=xs.filter(Boolean);
 if(!values.length)return 0;
 let best=Infinity;
 for(let j=1;j<values.length;j++)if(values[0]*values[j]<0){
   const rest=values.slice(1);rest[j-1]+=values[0];best=Math.min(best,1+brute(rest));
 }
 return best;
}
function checkTransfers(vals,plan){
 const v=vals.slice();
 for(const t of plan.transfers){
   a.ok(t.value>0&&Number.isSafeInteger(t.value)&&v[t.from]<0&&v[t.to]>0);
   v[t.from]+=t.value;v[t.to]-=t.value;
 }
 a.ok(v.every(x=>x===0));
}
test('minimum payment count agrees with an independent recursive search on 250 ledgers',()=>{
 for(let i=0;i<250;i++){
   const vals=Array.from({length:1+rnd(7)},()=>rnd(19)-9);vals.push(-L.sum(vals));
   const plan=L.settle(vals);
   a.equal(plan.exact,true);checkTransfers(vals,plan);
   a.equal(plan.transfers.length,brute(vals));
 }
});
test('large groups use a bounded plan, and recorded transfers never repeat',()=>{
 const v=Array.from({length:79},()=>rnd(8000)-4100);v.push(-L.sum(v));
 const plan=L.settle(v);a.equal(plan.exact,false);checkTransfers(v,plan);a.ok(plan.transfers.length<=79);
 const rows=[bill,refund,transfer];
 for(const t of L.compute(book(rows)).transfers)rows.push({...t,type:'paid',id:rows.length+1});
 a.equal(L.compute(book(rows)).transfers.length,0);
});
