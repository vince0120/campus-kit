const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const run=require('./browser.cjs'),a=require('node:assert/strict'),readPack=require('./pack.cjs');
run(async({page,fits})=>{
 const p=await page(390),files=readPack(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'campuskit-pack-'));
 const home=pathToFileURL(path.join(dir,'index.html')).href;
 const own=[];
 try{
   for(const [name,bytes] of files){
     const full=path.join(dir,name);a.equal(path.dirname(full),dir);
     fs.writeFileSync(full,bytes,{flag:'wx'});own.push(full);
   }
   await p.context().setOffline(true);
   await p.goto(home);
   await fits(p);
   a.ok(!await p.isVisible('#downloadAll'));
   const links=await p.locator('.tile').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
   a.equal(links.length,files.size-5);
   await p.click('#buildSet');await p.click('[data-preset="0"]');await p.click('#previewSet');
   const selected=await p.locator('.tile:visible').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
   a.deepEqual(selected,['grade','review','folio','replay','due'].map(k=>'CampusKit-'+k+'.html'));
   await p.locator('.tile:visible').first().click();a.ok(p.url().endsWith('CampusKit-grade.html'));
   await p.goBack();await p.waitForSelector('#setBanner');a.equal(await p.locator('.tile:visible').count(),5);
   await p.click('[data-group=""]');a.equal(p.url(),home);
   for(const file of links){
     a.ok(files.has(file));
     await p.locator('a[href="'+file+'"]').click();
     await p.waitForSelector('#help');await fits(p);
     a.ok(await p.isVisible('footer a.mobileRepo'));
     a.equal(await p.getAttribute('footer a.mobileRepo','href'),'https://github.com/vince0120/campus-kit');
     a.ok(await p.isVisible('footer a.mobileRepo b[lang="zh-CN"]'));
     a.ok(p.url().endsWith(file));
     await p.click('a.brand');await p.waitForSelector('#find');
     a.equal(p.url(),home);
   }
   await p.click('#langHome');
   a.equal(await p.getAttribute('html','lang'),'en');
   a.match(await p.textContent('.lead p'),/Offline/);
   for(const [slug,query,lang] of [['uncertainty','lang=en','en'],['grade','directory=en','zh-CN']]){
     await p.click('a[href="CampusKit-'+slug+'.html?'+query+'"]');
     await p.waitForSelector('#help');a.equal(await p.getAttribute('html','lang'),lang);
     a.ok(await p.isVisible('footer a.mobileRepo b[lang="'+lang+'"]'));
     await p.click('.brand');a.equal(p.url(),home+'?lang=en');await p.waitForSelector('#find');
     a.equal(await p.getAttribute('html','lang'),'en');
   }
   await p.goto(pathToFileURL(path.resolve('docs','index.html')).href);
   await p.fill('#find','选课拼图');await p.locator('.tile:visible').click();
   a.ok(p.url().endsWith('plan/index.html'));await p.click('.brand');a.ok(p.url().endsWith('docs/index.html'));
   console.log('Offline pack: '+links.length+' tools and local round trips with networking disabled');
 }finally{
   for(const full of own)fs.unlinkSync(full);
   fs.rmdirSync(dir);
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
