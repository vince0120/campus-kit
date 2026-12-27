'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const C=require('../docs/links/engine.js');
const base='https://example.edu/portal/';
test('ASCII destinations are exact byte for byte, Unicode is made printable',()=>{
 const raw='HTTPS://Example.edu/Join?id=a%2Bb&x=3#Week-1';
 a.equal(C.address(raw).url,raw);
 const url=C.address('https://例子.测试/讲义?题=一');
 a.match(url.host,/^xn--/);a.ok(url.flags.includes('encoded'));
 a.equal(url.url,new URL('https://例子.测试/讲义?题=一').href);
 for(const s of ['https://a.com','https://example.edu/?a=1,b=2#Q',url.url,raw,base+'x'.repeat(240-base.length)]){
   const code=C.make(s);C.verify(code,s);
   for(const [x,y,w] of code.runs)a.ok(x>=4&&y>=4&&x+w<=code.side-4&&y<code.side-4);
   a.ok(!C.svg(code).includes(s));
 }
});
test('require explicit web links, no embedded credentials or hidden delimiters',()=>{
 for(const x of ['javascript:alert(1)','data:text/plain,x','file:///tmp','https:example.edu','//example.edu','https:///example.edu',
   'http://user:pass@site.test/','https://@example.edu/','https://good.org\\@other.test/','https://a.edu/\n\tbad',
   'https://ex ample.org/','https://a.org/ab%Q#','https://a.org/\u202eabc',base+'x'.repeat(241-base.length)])
   a.throws(()=>C.address(x));
});
test('paste a spreadsheet or a URL list, report errors on the original line',()=>{
 const rows=C.parseRows('标题\t网址\t说明\r\n甲\t'+base+'\t注意逗号, 和符号 &\n\n'+base+'2');
 a.equal(rows.length,2);a.equal(rows[1].title,'example.edu');
 const doc={course:'试讲',type:'ck-links-1',cards:[...rows,{...rows[0],title:'另一个标签'}]};
 const result=C.validate(doc);
 a.equal(result.cards[2].duplicate,0);
 a.deepEqual(C.restore(C.serialize(doc)),doc);
 a.throws(()=>C.parseRows('\n'+base+'\nnot-a-link'),e=>e.row===3);
 a.throws(()=>C.restore('{"type":"ck-links-1","cards":[null]}'),/file/);
 a.throws(()=>C.parseRows(Array(33).fill(base).join('\n')),e=>e.row===33);
 a.throws(()=>C.parseRows('x\t'+base+'\th\ty'),/batch/);
});
test('scan lookup distinguishes missing, mismatched, and repeated labels',()=>{
 const ref=base+'#one',next=base+'#two';
 const scan=C.decode(C.raster(C.make(ref),5));
 a.deepEqual(C.lookup(scan,[{url:next},{url:ref},{url:ref}]),[1,2]);
 a.equal(C.matches(scan,next),false);
 a.deepEqual(C.lookup(null,[{url:ref}]),[]);
});
