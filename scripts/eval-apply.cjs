'use strict';
// Pipe a synthetic inbox from eval-apply.py. No access to a mail account.
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../docs/apply');
const B=require(path.join(root,'engine.js'));
const {read}=require(path.join(root,'letters.js'))(require(path.join(root,'vendor/postal.js')));
(async()=>{
 const sample=JSON.parse(fs.readFileSync(0,'utf8'));
 const {book,files}=sample;B.valid(book);
 const start=JSON.stringify(book),rows=[];
 for(const file of files){
   const m=await read(fs.readFileSync(file));
   const result=B.match(book,m);
   rows.push([result.best,result.blockers,result.signals,m.date,m.attached,m.quoted,m.mid,m.refs,
     m.body.includes('DO-NOT-INDEX'),m.subject,m.digest,m.htmlOnly]);
 }
 if(JSON.stringify(book)!==start)throw Error('Matching changed the ledger');
 process.stdout.write(JSON.stringify(rows));
})().catch(error=>{console.error(error);process.exitCode=1;});
