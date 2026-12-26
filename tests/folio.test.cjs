const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../docs/folio/indexer.js'),Reader=require('../docs/folio/reader.js');
const docs=[{name:'课件 A.pdf',pages:F.prepare([
 '高数讲义\n函数与极限\nPage 1','高数讲义\n导数是某个极限\nPage 2',
 '高数讲义\n使用牛顿\nPage 3','高数讲义\n莱布尼茨公式。\nPage 4',''])},
 {name:'另一份 | 讲义.pdf',pages:F.prepare(['Limit and Derivative','牛顿'])}];
const find=(term,trim=true)=>F.search(docs,F.topics(term)[0],trim);
test('normalization and aliases preserve a precise page map',()=>{
 assert.deepEqual(find('极 限 | ＬＩＭＩＴ').map(x=>[x.id,x.from]),[[0,1],[0,2],[1,1]]);
 assert.equal(F.topics('极限 | Limit\n极限\n微分').length,2);
 assert.throws(()=>F.topics(' \n | '));
 assert.throws(()=>F.topics('x'.repeat(91)));
});
test('running headers and footers can be restored for literal searches',()=>{
 assert.equal(find('高数讲义').length,0);
 assert.equal(find('高数讲义',false).length,4);
 assert.equal(find('page3',false).length,1);
 assert.equal(docs[0].pages[4].thin,true);
});
test('a term across adjacent pages skips repeated edges and retains both page numbers',()=>{
 const [hit]=find('牛顿莱布尼茨');
 assert.equal(hit.id,0);assert.equal(hit.from,3);assert.equal(hit.to,4);
 assert.equal(F.describe(F.collect([hit])),'A · 3–4');
 assert.equal(F.snippet(docs,hit).mark,'牛顿 莱布尼茨');
 assert.equal(find('公式。Limit').length,0);
 assert.equal(find('牛顿牛顿').length,0);
});
test('ranges are de-duplicated, sorted and exclude only unchecked occurrences',()=>{
 assert.equal(F.compress([9,3,8,2,2,1,6]),'1–3、6、8–9');
 const hits=find('极限|limit');
 const excluded=new Set([1]);
 assert.equal(F.describe(F.collect(hits,excluded)),'A · 1　/　B · 1');
 const raw=F.markdown(docs,[{name:'极限',hits,excluded,note:'自己 | 写的 <备注>'}]);
 assert.ok(raw.includes('A · 1　/　B · 1')&&!raw.includes('函数与极限'));
 assert.ok(raw.includes('自己 \\| 写的 \\<备注\\>'));
});
test('line extraction uses baseline, gaps and explicit EOL without inserting spaces within Chinese words',()=>{
 const item=(str,x,y,eol=false)=>({str,width:10,height:10,hasEOL:eol,transform:[1,0,0,1,x,y]});
 const text=Reader.text([item('牛',0,50),item('顿',10,50),item('A',30,50,true),item('one',0,40),item('two',0,28)]);
 assert.equal(text,'牛顿 A\none\ntwo');
});
test('adjacent physical documents never join, no bridge through an empty page',()=>{
 const d=[{pages:F.prepare(['甲',''])},{pages:F.prepare(['乙','甲','','乙'])}];
 assert.deepEqual(F.search(d,F.topics('甲乙')[0]),[]);
});
