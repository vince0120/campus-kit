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
   const packedApps=[...files.keys()].filter(name=>/^CampusKit-[a-z0-9-]+\.html$/.test(name));
   a.deepEqual([...links].sort(),packedApps.sort());
   await p.fill('#find','从视频测加速度');
   a.equal(await p.locator('.tile:visible').getAttribute('href'),'CampusKit-motion.html');
   await p.fill('#find','');
   for(let i=0;i<6;i++){
     const demos=await p.locator('#demos a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
     a.equal(demos.length,3);
     for(const demo of demos)a.ok(files.has(demo.split(/[?#]/)[0]));
     if(i===0)a.equal(demos[2],'CampusKit-loop.html');
     if(i===5)a.deepEqual(demos,['CampusKit-backrow.html','CampusKit-copycheck.html','CampusKit-burst.html']);
     if(i===4)a.deepEqual(demos,['CampusKit-dorm.html?challenge=1','CampusKit-gap.html?listen=1','CampusKit-curve.html']);
     await p.click('#nextDemo');
   }
   await p.click('#buildSet');await p.click('[data-preset="0"]');await p.click('#previewSet');
   const selected=await p.locator('.tile:visible').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
   const exams=['changes','grade','review','folio','replay','bubble','due'];
   a.deepEqual(selected,exams.map(k=>'CampusKit-'+k+'.html'));
   await p.click('#kitCode');
   await p.waitForSelector('#url');
   a.ok(p.url().endsWith('CampusKit-links.html#kit='+exams.join(',')));
   a.equal(await p.inputValue('#url'),'https://vince0120.github.io/campus-kit/#kit='+exams.join(','));
   await p.goBack();await p.waitForSelector('#setBanner');
   await p.locator('.tile:visible').first().click();
   await p.waitForURL(url=>url.pathname.endsWith('CampusKit-changes.html'));
   await p.goBack();await p.waitForSelector('#setBanner');a.equal(await p.locator('.tile:visible').count(),7);
   await p.click('[data-group=""]');a.equal(p.url(),home);
   for(const file of links){
     a.ok(files.has(file));
     await p.locator('.tile[href="'+file+'"]').click();
     await p.waitForSelector('#help');await fits(p);
     a.ok(await p.isVisible('footer a.mobileRepo'));
     a.ok(await p.isVisible('footer .shareTool'));
     await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.publicLink=s},configurable:true}));
     await p.click('footer .shareTool');
     a.equal(await p.evaluate(()=>window.publicLink),'https://vince0120.github.io/campus-kit/'+file.slice('CampusKit-'.length,-5)+'/');
     a.equal(await p.getAttribute('footer a.mobileRepo','href'),'https://github.com/vince0120/campus-kit');
     a.ok(await p.isVisible('footer a.mobileRepo b[lang="zh-CN"]'));
     a.ok(p.url().endsWith(file));
     await p.click('a.brand');await p.waitForSelector('#find');
     a.equal(p.url(),home);
   }
   await p.click('#langHome');
   a.equal(await p.getAttribute('html','lang'),'en');
   a.match(await p.textContent('.lead p'),/Offline/);
   await p.click('#nextDemo');
   await p.click('#demos a[title="Three-View Lab"]');
   await p.waitForSelector('#help');a.equal(await p.getAttribute('html','lang'),'en');
   a.ok(p.url().endsWith('CampusKit-views.html?lang=en#TV1-2-22-22-f'));
   await p.click('.brand');await p.waitForSelector('#find');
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
