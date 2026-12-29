'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),run=require('./browser.cjs');
const {PDFDocument}=require('../docs/handout/vendor/pdf-lib.js');
const R=require('../docs/loop/route'),L=require('../docs/loop/set'),X=require('../docs/loop/examples');
const id=n=>String(n+1).padStart(2,'0');
async function grab(p,k){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+k)]);
 return [d.suggestedFilename(),await fs.readFile(await d.path())];
}
async function fit(p){
 const bad=await p.evaluate(()=>[...document.querySelectorAll('body,main,#board,#play,#grid,button,#side,.progress,#track,.choice,.item,#work,#question,#content,.printing,#options,#paper,#bottom,#report,.body,#modal[open],label,footer,#finish')]
    .filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+2).map(x=>[x.id||x.className,x.clientWidth,x.scrollWidth]));
 a.deepEqual(bad,[]);
}
const hit=async(p,...keys)=>{for(const id of keys)await p.click('#'+id);};
const json=(body)=>({name:'private-lesson.json',mimeType:'application/json',buffer:Buffer.from(body)});
const path=d=>[...d.order,d.order[0]].map(id).join(' → ');
run(async({base,page,fits,offline})=>{
 const p=await page(1366),go=(...keys)=>hit(p,...keys),get=k=>p.innerText('#'+k);
 p.setDefaultTimeout(10000);
 await p.goto(base+'loop/');await p.waitForSelector('#work[data-ready=yes]');
 a.match(await get('question'),/08:00/);a.equal(await p.locator('.choice').count(),6);
 await go('pick01');a.match(await get('play'),/再算/);await go('pick03');
 a.equal(await p.getAttribute('.more','href'),'../audit/');
 await go('next','language');a.match(await get('question'),/lecture/);
 await go('reveal','next');
 for(const k of ['02','04','05','01'])await go('pick'+k,'next');
 a.match(await get('finish'),/4 \/ 6/);a.equal(await p.locator('#finish .item').count(),2);
 await go('drill');a.match(await get('content'),/classes/);await go('flip','repeat','flip','remembered','flip','remembered');
 a.match(await get('content'),/3 reveals/);await go('back');a.match(await get('finish'),/4 \/ 6/);
 await go('pass');a.equal(await p.getAttribute('.url','href'),X.home+'?lang=en');
 const [,png]=await grab(p,'png');a.equal(png.readUInt32BE(16),1440);a.equal(png.readUInt32BE(20),740);
 await go('close','other');a.match(await get('head'),/Eight lab/);
 await go('choose');await p.selectOption('#start','6');await p.fill('#round','73');await go('begin','share');
 a.equal(await p.getAttribute('.url','href'),X.invite('lab',73,6,true));
 await go('close','audit','early');a.match(await get('verdict'),/too soon/);
 const lab=X.sample('lab',true,73);
 const trace=R.rotate(lab.order,6).map(id).join(' ');
 await p.fill('#trace',trace);await go('check');a.match(await get('verdict'),/Return to the start/);
 await p.fill('#trace',trace+' 07');await go('check');a.match(await get('verdict'),/Full loop/);
 await p.fill('#trace','ZZ');await go('check');a.ok(await p.isVisible('#problem'));a.equal(await get('verdict'),'');
 await go('close','labels','muddle');a.match(await get('report'),/2 separate loops/);
 await go('original');a.match(await get('report'),/All strips/);
 const alt=X.sample('lab',true,74);
 await p.fill('#heads',L.headings(alt));await go('inspect');a.match(await get('report'),/different key/);
 await go('adopt','share');a.equal(await p.locator('#invitation').count(),0);
 const [,copy]=await grab(p,'saveJson');a.deepEqual(L.restore(copy.toString()).order,alt.order);
 await go('close','edit');await p.fill('#setTitle','PRIVATE <img src=x>');
 await p.fill('#rows','same\t2\ndiff\t2\nlast\t3');await go('validate');a.match(await get('problem'),/1 \/ 2.*Duplicate answer/);
 await p.fill('#rows','<script>wrong</script>\t1/2\twhy\nsecond\t50%\nthird\t3');await go('validate');
 a.equal(await p.locator('#use').isDisabled(),true);a.match(await get('confirm'),/Same value/);
 await p.check('#reviewed');const [,file]=await grab(p,'saveNew');await go('use');
 a.equal(await get('question'),'<script>wrong</script>');a.equal(await p.locator('#head img').count(),0);
 a.ok(!p.url().includes('PRIVATE'));await go('language','share');a.match(await get('content'),/自编/);
 await go('close','edit');await p.setInputFiles('#file',json('{}'));await p.waitForSelector('#problem');
 await p.setInputFiles('#file',json(file));await p.waitForSelector('#reviewed');await p.check('#reviewed');await go('use');
 a.equal(await p.locator('#grid .choice').count(),3);
 await go('print');a.match(await get('brief'),/不会生成二维码/);
 await p.selectOption('#size','Letter');await p.selectOption('#kind','slips');await p.fill('#groups','0');
 a.equal(await p.isEnabled('#pdf'),false);await p.fill('#groups','48');await go('later');a.equal(await get('current'),'2 / 8');
 await p.selectOption('#kind','key');a.match(await get('brief'),/仅供老师/);
 const [filename,data]=await grab(p,'pdf');a.equal(filename,'Loop-key-Letter.pdf');
 const key=await PDFDocument.load(data);a.equal(key.getPageCount(),1);a.equal(key.getPage(0).getWidth(),612);
 a.ok(!data.includes(Buffer.from('private-lesson.json')));
 await go('close','choose');await p.selectOption('#preset','morning');await go('begin','print');
 const [name,bytes]=await grab(p,'pdf');a.equal(name,'Loop-cards-A4.pdf');a.equal((await PDFDocument.load(bytes)).getPageCount(),2);
 await go('close');await fits(p);await fit(p);
 for(const english of [true,false]){
   const q=await page(320);q.setDefaultTimeout(10000);await q.context().setOffline(true);
   const click=(...keys)=>hit(q,...keys);
   await q.goto(offline('loop')+'?'+(english?'lang=en&':'')+'v=1&set=morning&start=3&round=1&email=PRIVATE#PRIVATE');
   await q.waitForSelector('#pick06');a.match(await q.innerText('#question'),/08:50/);await fit(q);
   await q.tap('#pick06');await fit(q);await click('next','share');
   a.equal(await q.getAttribute('.url','href'),X.invite('morning',1,2,english));await fit(q);
   await click('close','print');
   for(const k of ['slips','poster','cards','key']){await q.selectOption('#kind',k);await fit(q);}
   await click('close','audit','early');await fit(q);
   await click('close','labels','muddle');await fit(q);
   await click('close','choose');await fit(q);
   await click('close','help');await fit(q);
   await click('ok','edit','fill','remix');
   const t='W'.repeat(42),v=L.make(t,R.ids(24).map((_,i)=>({q:('题'.repeat(180)+i).slice(-180),a:('W'.repeat(36)+i).slice(-36),why:'W'.repeat(220)})));
   await q.fill('#setTitle',t);await q.fill('#rows',L.tsv(v));await click('validate');await fit(q);await click('use');
   await fit(q);await click('reveal');await fit(q);
   await click('next','labels','original');a.equal(await q.innerText('#report .route'),path(v));await fit(q);await click('close');
   await fits(q);await q.close();
 }
 console.log('Loop Cards: game, recall, repair, mobile, teacher files and private offline flow passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
