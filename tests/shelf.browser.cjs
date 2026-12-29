'use strict';
const a=require('node:assert/strict'),run=require('./browser.cjs'),fs=require('node:fs/promises');
const os=require('node:os'),path=require('node:path'),P=require('../docs/collect/zip');
const D=require('../docs/shelf/demo'),M=require('../docs/shelf/parse'),R=require('../docs/shelf/reader'),C=require('../docs/shelf/check');
const call=async(p,...names)=>{for(const k of names)await p.click('#'+k);};
async function fit(p){
 const overflow=await p.evaluate(()=>[...document.querySelectorAll('body,main,#work,#project,#main,#detail,#content,#bottom,#modal[open],.snippet,#filters,details[open],.diff,.actions,.candidate,.compare,.name,.uploads,.opt,.revision')]
   .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth]));
 a.deepEqual(overflow,[]);
}
async function download(p,key,name){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+key)]);
 a.equal(d.suggestedFilename(),name);return fs.readFile(await d.path());
}
async function loaded(p){
 await p.waitForSelector('#work[data-ready=yes]');await p.waitForSelector('#modal',{state:'hidden'});
}
run(async({base,page,offline,fits})=>{
 const p=await page(1366);p.setDefaultTimeout(12000);
 const go=(...k)=>call(p,...k),read=k=>p.innerText('#'+k);
 await p.goto(base+'shelf/');await loaded(p);await p.waitForSelector('#photo canvas');
 a.match(await read('project'),/lunch-study/);a.equal(await p.locator('#list button').count(),6);
 a.equal(await p.innerText('ins'),'Lunch.png');await go('accept','language');
 a.match(await read('action'),/Undo edit/);await go('undo','language');
 await p.waitForSelector('#photo canvas');await go('accept','next','accept','next');
 await p.selectOption('#chapter','记录方法');await go('accept','next');a.equal(await p.locator('#accept').count(),0);
 await go('path1');a.match(await read('detail'),/week2/);await go('accept','next');
 a.match(await read('intro'),/缺少文件/);await go('change');await p.fill('#search','Lunch.png');
 a.equal(await p.locator('#options .opt').count(),1);await go('cancel','next');
 a.match(await read('intro'),/清单里没有/);await go('tabok');a.match(await read('intro'),/可定位/);
 await go('tabskip');a.equal(await p.locator('#detail a').count(),0);
 await go('document','cancel','export');await fit(p);a.match(await p.innerText('.revision'),/6 → 2/);
 const data=(await download(p,'md','README.fixed.md')).toString('utf8');
 const expected=D.records(false).get('README.md').replace('lunch.PNG','Lunch.png').replace('Field Notes','Field%20Notes')
   .replace('#记录方式','#记录方法').replace('data/daily.csv','data/week2/daily.csv');
 a.equal(data,expected);a.equal(M.parse(data).targets.length,9);
 await p.click('#details summary');
 const log=(await download(p,'txt','README-check.txt')).toString('utf8');
 a.doesNotMatch(log,/Lunch|assets|README\.md|github\.com|map\.png/);
 await p.check('#full');a.match(await read('log'),/Lunch.png/);await fit(p);
 await go('return0','undo','open','continue');await fit(p);
 const zip=await download(p,'example','lunch-study.zip');
 const source=await R.archive(new Blob([zip])),project=R.select(source);
 a.equal(project.docs.length,3);a.equal(project.files.size,7);
 const check=await C.report(await R.read(project));a.equal(check.counts.check,5);
 await p.setInputFiles('#archive',{name:'corrupt.zip',mimeType:'application/zip',buffer:Buffer.from('bad')});
 await p.waitForSelector('#problem');
 await p.setInputFiles('#archive',{name:'lunch-study.zip',mimeType:'application/zip',buffer:zip});
 await p.waitForSelector('#root');a.equal(await p.inputValue('#root'),'lunch-study/');
 await p.selectOption('#root','');a.equal(await p.inputValue('#doc'),'lunch-study/README.md');
 await p.selectOption('#root','lunch-study/');await go('run');await loaded(p);
 a.match(await read('project'),/lunch-study\.zip/);a.ok(!await p.isVisible('#photo canvas'));
 await go('preview');await p.waitForSelector('#photo canvas');await go('document');
 await p.click('#tracking summary');await p.fill('#tracked','../secret');await go('run');await p.waitForSelector('#problem');
 await go('clearList');await p.fill('#tracked','notes.md');await go('run');await loaded(p);await p.waitForSelector('#warning');await fit(p);
 await go('document');await p.selectOption('#doc','docs/notes.md');await go('clearList','run');await loaded(p);
 a.match(await read('heading'),/未识别到地址/);await go('help','ok');
 // Real browser folder input. Both the edited copy and the untouched original are checked byte for byte.
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'campuskit-shelf-'));
 const md=path.join(dir,'README.md'),asset=path.join(dir,'DATA.txt');
 const original='\ufeff# Test\r\n\r\n[week](data.txt "keep me")\r\n';
 try{
   await fs.writeFile(md,original);await fs.writeFile(asset,'private contents');
   await go('open');await p.setInputFiles('#picker',dir);await p.waitForSelector('#doc');await go('run');await loaded(p);
   await go('accept','review');
   const out=await download(p,'md','README.fixed.md');
   a.deepEqual(out,Buffer.from(original.replace('data.txt','DATA.txt')));
   a.equal(await fs.readFile(md,'utf8'),original);await go('close');await fits(p);
 }finally{await fs.unlink(md);await fs.unlink(asset);await fs.rmdir(dir);}
 const long='Monday-'.repeat(28)+'report.md';
 const sample=await P.tree([
   {name:'project-main/README.md',file:new Blob(['# Test\n\n[<b>PRIVATE</b>]('+long.toUpperCase()+')\n\n',
     '<a href="https://example.org/private">Do not load</a> <img src="https://example.org/image.png">\n\n',
     '[unsafe](javascript:void(0))\n\n![map](fake.png)\n\n[guide]('+long+'#unknown)'])},
   {name:'project-main/'+long,file:new Blob(['# A long title\n\n## More'])},
   {name:'project-main/fake.png',file:new Blob(['<svg><script>bad()</script></svg>'])}
 ]);
 for(const en of [false,true]){
   const q=await page(320),click=(...k)=>call(q,...k);
   q.setDefaultTimeout(12500);const watch=[];
   q.on('request',r=>{if(/^https?:/.test(r.url()))watch.push(r.url());});
   await q.context().setOffline(true);await q.goto(offline('shelf')+(en?'?lang=en':''));await loaded(q);
   await q.waitForSelector('#photo canvas');await fit(q);await q.tap('#accept');await click('review');await fit(q);await click('back','undo');
   await click('open');await fit(q);
   await q.setInputFiles('#archive',{name:'example.zip',mimeType:'application/zip',buffer:Buffer.from(await sample.arrayBuffer())});
   await q.waitForSelector('#doc');await fit(q);await click('run');await loaded(q);await fit(q);
   a.equal(await q.locator('#heading b,#heading img,#heading script').count(),0);
   a.match(await q.innerText('#heading'),/PRIVATE/);
   await click('change');await fit(q);await click('cancel','accept','export');await fit(q);
   await q.click('#details summary');a.doesNotMatch(await q.innerText('#log'),/PRIVATE|private|Monday/);
   await q.check('#full');await fit(q);await click('back','tabok','preview');
   await q.waitForFunction(()=>document.getElementById('preview')?.disabled);
   a.equal(await q.locator('#photo canvas').count(),0);
   await click('tabcheck');await q.selectOption('#select','5');await q.selectOption('#chapter','more');
   await click('accept','review');await fit(q);await click('close','tabskip');await fit(q);
   a.equal(await q.locator('#detail a,#detail img').count(),0);a.deepEqual(watch,[]);await fits(q);await q.close();
 }
 console.log('README Check: original bytes, shared sample ZIP, Git list, local folder, edit review, offline links and private reports passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
