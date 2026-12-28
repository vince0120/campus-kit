'use strict';
// An additional, fixed set of matching lecture slide decks. All processing
// is offline. Only page IDs, counts and diagnostics are printed.
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const {read,evaluate}=require('./eval-notes.cjs'),M=require('../docs/notes/pair.js');
const source=path.resolve(process.argv[2]),all=require('../research/notes-pairs.json');
const extra=process.argv.includes('--large');
const listing=all.filter(item=>!!item.large===extra);
const map=path.join(source,'names.json');
const names=fs.existsSync(map)?JSON.parse(fs.readFileSync(map,'utf8')):{};
const sum=(all,row)=>{for(const [k,n] of Object.entries(row))all[k]=(all[k]||0)+n;};
async function main(){
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage(),bad=[],groups=new Map();
   p.on('pageerror',e=>bad.push(e.name));
   p.on('request',r=>{if(/^https?:/.test(r.url()))bad.push('external');});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve(__dirname,'..','docs','notes','index.html')).href);
   await p.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<input id="evalFile" type="file">'));
   const summary={},combined={};
   const load=async (item,kind)=>{
     const [name,sha256]=item[kind];
     const local=path.resolve(source,names[sha256]||path.join(item.repo,name));
     a.ok(local.startsWith(source+path.sep));
     return read(p,{local,kind,sha256});
   };
   for(const [index,item] of listing.entries()){
     const {repo}=item;
     if(!groups.has(repo))groups.set(repo,[]);
     const slides=await load(item,'pptx'),pages=await load(item,'pdf');
     const full=slides.map((_,i)=>i),visible=full.filter(i=>!slides[i].hidden);
     const ids=pages.length===full.length?full:pages.length===visible.length?visible:null;
     const book=summary[repo]??={all:0,slides:0,pages:0,excluded:0,skipHidden:0,exact:0,sparse:0,original:{}};
     book.all++;book.slides+=slides.length;book.pages+=pages.length;
     if(!ids){
       book.excluded++;
       console.log('Different counts',index,slides.length,visible.length,pages.length);
       continue;
     }
     if(ids===full)book.exact++;else book.skipHidden++;
     const rows=evaluate(slides,pages,ids);
     book.sparse+=Number(M.measure(slides,pages).sparse);
     sum(book.original,rows.original);
     for(const [key,row] of Object.entries(rows))sum(combined[key]??={},row);
     if(rows.original.wrong){
       const matches=M.measure(slides,pages);
       const off=matches.rows.flatMap(({j,reason},i)=>slides[i].hidden||reason||ids[j]===i?[]:[[i+1,j+1]]);
       console.log('Check order',index,JSON.stringify(off));
     }
     groups.get(repo).push({slides,pages});
   }
   // Negative control, with wrapped order within each repository. Lectures
   // may reuse slides. Count suggestions here without assuming every one
   // corresponds to a different visual.
   let cross={};
   for(const [repo,group] of groups){
     if(group.length<2&&!extra)continue;
     for(const [i,{slides}] of group.entries()){
       const pages=extra?await load(all.find(x=>!x.large&&x.repo===repo),'pdf'):group[(i+1)%group.length].pages;
       const result=M.measure(slides,pages);
       const matched=result.rows.filter((_,j)=>!slides[j].hidden);
       const offered=matched.filter(x=>!x.reason).length;
       const before=matched.filter(x=>!x.reason||x.reason==='deck').length;
       sum(cross,{pairs:1,any:+!!offered,eligible:matched.length,offered,before,anyBefore:+!!before,sparse:Number(result.sparse)});
     }
   }
   a.deepEqual(bad,[]);
   console.log(JSON.stringify({summary,combined,cross}));
 }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
