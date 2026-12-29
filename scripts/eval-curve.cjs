'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const I=require('../docs/curve/input.js'),E=require('../docs/curve/engine.js');
const dir=process.argv[2],file=n=>path.join(dir,n);
const read=n=>I.read(fs.readFileSync(file(n)),n);
const data=JSON.parse(fs.readFileSync(file('expected.json'),'utf8'));
const sorted=items=>items.map(r=>JSON.stringify(r)).sort();
let bytes=0,files=0,combined=0;
for(const c of data.cases){
  const paths=fs.readdirSync(file(c.folder)).sort().map(n=>path.join(c.folder,n));
  const source=paths.map(read);
  const merged=Buffer.concat(paths.map(n=>fs.readFileSync(file(n))));
  bytes+=merged.length;files+=paths.length;
  for(const inputs of [source,[I.read(merged,'events.out.tfevents.joined')]]){
    const settings=E.plan(inputs);
    assert.deepEqual(settings.parts.slice(1).map(p=>p.mark),c.starts);
    for(const p of settings.parts.slice(1)){
      assert.equal(p.kind,'start');p.mode='from';
    }
    const output=E.assemble(inputs,settings);
    assert.ok(output.ready,c.folder);
    const raw=r=>[r.tag,r.step,r.v,r.wall];
    assert.deepEqual(sorted(output.rows.map(raw)),sorted(c.before),c.folder);
    assert.deepEqual(sorted(output.retained.map(raw)),sorted(c.after),c.folder);
    const exported=I.readText(E.csv(output));
    assert.deepEqual(sorted(exported.rows.map(raw)),sorted(c.after));
    combined++;
  }
  // Simulate a file copied during a write, or with one damaged record.
  for(const n of [1,4,12,15]){
    const partial=I.read(merged.subarray(0,merged.length-n));
    assert.ok(partial.tail>0);
    assert.equal(partial.rows.length,c.before.length-1);
  }
  for(const n of [1,8,12,merged.length-1]){
    const corrupt=Buffer.from(merged);corrupt[n]^=1;
    assert.throws(()=>I.read(corrupt,'events.out.tfevents.partial'),{kind:'crc'});
  }
}
const f=read(data.tensor.file);
assert.equal(f.skipped,6);
assert.deepEqual(Object.fromEntries(f.rows.map(r=>[r.tag,r.v])),data.tensor.expected);
assert.equal(f.rows.length,Object.keys(data.tensor.expected).length);
const m=read('accuracy');
const p=E.plan([m]),out=E.assemble([m],p);
assert.deepEqual(sorted(m.rows.map(r=>[r.step,r.v,r.wall])),sorted(data.mlflow));
assert.equal(out.unresolved,60);
assert.equal(out.ready,false);
assert.throws(()=>E.csv(out),{kind:'review'});
for(const policy of ['last','first']){
  p.policy=policy;
  const a=E.assemble([m],p);
  assert.ok(a.ready);
  const expected=data.mlflow.filter((_,i)=>i%3===(policy==='first'?0:2));
  assert.deepEqual(a.retained.map(r=>[r.t,r.v,r.wall]),expected);
}
console.log({eventFiles:files,bytes,comparisons:combined,tensors:f.rows.length,mlflow:m.rows.length,conflicts:out.unresolved});
