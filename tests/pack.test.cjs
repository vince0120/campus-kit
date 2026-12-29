const fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test'),readPack=require('./pack.cjs');
test('offline ZIP contains the same self-contained apps, directory and license notices',()=>{
 const files=readPack();
 const tools=fs.readdirSync('docs').filter(name=>fs.existsSync('docs/'+name+'/index.html'));
 const extra=['index.html','tour.html','LICENSE.txt','PDFJS-NOTICES.txt','PDF-LIB-NOTICES.txt','QR-NOTICES.txt','LEZER-NOTICES.txt','OCR-NOTICES.txt','SQLJS-NOTICES.txt','HIGHS-NOTICES.txt','POSTAL-MIME-NOTICES.txt','SHA256-NOTICES.txt','MARKDOWN-NOTICES.txt','START-HERE.txt'];
 for(const line of ['postal-mime 4.3.1 (MIT-0)','Copyright (c) 2021-2025 Andris Reinman']){
   a.ok(files.get('POSTAL-MIME-NOTICES.txt').toString().includes(line));
   a.ok(files.get('CampusKit-apply.html').toString().includes(line));
 }
 for(const line of ['js-sha256 1.1.0','Copyright (c) 2014-2026 Chen, Yi-Cyuan']){
   a.ok(files.get('SHA256-NOTICES.txt').toString().includes(line));
   a.ok(files.get('CampusKit-copycheck.html').toString().includes(line));
 }
 for(const line of ['@lezer/markdown 1.8.3','github-slugger 2.0.0','@lezer/common 1.5.7','@lezer/highlight 1.2.5']){
   a.ok(files.get('MARKDOWN-NOTICES.txt').toString().includes(line));
   a.ok(files.get('CampusKit-shelf.html').toString().includes(line));
 }
 a.equal(files.size,tools.length+extra.length);
 for(const file of extra)a.ok(files.get(file).length>100);
 for(const line of ['HiGHS and highs-js 1.16.1','Copyright (c) 2023 highs-js','Copyright (c) 2026 HiGHS']){
   a.ok(files.get('HIGHS-NOTICES.txt').toString().includes(line));
   a.ok(files.get('CampusKit-swap.html').toString().includes(line));
 }
 for(const line of ['sql.js 1.17.0','Copyright (c) 2017 sql.js authors']){
   a.ok(files.get('SQLJS-NOTICES.txt').toString().includes(line));
   a.ok(files.get('CampusKit-stack.html').toString().includes(line));
 }
 for(const notice of ['tesseract.js-core 7.0.0','tessdata_fast','Independent JPEG Group','Apache License']){
   a.ok(files.get('OCR-NOTICES.txt').toString().includes(notice));
   a.ok(files.get('CampusKit-ocr.html').toString().includes(notice));
   a.ok(files.get('CampusKit-grid.html').toString().includes(notice));
 }
 for(const key of ['common','lr','highlight','python']){
   const notice='@lezer/'+key+' ';
   a.ok(files.get('LEZER-NOTICES.txt').toString().includes(notice));
   a.ok(files.get('CampusKit-notebook.html').toString().includes(notice));
 }
 for(const line of ['qrcode-generator 2.0.4','Copyright (c) 2009 Kazuhiko Arase','jsqr 1.4.0','Apache License']){
   a.ok(files.get('QR-NOTICES.txt').toString().includes(line));
   a.ok(files.get('CampusKit-links.html').toString().includes(line));
 }
 a.match(files.get('PDF-LIB-NOTICES.txt').toString(),/^pdf-lib 1\.17\.1/);
 a.match(files.get('index.html').toString(),/<html data-offline data-pack /);
 const tour=files.get('tour.html').toString();
 a.match(tour,/<html data-offline data-pack /);
 a.doesNotMatch(tour,/<(?:script src|link rel="stylesheet" href)=/);
 a.equal((tour.match(/data:image\/webp;base64,/g)||[]).length,require('../docs/tour/examples.js').files.length);
 a.doesNotMatch(files.get('index.html').toString(),/data:image\/webp/);
 for(const slug of tools){
   const name='CampusKit-'+slug+'.html';
   const src=files.get(name).toString();
   a.equal(src.replace('<html data-offline data-pack ','<html data-offline '),fs.readFileSync('dist/'+name,'utf8'));
   a.doesNotMatch(src,/<(?:script src|link rel="stylesheet" href)=/);
 }
});
