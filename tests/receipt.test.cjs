'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const R=require('../docs/receipt/match.js'),T=require('../docs/receipt/records.js');
const items=(p,i)=>{
 const mk=amount=>({title:String(amount),amount,ref:''});
 return R.addMany(R.addMany(R.blank(),'p',p.map(mk)),'i',i.map(mk));
};
const idSet=e=>e.ids.join(',');
test('Exact CNY amounts. Accept thousands separators, signed refunds and reject silent rounding',()=>{
 for(const [raw,want] of [['１，２３４．５６',123456],['-0.40',-40],[' ¥ 0.01',1],['99999999.99',9999999999],['￥1,111.2',111120]])a.equal(R.cents(raw),want);
 for(const raw of ['0','-0','0100.000','3.1.0','1,20','100,000,000.00','0,00.12','1e6','','€1','20元','100 000.00'])a.throws(()=>R.cents(raw),{code:'money'});
 a.equal(R.fmt(123456789),'¥1,234,567.89');a.equal(R.decimal(-1),'-0.01');
 const d=items([2500,-500],[2000]);
 a.equal(R.suggest(d.items).edges.length,0);a.equal(R.confirm(d,[1,2,3]).groups.length,1);
 a.throws(()=>R.confirm(d,[1,3]),{code:'balance'});
});
test('Small components separate forced multi-way matches from same-price ambiguity',()=>{
 const d=T.demo(true),q=R.suggest(R.remaining(d));
 a.deepEqual(q.edges.filter(e=>e.status==='fixed').map(idSet),['3,8,9']);
 a.equal(q.edges.filter(e=>e.status==='choice').length,4);a.equal(q.byId.get(6).length,0);
 a.equal(q.components[1].optimum.ways,2n);
 const changed=R.confirm(d,[4,11]);
 a.deepEqual(R.suggest(R.remaining(changed)).edges.map(idSet),['5,10','3,8,9']);
 a.throws(()=>R.confirm(changed,[4,10]),{code:'group'});
 a.throws(()=>R.validate({...d,items:d.items.filter(x=>x.id!==1)}),{code:'group'});
 a.deepEqual(R.restore(JSON.stringify(d)),d);
 a.throws(()=>R.restore('null'),{code:'project'});
 a.throws(()=>R.restore('[]'),{code:'project'});
});
test('A locally possible match can lose to a better whole-batch partition',()=>{
 const d=items([100,200,300],[300,200,100]);
 const q=R.suggest(d.items);
 a.deepEqual(q.edges.filter(e=>e.status==='fixed').map(idSet),[]);
 a.equal(q.edges.length,5);a.equal(q.components[0].optimum.ways,2n);
 const alt=R.suggest(items([100,200,300],[300,200]).items);
 a.deepEqual(alt.edges.filter(e=>e.status==='fixed').map(idSet),['2,5','3,4']);
 a.deepEqual(alt.edges.filter(e=>e.status==='other').map(idSet),['1,2,4']);
 const mixed=R.suggest(items([600],[150,200,250]).items);
 a.deepEqual(mixed.edges[0],{ids:[1,2,3,4],amount:600,status:'fixed'});
});
test('Overloaded components do not make claims about unique coverage',()=>{
 const same=n=>Array(n).fill(100);
 const local=R.suggest(items(same(12),same(12)).items);
 a.ok(local.limited&&local.edges.every(e=>e.status==='local'));
 const crowded=items([...same(50),...Array(10).fill(300)],[...same(50),...Array(10).fill(300)]).items;
 const d=R.suggest(crowded);a.equal(d.dense,true);a.equal(d.edges.length,0);
 const q=R.local(crowded,51);a.ok(!q.complete);a.equal(q.edges.length,80);
 a.ok(q.edges.every(e=>e.status==='local'&&e.ids.includes(51)));
 a.throws(()=>items(same(120),[100]),{code:'limit'});
});
test('Parse labeled monetary fields only, never arbitrary invoice numbers or totals that conflict',()=>{
 a.deepEqual(T.hints('发票号码：12345678901234567890\n价 税 合 计 （小 写） ￥1,234.50'),{amount:123450,ref:'12345678901234567890',ambiguous:false});
 a.equal(T.hints('Amount paid: CNY 500.01').amount,50001);
 a.equal(T.hints('Grand total\n¥10.30').amount,1030);
 a.equal(T.hints('Tax 300.00\nQuantity 200\nInvoice no. 100001').amount,null);
 a.equal(T.hints('实付金额: ¥1.00\n合计金额: ¥3.00').ambiguous,true);
 a.equal(T.hints('价税合计 ￥1.234').amount,null);
 a.equal(T.hints('invoice no. A12300\nInvoice total: 15.00').ref,'A12300');
 a.equal(T.hints('total due: USD 50.00').amount,null);
});
test('Imports are atomic and identifiers remain text. No spreadsheet formulas in exported labels',()=>{
 const records=T.parse('金额,编号,摘要\r\n"1,099.80",00001234567890123456,"灯,海报"\r\n82.40,002,=SUM(A1)');
 const d=R.addMany(R.blank(),'i',records);
 a.equal(d.items[0].ref,'00001234567890123456');
 a.equal(d.items[0].title,'灯,海报');
 a.match(T.csv(d,new Map(),false),/"'=SUM\(A1\)"/);
 a.ok(!T.csv(d,new Map(),true).includes('00001234567890123456'));
 a.ok(T.csv(d,new Map(),true,true).includes('00001234567890123456'));
 a.throws(()=>R.addMany(d,'i',[{amount:50,title:'重复',ref:'００２'}]),{code:'ref'});
 a.throws(()=>T.parse('item,amount\nA,5\nB,6.901'),{code:'money',detail:'3'});
 a.throws(()=>T.parse('item,cash,bad\nA,20,1'),{code:'table'});
 a.throws(()=>T.parse('item,amount\n"A,3'),{code:'table'});
 a.equal(T.parse('item\tamount\nA\t3')[0].amount,300);
});
test('Evidence follows content rather than filenames and cannot occur twice',async()=>{
 const raw=new Blob([Buffer.from('%PDF-1.4\nTest')]);
 const f=await T.inspect(raw,'invoice');
 a.equal(f.ext,'pdf');a.equal(f.digest.length,64);
 a.equal(T.signature([255,216,255]),'jpg');a.throws(()=>T.signature([60,33,104,116]),{code:'signature'});
 const d=items([500],[500]);d.items[1].evidence=[f];
 const pack=R.confirm(d,[1,2]),missing=T.packet(pack,new Map());
 a.deepEqual(missing.missing,[f.digest]);a.equal(missing.unlinked,1);
 const p=T.packet(pack,new Map([[f.digest,raw]]));a.equal(p.entries[0].name,'01-1-invoice-001-I2.pdf');
 d.items[0].evidence=[{...f,role:'payment'}];a.throws(()=>R.validate(d),{code:'repeat'});
 d.items[0].evidence=[{...f,role:'invoice'}];a.throws(()=>R.validate(d),{code:'evidence'});
});

