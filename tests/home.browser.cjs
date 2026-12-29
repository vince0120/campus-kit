const run=require('./browser.cjs'), a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
run(async({base,page,fits})=>{
 const p=await page(320);await p.goto(base);await fits(p);
 const tools=fs.readdirSync('docs').filter(f=>fs.existsSync(path.join('docs',f,'index.html'))).map(f=>f+'/').sort();
 a.deepEqual((await p.locator('.tile').evaluateAll(a=>a.map(x=>x.getAttribute('href')))).sort(),tools);
 await p.fill('#find','收作业');a.equal(await p.locator('.tile:visible').count(),1);
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>window.mockCopy=x},configurable:true}));
 await p.click('#shareHome');a.equal(await p.evaluate(()=>window.mockCopy),'https://vince0120.github.io/campus-kit/');
 a.equal(await p.locator('a.hub').getAttribute('href'),'https://github.com/vince0120/campus-kit');
 a.ok((await p.locator('#downloadAll').getAttribute('href')).endsWith('/CampusKit-offline.zip'));
 await p.fill('#find','');const listed=new Set();
 for(const group of ['study','lab','team','life']){
   await p.click('[data-group="'+group+'"]');
   a.equal(new URL(p.url()).hash,'#'+group);
   for(const link of await p.locator('.tile:visible').evaluateAll(nodes=>nodes.map(t=>t.getAttribute('href'))))listed.add(link);
 }
 a.deepEqual([...listed].sort(),tools);
 await p.fill('#find','<private>');await p.click('#shareHome');
 a.equal(await p.evaluate(()=>window.mockCopy),'https://vince0120.github.io/campus-kit/#life');
 await p.click('#unfilter');await p.goto(base+'#team');
 a.ok(await p.locator('a[href="pitch/"]').isVisible());a.ok(!await p.locator('a[href="motion/"]').isVisible());
 await p.click('[data-group=""]');
 await p.fill('#find','ＰＤＦ 讲义');
 a.deepEqual(await p.locator('.tile:visible').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['folio/','handout/','delta/','cue/','ocr/','mask/','notes/']);
 await p.fill('#find','录屏 课件 PDF');a.equal(await p.locator('.tile:visible').getAttribute('href'),'cue/');
 await p.fill('#find','ＰＤＦ 讲义 搜索');a.deepEqual(await p.locator('.tile:visible').evaluateAll(ns=>ns.map(n=>n.getAttribute('href'))),['folio/','ocr/']);
 await p.fill('#find','打印 双面');a.equal(await p.locator('.tile:visible').getAttribute('href'),'handout/');
 await p.fill('#find','换班 志愿');a.equal(await p.locator('.tile:visible').getAttribute('href'),'swap/');
 await p.fill('#find','海报 分印');a.equal(await p.locator('.tile:visible').getAttribute('href'),'poster/');
 await p.fill('#find','选题 导师 志愿');a.equal(await p.locator('.tile:visible').getAttribute('href'),'rank/');
 await p.fill('#find','交叉 引用 Word');a.equal(await p.locator('.tile:visible').getAttribute('href'),'xref/');
 await p.fill('#find','跳过 停顿');a.equal(await p.locator('.tile:visible').getAttribute('href'),'gap/');
 await p.fill('#find','不存在的内容');await p.click('#unfilter');
 a.equal(await p.locator('.tile:visible').count(),tools.length);
 await p.fill('#find','学号');await p.locator('.tile:visible').click();
 a.ok(p.url().endsWith('/collect/'));
 console.log('Home passed: inventory, search and mobile navigation');
});
