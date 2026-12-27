const fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test'),readPack=require('./pack.cjs');
test('offline ZIP contains the same self-contained apps, directory and license notices',()=>{
 const files=readPack();
 const tools=fs.readdirSync('docs').filter(name=>fs.existsSync('docs/'+name+'/index.html'));
 a.equal(files.size,tools.length+4);
 for(const file of ['index.html','LICENSE.txt','PDFJS-NOTICES.txt','START-HERE.txt'])a.ok(files.get(file).length>100);
 a.match(files.get('index.html').toString(),/<html data-offline data-pack /);
 for(const slug of tools){
   const name='CampusKit-'+slug+'.html';
   const src=files.get(name).toString();
   a.equal(src.replace('<html data-offline data-pack ','<html data-offline '),fs.readFileSync('dist/'+name,'utf8'));
   a.doesNotMatch(src,/<(?:script src|link rel="stylesheet" href)=/);
 }
});
