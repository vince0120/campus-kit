'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),run=require('./browser.cjs');
const D=require('../docs/lines/data'),F=require('../docs/lines/files');
const get=async(p,key)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(key)]);
 return {data:await fs.readFile(await d.path()),name:d.suggestedFilename()};
};
const table=(name,s)=>({name,mimeType:'text/plain',buffer:Buffer.from(s)});
const hit=async(p,...ids)=>{for(const id of ids)await p.click(id);};
async function grayscale(p,width,height){
 const png=await get(p,'#png');
 const summary=await p.evaluate(async url=>{
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas');
   const w=canvas.width=img.width,h=canvas.height=img.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
   const {data}=ctx.getImageData(0,0,w,h);
   let tint=0,black=0;
   for(let i=0;i<data.length;i+=4){
     if(data[i]!==data[i+1]||data[i]!==data[i+2]||data[i+3]!==255)tint++;
     if(data[i]<64)black++;
   }
   return [w,h,tint,black>500];
 },'data:image/png;base64,'+png.data.toString('base64'));
 a.deepEqual(summary,[width,height,0,true]);
}
async function bounds(p){
 const overflow=await p.evaluate(()=>Array.from(document.querySelectorAll('body,#work,#panels,#summary,#tools,.rail,.chart,.read,#quiz,#inspect,#valuesAt,#time,.series,.switch,.fields,#choices,#runNames,#content,#bottom,#modal[open],.body'))
   .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className));
 a.deepEqual(overflow,[]);
}
const load=async(p,text)=>{
 await p.click('#open');await p.fill('#raw',text);await p.click('#columns');
};
run(async({page,base,fits,offline})=>{
 const p=await page(1366),use=(...ids)=>hit(p,...ids);
 const txt=k=>p.innerText(k);
 await p.goto(base+'lines/');await p.waitForSelector('#work[data-ready=yes]');
 a.equal(await p.locator('[data-label]').count(),6);a.equal(await txt('#v0'),'83');a.equal(await txt('#v1'),'83');
 await use('#pick1');a.match(await txt('#quiz'),/再核对/);
 await use('#pick0');a.match(await txt('#quiz'),/答对/);
 a.equal(await txt('#v0'),'缺测');a.equal(await txt('#v1'),'57');
 a.equal(await p.locator('[data-trace].faint').count(),5);
 await p.press('#scrub','ArrowRight');a.equal(await txt('#v0'),'缺测');a.equal(await txt('#v1'),'70');
 await use('#next');a.equal(await txt('#v0'),'45');
 await use('#reset','[data-label="2"] text');a.equal(await p.getAttribute('#group2','aria-pressed'),'true');
 await p.check('#ink');await use('#facets');
 a.equal(await p.locator('[data-leader]').count(),0);
 await use('#slide');
 a.equal(await p.getAttribute('#graph svg','viewBox'),'0 0 1120 630');
 a.equal(await p.locator('#graph svg text').filter({hasText:'时刻（小时）'}).count(),1);
 const inspect=async()=>p.evaluate(()=>{
   const rects=[...document.querySelectorAll('#graph svg text')].map(node=>node.getBoundingClientRect());
   const meet=(r,k)=>Math.min(r.right,k.right)>Math.max(r.left,k.left)+.1&&Math.min(r.bottom,k.bottom)>Math.max(r.top,k.top)+.1;
   return rects.some((box,i)=>rects.slice(i+1).some(b=>meet(box,b)));
 });
 a.equal(await inspect(),false);
 await use('#language');a.equal(await inspect(),false);
 a.equal(await p.locator('#graph svg text').count(),58);
 await use('#output');await grayscale(p,2646,1488);
 await use('#close','#narrow','#together','#output');
 const chartHeight=Number(await p.getAttribute('#graph svg','height'));
 await grayscale(p,1004,Math.round(1004*chartHeight/540));
 await use('#close','#language','#paper');
 await use('#together','#output');
 const svg=await get(p,'#svg'),png=await get(p,'#png'),html=await get(p,'#html');
 a.match(svg.name,/\.svg$/);a.ok(!String(svg.data).includes('faint'));a.ok(!String(svg.data).includes('id="guide"'));
 a.match(String(svg.data),/id="lineDescription"/);a.match(String(svg.data),/10.24432\/C5RK5G/);
 a.ok(!String(svg.data).includes('#b53d19'));a.match(String(svg.data),/#191919/);
 a.equal(png.data.readUInt32BE(16),2008);a.ok(png.data.readUInt32BE(20)>900);
 const test=await page(500);await test.context().setOffline(true);
 await test.setContent(String(html.data));
 a.equal(await test.locator('section table').count(),6);
 a.equal(await test.locator('tbody tr').count(),144);a.equal(await test.locator('script').count(),0);
 a.equal(await test.locator('td').filter({hasText:'缺测'}).count(),2);
 await test.click('nav a[href="#s2"]');await fits(test);await test.close();
 const original=await get(p,'#project');a.equal(F.restore(String(original.data)).d.n,144);
 await use('#close','#examples','#lab','#pick0');
 a.match(await txt('#quiz'),/120/);a.match(await txt('#graph'),/@ 120/);
 await use('#next');a.equal(await txt('#v2'),'未列');
 await load(p,'time\t<Method>\tother\tignored\n2026-01-02\t20%\t19%\tAlice\n2026-01-01\t18%\t22%\tBob\n2026-01-03\t31%\t\tJane');
 await p.locator('#choices input').last().uncheck();await use('#draw');
 a.equal(await txt('#v1'),'缺测');a.match(await txt('#inspect'),/已按升序/);
 a.equal(await p.locator('#valuesAt method').count(),0);
 await use('#edit');await p.fill('#caption','</title><script>1</script>');await p.fill('#notes','<img src=x>');
 await use('#apply','#output');
 const edited=await get(p,'#html'),csv=await get(p,'#csv');
 for(const res of [edited,csv])a.doesNotMatch(String(res.data),/Alice|Bob|Jane|ignored|<script>/);
 a.match(String(edited.data),/&lt;img src=x&gt;/);a.equal(D.parse(D.read(String(csv.data))).holes,1);
 await use('#close');await use('#open');
 await p.setInputFiles('#file',table('actual.tsv','x\ta\tb\n1\t4\t7\n2\t5\t'));
 await p.waitForFunction(()=>document.querySelector('#raw').value.endsWith('5\t'));
 await use('#columns');
 await use('#draw');a.equal(await txt('#v1'),'缺测');
 await load(p,'x,y\n1,2\n1,3');await use('#draw');
 a.match(await txt('#problem'),/重复/);await use('#back','#compare');
 await p.setInputFiles('#runs',[
   table('private<A>.csv','step,train,test\n0,12,8\n2,20,19'),
   table('private<B>.csv','step,tag,value\n0,test,9\n2,test,17\n4,test,19')]);
 await p.waitForSelector('#tag');a.equal(await p.inputValue('#tag'),'test');
 await p.fill('#alias0','left');await p.fill('#alias1','left');await use('#compareDraw');a.match(await txt('#problem'),/不同/);
 await p.fill('#alias1','right');await use('#compareDraw');
 a.match(await txt('#graph'),/@ 2/);a.equal(await txt('#v0'),'未列');
 await use('#output');const file=await get(p,'#project');
 a.doesNotMatch(String(file.data),/private|train/);a.equal(F.restore(String(file.data)).d.series[1].name,'right');
 await use('#close','#open');await p.setInputFiles('#file',table('saved.json',original.data));await p.waitForSelector('#modal',{state:'hidden'});
 a.equal(await p.locator('.series').count(),6);a.ok(await p.isChecked('#ink'));
 a.equal(await p.isVisible('#quiz'),false);await fits(p);await p.close();
 const q=await page(320),go=(...ids)=>hit(q,...ids);
 await q.context().setOffline(true);await q.goto(offline('lines')+'?lang=en');
 await q.waitForSelector('#work[data-ready=yes]');await bounds(q);
 a.equal(await q.getAttribute('#narrow','aria-pressed'),'true');
 await q.tap('#pick0');a.match(await q.innerText('#quiz'),/Correct/);
 await go('#zoom');a.ok(await q.$eval('#viewport',e=>e.scrollWidth>e.clientWidth));await bounds(q);
 await go('#zoom','#facets','#edit');await bounds(q);await go('#close','#open','#sampleLong','#columns');
 await bounds(q);await go('#draw','#output');await bounds(q);
 const mobile=await get(q,'#png');a.equal(mobile.data.readUInt32BE(16),1004);
 await go('#close','#open','#compare');
 await q.setInputFiles('#runs',[
   table('file'.repeat(22)+'.csv','step,y\n1,1\n2,2'),table('β.tsv','step\ty\n1\t2\n2\t8')]);
 await q.waitForSelector('#tag');await bounds(q);await go('#compareDraw','#language','#slide');
 await bounds(q);await fits(q);
 console.log('Line Labels · gaps, tied labels, selected metrics, SVG, PNG, HTML, JSON, touch, offline tables and project replay passed');
});
