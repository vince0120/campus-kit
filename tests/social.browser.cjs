'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict');
const site='https://vince0120.github.io/campus-kit/';
run(async({base,page,offline,fits})=>{
 const p=await page(320);
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s},configurable:true}));
 for(const [path,expected] of [
   ['meet/?course=private#group','meet/'],
   ['views/?lang=en&draft=secret#TV1-2-22-22-f','views/?lang=en'],
   ['mix/?lang=zh&name=Alice#class=32-8-10','mix/'],
   ['links/?lang=en&redirect=https://example.org/#kit=views,mix','links/?lang=en']
 ]){
   await p.goto(base+path);
   const en=expected.includes('?');
   const btn=p.getByRole('button',{name:en?'Copy tool link':'复制工具网址',exact:true});
   await btn.click();
   a.equal(await p.evaluate(()=>window.copied),site+expected);
   a.match(await p.innerText('#toast'),en?/without your data/:/不含你的数据/);
   await fits(p);
 }
 const q=await page(768);
 await q.context().setOffline(true);
 await q.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
 await q.goto(offline('uncertainty')+'?lang=en&note=private#example=gum');
 await q.click('footer .shareTool');
 a.equal(await q.inputValue('dialog:modal textarea'),site+'uncertainty/?lang=en');
 await q.getByRole('button',{name:'Done',exact:true}).click();await fits(q);
 await q.emulateMedia({media:'print'});a.ok(!await q.isVisible('footer .shareTool'));
 console.log('Public app links exclude personal state with and without the clipboard API');
}).catch(e=>{console.error(e);process.exitCode=1;});
