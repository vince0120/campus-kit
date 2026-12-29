'use strict';
// After quote-corpus.py and scripts/offline.cjs, pass the scratch folder
// as the first argument. All processing is offline. Only counts are printed.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
async function main(){
 const root=path.resolve(process.argv[2]),tasks=JSON.parse(fs.readFileSync(path.join(root,'quote-private-cases.json'),'utf8'));
 const files=tasks.map(t=>{
   a.match(t.file,/^\d{4}\.[a-z0-9.-]+\.\d+\.pdf$/);
   return fs.readFileSync(path.join(root,t.file)).toString('base64');
 });
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage({offline:true}),errors=[];
   p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('unexpected request');});p.on('pageerror',()=>errors.push('page error'));
   await p.goto(pathToFileURL(path.resolve('dist/CampusKit-quote.html')).href);
   await p.waitForSelector('#work[data-ready=yes]');
   const counts=await p.evaluate(async({tasks,files})=>{
     const R=QuoteReader,M=QuoteMap,F=QuoteFind;
     const src=[],stats={};
     let labels=0,wrongPage=0,wrongSource=0,unique=0;
     try{
       for(const [i,data] of files.entries()){
         const file=new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],tasks[i].file,{type:'application/pdf'});
         src.push(await R.open(file));
       }
       const docs=src.map((s,i)=>R.attach(s,tasks[i].key));
       let manual=0;
       for(const [i,d] of docs.entries()){
         if(d.starts.length!==tasks[i].pages)throw Error('Unexpected page count');
         if(tasks[i].zh){
           if(d.tags)throw Error('Expected an unlabeled volume');
           M.offset(d,1,tasks[i].first);
           for(let j=0;j<d.starts.length;j++)if(M.pageLabel(d,j)===String(tasks[i].first+j))manual++;
         }else for(let j=0;j<d.starts.length;j++)if(M.pageLabel(d,j)===String(tasks[i].first+j))labels++;
         for(const [kind,page,label,value] of tasks[i].entries){
           const z=stats[(tasks[i].zh?"zh-":"")+kind]??={n:0,raw:0,located:0,top:0,exact:0,layout:0,hyphen:0,omission:0,near:0,boxes:0,limited:0,numbers:0,exactAlso:0};
           z.n++;
           if(src[i].pages[page-1].text.includes(value))z.raw++;
           const q=M.parse(d.key+':'+label+'\t'+value)[0];
           const report=F.search(q,docs);
           const same=h=>h.claim==='same'&&h.first===page-1&&h.last===page-1;
           if(report.hits.some(h=>same(h)&&h.number)){z.numbers++;if(report.hits.some(h=>same(h)&&h.kind==='exact'))z.exactAlso++;}
           if(report.hits[0]&&same(report.hits[0]))z.top++;
           if(report.truncated||report.nearLimited)z.limited++;
           const v=report.hits.find(same);
           if(!v)continue;
           z.located++;z[v.kind]++;
           if(R.boxes(d,v,page-1).length)z.boxes++;
           if(v.kind==='near'||report.truncated||report.direct!==1||kind==='digit')continue;
           // Re-run with a different paper or a shifted page label.
           unique++;
           const badPage={...q,pages:[String(label+1),String(label+1)]};
           const badSource={...q,key:tasks[(i+1)%tasks.length].key};
           if(F.search(badPage,docs,{near:false}).hits[0]?.claim==='page')wrongPage++;
           if(F.search(badSource,docs,{near:false}).hits[0]?.claim==='source')wrongSource++;
         }
       }
       return {labels,manual,stats,unique,wrongPage,wrongSource};
     }finally{await R.dispose(src);}
   },{tasks,files});
   a.deepEqual(errors,[]);
   console.log(JSON.stringify(counts));
   a.equal(counts.labels,54);a.equal(counts.manual,25);
   a.equal(counts.unique,counts.wrongPage);a.equal(counts.unique,counts.wrongSource);
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
