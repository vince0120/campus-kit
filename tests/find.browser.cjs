'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),E=require('../docs/english.js');
const examples=require('./find-cases.cjs');
const visible=p=>p.locator('.tile:visible').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href').split('/')[0]));
run(async({page,base,fits})=>{
 const p=await page();await p.goto(base);
 const original=await visible(p);
 const errors=await p.evaluate(({questions,inside,outside})=>{
   const input=document.querySelector('#find');
   function search(question){
     input.value=question;input.dispatchEvent(new Event('input'));
     return Array.from(document.querySelectorAll('.tile:not([hidden])'),n=>n.getAttribute('href').split('/')[0]);
   }
   const errors=[];
   for(const [slug,samples] of Object.entries(questions)){
     for(const q of samples.concat(inside[slug]||[])){
       const results=search(q);if(results[0]!==slug)errors.push({q,slug,results});
     }
   }
   for(const q of outside){const results=search(q);if(results.length)errors.push({q,results});}
   search('');return errors;
 },examples);
 a.deepEqual(errors,[]);a.deepEqual(await visible(p),original);
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>window.mockCopy=x},configurable:true}));
 await p.fill('#find','想查漏课再找自习室');a.deepEqual(await visible(p),['rooms','audit']);
 a.match(await p.textContent('#suggestion'),/按用途推荐/);
 await p.click('#langHome');a.deepEqual(await visible(p),['rooms','audit']);
 a.doesNotMatch(await p.textContent('#suggestion'),/\p{Script=Han}/u);
 await p.fill('#find','<img src=x onerror="alert(1)"> 两张板书照片怎么合并 ABC123');
 a.deepEqual(await visible(p),['board']);a.equal(await p.locator('#suggestion img').count(),0);
 await p.click('#shareHome');a.equal(await p.evaluate(()=>window.mockCopy),'https://vince0120.github.io/campus-kit/?lang=en');
 a.ok(!p.url().includes('ABC123'));
 a.ok(await p.evaluate(()=>!JSON.stringify([localStorage,sessionStorage]).includes('ABC123')));
 await p.fill('#find','');const english=Object.keys(E.cards).filter(E.available);
 a.deepEqual((await visible(p)).slice(0,english.length),english);
 await p.fill('#find','打印 双面');a.deepEqual(await visible(p),['gutter','handout']);
 await p.fill('#find','装订边 书脊');a.deepEqual(await visible(p),['gutter']);
 a.ok(await p.isHidden('#suggestion'));
 const q=await page(320);await q.goto(base+'#kit=cue,meet,board');
 await q.fill('#find','想查漏课再找自习室');a.ok(await q.isVisible('#expand'));a.deepEqual(await visible(q),[]);
 await q.click('#expand');a.deepEqual(await visible(q),['rooms','audit']);a.equal(await q.inputValue('#find'),'想查漏课再找自习室');
 await q.goBack();await q.waitForSelector('#setBanner');await q.fill('#find','');
 a.deepEqual(await visible(q),['cue','meet','board']);
 await q.fill('#find','老师挡住黑板了');a.deepEqual(await visible(q),['board']);
 await q.fill('#find','');a.deepEqual(await visible(q),['cue','meet','board']);
 await q.click('[data-group="life"]');a.ok(await q.isHidden('#quick'));
 await q.fill('#find','想查漏课再找自习室');a.deepEqual(await visible(q),['rooms']);await fits(q);
 await q.fill('#find','');await q.click('[data-group=""]');await q.click('#langHome');
 await q.waitForSelector('#quick');
 const demos=[];
 for(let i=0;i<6;i++){
   await fits(q);
   const urls=await q.locator('#demos a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
   a.equal(urls.length,3);
   if(i===0)a.equal(urls[2],'loop/?lang=en');
   if(i===5)a.deepEqual(urls,['backrow/?lang=en','copycheck/?lang=en','burst/?lang=en']);
   if(i===4)a.deepEqual(urls,['dorm/?lang=en&challenge=1','gap/?lang=en&listen=1','curve/?lang=en']);
   for(const url of urls){
     a.ok(url.includes('/?lang=en'));const slug=url.split('/')[0];a.ok(E.available(slug));
     demos.push(slug);
   }
   await q.click('#nextDemo');
 }
 a.equal(new Set(demos).size,18);
 await q.locator('#demos a').nth(1).tap();await q.waitForURL(base+'cue/?lang=en');
 a.equal(await q.getAttribute('html','lang'),'en');await fits(q);
 console.log('Find: curated questions, exclusions, scopes, privacy, literal queries and touch demos passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
