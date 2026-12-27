const run=require('./browser.cjs'), a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
run(async({base,page,fits})=>{
 const p=await page(320);await p.goto(base);await fits(p);
 const tools=fs.readdirSync('docs').filter(f=>fs.existsSync(path.join('docs',f,'index.html'))).map(f=>f+'/').sort();
 a.deepEqual((await p.locator('.tile').evaluateAll(a=>a.map(x=>x.getAttribute('href')))).sort(),tools);
 await p.fill('#find','收作业');a.equal(await p.locator('.tile:visible').count(),1);
 await p.fill('#find','ＰＤＦ 讲义');a.equal(await p.locator('.tile:visible').getAttribute('href'),'folio/');
 await p.fill('#find','不存在的内容');await p.click('#unfilter');
 a.equal(await p.locator('.tile:visible').count(),tools.length);
 await p.fill('#find','学号');await p.locator('.tile:visible').click();
 a.ok(p.url().endsWith('/collect/'));
 console.log('Home passed: inventory, search and mobile navigation');
});
