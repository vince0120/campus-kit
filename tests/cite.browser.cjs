const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const get=async(p,id)=>{const [item]=await Promise.all([p.waitForEvent('download'),p.click(id)]);return fs.readFileSync(await item.path());};
function contents(zip){
 const entries=new Map();let i=0;
 while(zip.readUInt32LE(i)===0x04034b50){
   const length=zip.readUInt32LE(i+18),n=zip.readUInt16LE(i+26);
   const name=zip.toString('utf8',i+30,i+30+n);
   const start=i+n+30;
   entries.set(name,zip.subarray(start,start+length).toString());i=start+length;
 }
 return entries;
}
const textFile=(name,content)=>({name,mimeType:'text/plain',buffer:Buffer.from(content)});
run(async({base,page,offline,fits})=>{
 const p=await page();await p.goto(base+'cite/');await fits(p);
 a.equal(await p.locator('.entry').count(),2);a.equal(await p.locator('#details .refs mark').count(),2);
 a.equal(await p.locator('[data-kind="collision"] b').innerText(),'1');
 await p.locator('[data-rename]').last().click();
 await p.fill('#newKey','LinNotes2026');await p.locator('.ref').nth(1).check();await p.click('#confirm');
 a.equal(await p.locator('ins').count(),2);await p.click('#confirm');
 a.equal(await p.locator('[data-kind="collision"] b').innerText(),'0');
 await p.click('#back');a.equal(await p.locator('[data-kind="collision"] b').innerText(),'1');
 await p.locator('[data-rename]').last().click();
 await p.fill('#newKey','LinNotes2026');await p.locator('.ref').nth(1).check();await p.click('#confirm');await p.click('#confirm');
 await p.click('[data-kind="missing"]');await p.click('[data-missing]');
 await p.selectOption('#target','Chen2025');await p.check('.ref');await p.click('#confirm');await p.click('#confirm');
 a.equal(await p.locator('[data-kind="missing"] b').innerText(),'0');
 await p.click('[data-kind="similar"]');await p.locator('[data-merge]').last().click();await p.click('#confirm');
 await p.click('#confirm');a.ok(await p.isVisible('#verified'));await p.check('#verified');await p.click('#confirm');
 a.equal(await p.locator('[data-kind="similar"] b').innerText(),'0');
 a.equal(await p.locator('[data-kind="unused"] b').innerText(),'1');
 const zip=await get(p,'#export'),files=contents(zip);
 a.equal(files.size,4);a.match(files.get('main.tex'),/library \\cite\{Lin2026\}/);
 a.match(files.get('main.tex'),/class \\cite\{LinNotes2026\}/);
 a.doesNotMatch(files.get('main.tex'),/SeatsCopy|chen2025/);
 a.match(files.get('group.bib'),/LinNotes2026/);a.doesNotMatch(files.get('group.bib'),/SeatsCopy/);
 a.match(files.get('CampusKit-reference-report.txt'),/移除整条副本/);
 if(process.env.CITE_QA_DIR)fs.writeFileSync(path.join(process.env.CITE_QA_DIR,'sample.zip'),zip);
 const q=await page(320);await q.goto(offline('cite'));await fits(q);
 await q.click('#paste');await q.fill('#bib','@article{bad,title={Missing brace}');await q.click('#confirm');
 a.match(await q.innerText('#error'),/references.bib/);await q.click('#close');
 const bib='\ufeff@misc{Q,title={Example <img src=x>},year=2026}\r\n',tex='See \\cite{Q}. % \\cite{X}\r\n';
 await q.setInputFiles('#input',[textFile('收集.bib',bib),textFile('部分.tex',tex)]);
 await q.click('#confirm');a.equal(await q.locator('#items button').count(),0);
 await q.setInputFiles('#input',textFile('扩展.bib','@book{Q,title={<svg onload=alert(1)>}}'));await q.click('#confirm');
 a.equal(await q.locator('.entry img,.entry svg').count(),0);await fits(q);
 await q.locator('[data-rename]').last().click();await fits(q);
 await q.fill('#newKey','bad key');await q.click('#confirm');a.match(await q.innerText('#error'),/新键/);await q.click('#close');
 const exported=contents(await get(q,'#export'));
 a.equal(exported.get('收集.bib'),bib);a.equal(exported.get('部分.tex'),tex);
 await q.fill('#find','扩展');a.equal(await q.locator('#items button').count(),1);
 console.log('Cite: selective rekey, missing reference, reviewed merge, backup ZIP, BOM, mobile offline and escaping passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
