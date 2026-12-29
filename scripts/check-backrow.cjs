'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{createHash}=require('node:crypto');
(async()=>{
 assert.ok(process.argv.length>=3,'Pass at least one local lecture PDF.');
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({offline:true}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network');});
   await p.goto(require('node:url').pathToFileURL(path.resolve('dist/CampusKit-backrow.html')).href);
   await p.waitForSelector('#work[data-ready=yes]');
   await p.evaluate(()=>{const f=document.createElement('input');f.type='file';f.id='f';f.hidden=true;document.body.append(f);});
   for(const file of process.argv.slice(2)){
     const bytes=fs.readFileSync(file);
     const sha=createHash('sha256').update(bytes).digest('hex');
     await p.setInputFiles('#f',path.resolve(file));
     const rows=await p.evaluate(async()=>{
       const f=document.getElementById('f').files[0];
       const doc=await Reader.open(f);
       const output=[];
       try{
         for(let i=1;i<=doc.numPages;i++){
           const p=await doc.getPage(i);
           try{
             const data=RowText.page(p.getViewport({scale:1}),await p.getTextContent());
             const s=RowGeometry.screen(RowGeometry.base);
             const {count,total,least}=RowGeometry.measure(data,s);
             const s2=RowGeometry.screen({...s,format:'768'});
             const alt=RowGeometry.measure(data,s2);
             const moves=[0,0,0],all=[];
             for(const r of data.runs){
               const rect=RowGeometry.focus(data,s,r),z=RowGeometry.project(data,s,rect);
               const eps=1e-7;
               if(rect.x>r.x+eps||rect.y>r.y+eps||r.x+r.w>rect.x+rect.w+eps||r.y+r.h>rect.y+rect.h+eps)throw Error('cut');
               if(z.gain<1-eps)throw Error('lost');
               if(RowGeometry.project(data,s).scale*r.em<s.h*s.limit/100-eps){
                 moves[0]++;if(z.scale*r.em>=s.h*s.limit/100-eps)moves[1]++;
                 if(z.gain>=2-eps)moves[2]++;
                 all.push(+z.gain.toFixed(3));
               }
             }
             if(moves[0]!==count)throw Error('unit');
             output.push({i,w:data.w,h:data.h,skipped:data.skipped,total,minimum:least?data.runs[least.i].em:null,count,old:alt.count,zoom:moves[1],double:moves[2],gains:all});
           }finally{p.cleanup();}
         }
       }finally{await Reader.close(doc);}
       return output;
     });
     const total=key=>rows.reduce((n,r)=>n+r[key],0);
     const values=rows.flatMap(r=>r.gains).sort((a,b)=>a-b);
     const summary={sha,version:b.version(),pages:rows.length,skipped:total('skipped'),total:total('total'),pagesWithText:rows.filter(x=>x.total).length,checkPages:rows.filter(x=>x.count>0).length,oldPages:rows.filter(x=>x.old>0).length,
       count:total('count'),old:total('old'),zoom:total('zoom'),double:total('double'),medianGain:values[Math.floor(values.length/2)]??null};
     console.log(summary);
     assert.ok(rows.length>0);
     if(process.env.BACKROW_STATS){
       const dir=path.resolve(process.env.BACKROW_STATS);
       fs.mkdirSync(dir,{recursive:true});
       const out=path.join(dir,sha+'.json');
       fs.writeFileSync(out,JSON.stringify({summary,rows}),{flag:'wx'});
     }
   }
   assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
