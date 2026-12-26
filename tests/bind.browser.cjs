const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function ready(p){
 await p.waitForSelector('#sheet:not([hidden])');await p.waitForSelector('.thumb');
}
async function rect(p,x0,y0,x1,y1){
 await p.locator('#canvas').scrollIntoViewIfNeeded();
 const b=await p.locator('#canvas').boundingBox();
 await p.mouse.move(b.x+b.width*x0,b.y+b.height*y0);await p.mouse.down();
 await p.mouse.move(b.x+b.width*x1,b.y+b.height*y1,{steps:10});await p.mouse.up();
 await ready(p);
}
async function output(p,id,limit){
 await p.click('#build');
 await p.waitForSelector('#savePdf',{timeout:30000});
 await p.click('#zoom');await p.click('#zoom');
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#savePdf')]);
 const bytes=fs.readFileSync(await file.path());
 assert.ok(bytes.length<=limit);
 assert.ok(bytes.subarray(0,5).toString()==='%PDF-');
 assert.ok(bytes.toString('latin1').endsWith('%%EOF\n'));
 assert.equal(file.suggestedFilename(),'课程作业.pdf');
 if(process.env.BIND_QA_DIR)fs.writeFileSync(path.join(process.env.BIND_QA_DIR,id+'.pdf'),bytes);
 console.log(id,bytes.length,'/',limit);
 await p.click('#close');return bytes;
}
run(async({base,page,offline,fits})=>{
 const p=await page(1250);
 await p.goto(base+'bind/');
 await ready(p);await fits(p);
 await p.fill('#limit','0.18');
 const demo=await output(p,'demo',180000);
 assert.ok(demo.toString('latin1').includes('/Count 3'));
 await p.click('#mask');
 await rect(p,.66,.035,.98,.097);
 await p.click('#rotate');await ready(p);
 await p.click('#down');await ready(p);
 await p.fill('#limit','0.3');
 await output(p,'masked',300000);
 await p.click('#crop');await rect(p,.05,.045,.97,.98);
 await p.click('#undo');await ready(p);
 await p.click('#reset');await ready(p);
 assert.ok(await p.isHidden('#view'));
 const original=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=800;c.height=1000;const x=c.getContext('2d');
   x.fillStyle='white';x.fillRect(0,0,800,1000);x.fillStyle='#29a864';x.fillRect(80,100,640,800);
   x.fillStyle='#ef3956';x.fillRect(320,400,160,200);
   return c.toDataURL('image/jpeg',.95).split(',')[1];
 });
 const b=Buffer.from(original,'base64'),comment=Buffer.from('private-metadata-123');
 const originalWithComment=Buffer.concat([b.subarray(0,2),Buffer.from([255,254,0,comment.length+2]),comment,b.subarray(2)]);
 await p.setInputFiles('#files',[{name:'PRIVATE_ID_123.jpg',mimeType:'image/jpeg',buffer:originalWithComment}]);
 await p.waitForSelector('#demo',{state:'hidden'});await ready(p);
 assert.equal(await p.locator('.thumb').count(),1);
 await p.click('#crop');await rect(p,.1,.1,.9,.9);await p.click('#mask');await rect(p,.32,.32,.68,.68);
 await p.click('#rotate');await ready(p);
 await p.uncheck('#numbers');await p.check('#gray');await ready(p);
 const real=await output(p,'private',300000);
 const raw=real.toString('latin1');
 assert.ok(!raw.includes('private-metadata')&&!raw.includes('PRIVATE_ID_123')&&!raw.includes(' Tj'));
 assert.equal((raw.match(/\/Subtype \/Image/g)||[]).length,1);
 await p.click('#delete');assert.ok(await p.isDisabled('#build'));
 await p.setInputFiles('#files',{name:'bad.png',mimeType:'image/png',buffer:Buffer.from('bad')});
 await p.waitForSelector('#message.error');
 const q=await page(320);
 await q.goto(offline('bind'));await ready(q);await fits(q);
 await q.click('#rotate');await ready(q);await fits(q);
 await q.click('#build');await q.waitForSelector('#savePdf');await fits(q);await q.click('#next');
 assert.match(await q.innerText('#page'),/2 \/ 3/);
 console.log('Bind: reorder, crop, mask, rotate, size cap, metadata, grayscale, preview, no network and offline passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