test('1,600 random ledgers against independent subset and partition enumeration',()=>{
 let seed=282712;
 const draw=n=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>12)%n;
 for(let trial=0;trial<1600;trial++){
   const amounts=()=>Array.from({length:1+draw(4)},()=>1+draw(7));
   const all=items(amounts(),amounts()).items,valid=[];
   for(let mask=1;mask<2**all.length;mask++){
     const rows=all.filter((_,i)=>mask>>i&1);
     if(rows.length>4)continue;
     const left=rows.filter(x=>x.side==='p'),right=rows.filter(x=>x.side==='i');
     if(Math.min(left.length,right.length)!==1)continue;
     const net=rows.reduce((sum,r)=>sum+(r.side==='p'?1:-1)*r.amount,0);
     if(net)continue;
     valid.push({mask,key:rows.map(x=>x.id).join(','),amt:rows.reduce((sum,x)=>sum+x.amount,0)/2,len:rows.length});
   }
   let best=-1,count=-1,options=[];
   function visit(i,used,money,n,which){
     if(money>best||money===best&&n>count){best=money;count=n;options=[];}
     if(money===best&&n===count)options.push(which);
     for(let j=i;j<valid.length;j++){
       const e=valid[j];
       if(!(used&e.mask))visit(j+1,used|e.mask,money+e.amt,n+e.len,[...which,e.key]);
     }
   }
   visit(0,0,0,0,[]);
   const actual=R.suggest(all);
   a.equal(actual.limited,false);a.equal(actual.edges.length,valid.length);
   const labels=new Map(actual.edges.map(e=>[idSet(e),e.status]));
   for(const x of valid){
     const found=options.filter(set=>set.includes(x.key)).length;
     const expected=found===0?'other':found===options.length?'fixed':'choice';
     a.equal(labels.get(x.key),expected,'trial '+trial+' group '+x.key);
   }
   a.equal(actual.components.reduce((v,c)=>v*c.optimum.ways,1n),BigInt(options.length));
   a.equal(actual.components.reduce((v,c)=>v+c.optimum.amount,0),best);
   a.equal(actual.components.reduce((v,c)=>v+c.optimum.count,0),count);
 }
});
