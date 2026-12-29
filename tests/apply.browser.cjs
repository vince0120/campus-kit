'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs/promises');
async function pull(p,id){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 const data=await fs.readFile(await file.path());
 return data.toString('utf8');
}
async function save(p,keep=true){
 await p.click('#output');
 if(!keep)await p.uncheck('#keep');
 return JSON.parse(await pull(p,'#json'));
}
async function open(p,b){
 await p.click('#output');
 await p.setInputFiles('#backup',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(b))});
}
const mail=(subject,body,mid,headers=[])=>({name:'private-'+mid+'.eml',mimeType:'message/rfc822',
 buffer:Buffer.from(['From: Special sender <hidden@private.invalid>','Subject: '+subject,
   'Date: Thu, 31 Dec 2026 23:45:00 -0800','Message-ID: <'+mid+'@replies.example>',...headers,'',body].join('\r\n'))});
const start=mail('Test invitation · Application ID HS-109','<p>Online assessment TEXT-SECRET</p><img src="https://pixel.example/x"><script>Test</script>'+
 '<blockquote>Application ID HS-208</blockquote>','first',['Content-Type: text/html; charset=UTF-8']);
const reply=mail('Re: Update','Join us for an interview!','second',['In-Reply-To: <first@replies.example>']);
const id=n=>n.toString(16).padStart(16,'0');
async function fit(p,fits){
 const duplicate=await p.evaluate(()=>[...document.querySelectorAll('[id]')].filter(el=>document.getElementById(el.id)!==el).map(el=>el.id));
 a.deepEqual(duplicate,[]);
 await fits(p);a.ok(await p.evaluate(()=>[...document.querySelectorAll('dialog[open],#inbox,.card')].every(n=>n.scrollWidth<=n.clientWidth+1)));
}
async function add(p,role,code){
 await p.click('#add');await p.fill('#company','Hill Studio');await p.fill('#role',role);
 await p.fill('#applied','2026-11-15');await p.fill('#code',code);await p.click('#saveJob');
}
run(async({base,page,offline,fits})=>{
 const p=await page();
 await p.goto(base+'apply/');
 a.equal(await p.inputValue('#target'),id(1));a.equal(await p.inputValue('#stage'),'');
 await p.click('#fileEvent');a.ok(await p.isVisible('#warning'));await p.click('#done');
 await p.selectOption('#stage','interview');await p.check('#more');await p.fill('#note','bring paper');
 await p.fill('#todo','choose a time');await p.fill('#due','2026-11-10');
 await p.click('#next');a.equal(await p.inputValue('#target'),'');a.equal(await p.inputValue('#stage'),'');
 await p.click('#prev');a.equal(await p.inputValue('#note'),'bring paper');
 await p.click('#fileEvent');await p.click('#confirm');
 const saved=await save(p);a.equal(saved.events.length,3);a.equal(saved.tasks.length,3);
 await p.click('#pick'+id(2));await p.selectOption('#stage','rejected');await p.click('#fileEvent');
 a.ok(await p.isDisabled('#confirm'));await p.check('#sure');await p.click('#confirm');
 await p.click('#undo');a.deepEqual(await save(p),saved);
 await p.click('#next');a.equal(await p.inputValue('#target'),'');
 await p.click('#skip');a.equal(await p.textContent('#counter'),'1 / 1');
 await p.click('#check'+id(6));a.equal(await p.textContent('#count'),'2');
 const draftTime=await p.inputValue('#when');
 await p.click('#job'+id(1));await p.click('#event');await fit(p,fits);await p.fill('#manualTime','2026-11-04T11:00');
 await p.selectOption('#manualStage','test');await p.fill('#manualNote','written later');await p.click('#nextManual');a.ok(await p.isDisabled('#confirm'));
 await p.click('#back');a.equal(await p.inputValue('#manualNote'),'written later');await p.click('#nextManual');
 await p.check('#sure');await p.click('#confirm');await p.click('#done');
 const appended=(await save(p)).events.at(-1);
 a.equal(appended.note,'written later');a.equal(appended.kind,'test');a.equal(appended.when,'2026-11-04T11:00');
 a.equal(await p.inputValue('#when'),draftTime);
 a.match(await p.innerText('#job'+id(1)),/面试/);
 await p.click('#job'+id(1));await p.locator('.history button').first().click();await p.click('#yes');await p.click('#done');
 a.equal((await save(p)).events.length,3);
 await p.click('#empty');await p.click('#paste');await p.fill('#subject','新材料');await p.fill('#body','公司：星茂\n岗位：设计\n申请编号：XM-100\n> WRONG');
 await p.click('#insert');a.doesNotMatch(await p.innerText('.snippet'),/WRONG/);
 await p.click('#from');a.equal(await p.inputValue('#company'),'星茂');a.equal(await p.inputValue('#role'),'设计');
 a.equal(await p.inputValue('#applied'),'');await p.fill('#applied','2026-01-10');await p.click('#saveJob');
 a.notEqual(await p.inputValue('#target'),'');
 await p.click('#clear');await p.click('#yes');a.ok(await p.isDisabled('#undo'));a.equal((await save(p)).jobs.length,1);
 await p.click('#language');a.equal(await p.textContent('h1'),'Application Inbox');await fit(p,fits);
 await p.close();
 for(const [width,where] of [[1366,base+'apply/'],[390,offline('apply')+'?lang=en'],[320,offline('apply')]]){
   const q=await page(width);await q.goto(where);await q.context().setOffline(true);await fit(q,fits);
   await q.click('#help');await fit(q,fits);await q.click('#done');
   await add(q,'Data Intern','HS-109');await add(q,'=2+3','HS-208');
   const before=await save(q);a.equal(before.jobs.length,2);a.equal(before.events.length,0);
   await q.setInputFiles('#file',[start,start,reply,mail('Reply','body','third')]);
   await q.waitForSelector('#busy',{state:'hidden'});
   await q.waitForSelector('#modal[open]');await q.click('#done');
   a.equal(await q.textContent('#counter'),'1 / 3');
   a.equal(await q.inputValue('#target'),before.jobs[0].id);
   a.equal(await q.inputValue('#when'),'2027-01-01T02:45');
   a.equal(await q.locator('#review img,#review script').count(),0);
   a.equal(await q.textContent('.snippet'),'Online assessment TEXT-SECRET');
   await q.click('#next');a.equal(await q.inputValue('#target'),'');await q.click('#prev');
   await q.selectOption('#stage','test');await q.check('#more');await q.fill('#todo','Reply, by Monday');
   await q.fill('#due','2027-01-04');await q.fill('#note','<img src=x> & paper');
   await q.click('#fileEvent');await fit(q,fits);await q.click('#confirm');
   a.equal(await q.inputValue('#target'),before.jobs[0].id);
   const b=await save(q);a.equal(b.events.length,1);a.equal(b.tasks.length,1);
   a.ok(b.events[0].mid.length===64&&b.events[0].digest.length===64);
   a.doesNotMatch(JSON.stringify(b),/TEXT-SECRET|replies\.example|private\.invalid|Special sender|Test invitation|first.eml/);
   const safe=await save(q,false);a.equal(safe.events[0].mid,'');a.equal(safe.events[0].digest,'');
   await q.click('#output');await fit(q,fits);const calendar=await pull(q,'#ics');
   a.match(calendar,/DTSTART;VALUE=DATE:20270104/);a.doesNotMatch(calendar,/Hill Studio|Monday|TEXT-SECRET/);
   await q.click('#output');await q.uncheck('#private');const details=await pull(q,'#ics');a.match(details,/Hill Studio/);
   await q.click('#output');const csv=await pull(q,'#csv');a.match(csv,/"'=2\+3"/);a.doesNotMatch(csv,/TEXT-SECRET|replies.example/);
   await q.setInputFiles('#file',start);await q.waitForSelector('#modal[open]');await q.click('#done');
   a.equal(await q.textContent('#counter'),'1 / 2');
   await open(q,{...b,body:'private'});await q.waitForSelector('#warning');await q.click('#done');
   a.deepEqual(await save(q),b);
   await open(q,b);await q.click('#yes');a.equal(await q.textContent('#counter'),'0');
   await q.setInputFiles('#file',reply);await q.waitForSelector('.letter');
   a.equal(await q.inputValue('#target'),before.jobs[0].id);
   await q.locator('.position').first().click();await fit(q,fits);a.equal(await q.locator('#panel img').count(),0);
   a.match(await q.innerText('#panel'),/<img/);
   await q.click('#editJob');await q.fill('#code','HS-208');await q.click('#saveJob');a.ok(await q.isVisible('#warning'));await q.click('#done');
   await q.check('#more');await q.fill('#todo','keep this draft');await q.fill('#due','2027-05-19');
   await q.click('#task');await fit(q,fits);await q.selectOption('#which',before.jobs[1].id);
   await q.fill('#solotodo','separate task');await q.fill('#solodue','2028-02-29');await q.click('#saveTask');
   const task=(await save(q)).tasks.at(-1);
   a.equal(task.title,'separate task');a.equal(task.date,'2028-02-29');a.equal(task.job,before.jobs[1].id);
   a.equal(await q.inputValue('#todo'),'keep this draft');a.equal(await q.inputValue('#due'),'2027-05-19');
   await q.click('#paste');await fit(q,fits);await q.fill('#pasteTime','2028-01-09T15:00');await q.fill('#body','First reply');
   await q.click('#insert');a.equal(await q.inputValue('#when'),'2028-01-09T15:00');
   await q.click('#prev');a.equal(await q.inputValue('#when'),'2027-01-01T02:45');
   await q.click('#clear');await q.click('#yes');a.ok(await q.isDisabled('#undo'));await fit(q,fits);
   await q.close();
 }
 console.log('Application Inbox · two roles, offline EML, reply chain, archive, tasks, confirmation and privacy passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
