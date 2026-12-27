const run=require('./browser.cjs'),assert=require('node:assert/strict');
run(async({base,page,offline,fits})=>{
 const p=await page();await p.goto(base+'views/');await fits(p);
 assert.equal(await p.innerText('#amount'),'16 块');
 await p.click('[data-solve="least"]');assert.equal(await p.innerText('#amount'),'14 块');
 await p.click('[data-solve="most"]');assert.equal(await p.innerText('#amount'),'18 块');
 assert.match(await p.innerText('#status'),/吻合/);
 await p.click('#undo');assert.equal(await p.innerText('#amount'),'14 块');
 await p.click('[data-pick="2"]');await p.click('#raise');
 assert.ok(await p.locator('.plane .over').count()>0);
 await p.click('#undo');assert.match(await p.innerText('#status'),/吻合/);
 const box=await p.locator('#stage').boundingBox(),first=await p.innerHTML('#stage');
 await p.mouse.move(box.x+150,box.y+125);await p.mouse.down();await p.mouse.move(box.x+250,box.y+147,{steps:5});await p.mouse.up();
 assert.notEqual(first,await p.innerHTML('#stage'));await p.click('#home');assert.equal(first,await p.innerHTML('#stage'));
 await p.click('#design');await p.click('#empty');await p.click('[data-view=top][data-u="0"][data-v="0"]');
 assert.match(await p.innerText('#status'),/无解/);assert.ok(await p.isDisabled('#practice'));
 await p.click('[data-view=front][data-u="0"][data-v="1"]');await p.click('[data-view=right][data-u="0"][data-v="1"]');await p.click('#practice');
 assert.equal(await p.innerText('#amount'),'1 块');await p.click('#raise');assert.match(await p.innerText('#status'),/吻合/);
 await p.click('#code');await p.fill('#inputCode','TV1-2-33-22-0');await p.click('#accept');assert.ok(await p.isVisible('#err'));
 await p.fill('#inputCode','TV1-2-22-22-f');await p.click('#accept');await p.click('#reveal');
 await p.click('[data-solve="least"]');const least=await p.innerHTML('#heights');await p.click('[data-solve="other"]');
 assert.notEqual(least,await p.innerHTML('#heights'));assert.equal(await p.innerText('#amount'),'6 块');
 await p.evaluate(()=>{window.print=()=>{};});
 await p.click('#example');
 for(const key of [false,true]){
   await p.click('#print');if(key)await p.check('#withKey');await p.click('#accept');
   assert.equal(await p.locator('#sheet .print-answer').count(),key?1:0);
   if(process.env.CHECK_VIEWS)await p.pdf({path:process.env.CHECK_VIEWS+(key?'-answers':'-worksheet')+'.pdf',format:'A4',printBackground:true,margin:{left:'14mm',right:'14mm',top:'15mm',bottom:'15mm'}});
 }
 const mobile=await page(320);await mobile.goto(offline('views')+'#TV1-2-22-22-f');await fits(mobile);
 assert.equal(await mobile.inputValue('#size'),'2');await mobile.click('#reveal');assert.match(await mobile.innerText('#answer'),/7 种搭法/);
 await mobile.click('#clear');await mobile.click('#undo');await mobile.selectOption('#size','6');await fits(mobile);
 await mobile.click('#reveal');await mobile.click('[data-solve="most"]');await fits(mobile);
 assert.match(await mobile.innerText('#status'),/吻合/);await mobile.click('#code');await mobile.waitForSelector('#inputCode');await fits(mobile);
 console.log('Views: orthographic controls, two minima, conflicting silhouettes, worksheet, offline codes and touch widths passed');
});
