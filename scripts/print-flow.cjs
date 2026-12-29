'use strict';
// A different PDF producer and different typography from the ReportLab controls.
// Render only fictional pages with self-contained print CSS, no fonts or links fetched.
const path=require('node:path'),a=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const F=require('../docs/flow/engine');
const lines=(n,id,detail)=>Array.from({length:n},(_,j)=>{
 const s=id+String(j+1).padStart(2,'0');
 return '<section><b>'+s+'</b> '+(j%3===0?'<i>Campus</i>':'Library')+' '+detail+'</section>';
}).join('');
const source=(index,kind)=>{
 const sideWidth=[26,31,36,41,46][index%5],large=index>=5;
 const head='<div class="top"><h1>H01 · Student projects and skills</h1><p>H02 · Course notes and field reports from work in two academic years</p></div>';
 const foot='<footer>F01 · Example for a layout class. Portfolio and references are available upon request.</footer>';
 const asSide=kind==='aside',block=kind==='cards',roles=kind==='roles';
 const n=large?7:9,m=large?6:8;
 const left=lines(n,'L',block?'notes':'tutor');
 const right=lines(m,'R','report for the field course');
 const duo=(first,second)=>'<div class="cols" style="grid-template-columns:'+sideWidth+'% 1fr"><div>'+first+'</div><div>'+second+'</div></div>';
 const paired=Array.from({length:m},(_,j)=>'<li><span>J'+String(j+1).padStart(2,'0')+' · Project lead</span>'+
   '<span>D'+String(j+1).padStart(2,'0')+' · 202'+j+'</span></li>').join('');
 let body,order,dual=true;
 const tags=s=>s.match(/\b[LRDJHFX]\d\d\b/g);
 if(roles){body='<ul>'+paired+'</ul>';order=tags(paired);dual=false;}
 else if(block){body=duo(left,right)+'<h2>X01 · A new project section across both columns</h2>'+duo(lines(3,'L','lab').replaceAll(/L0(\d)/g,'L1$1'),lines(3,'R','course').replaceAll(/R0(\d)/g,'R1$1'));order=tags(body);}
 else if(asSide){
   body='<div class="cols" style="grid-template-columns:'+sideWidth+'% 1fr"><div style="grid-column:2;grid-row:1">'+right+'</div><aside style="grid-column:1;grid-row:1">'+left+'</aside></div>';
   order=tags(left+right);
 }else if(kind==='aligned'){
   body='<div class="cols flat" style="grid-template-columns:'+sideWidth+'% 1fr">'+
     [...left.matchAll(/<section>.+?<\/section>/g)].map((x,j)=>x[0]+([...right.matchAll(/<section>.+?<\/section>/g)][j]?.[0]||'')).join('')+'</div>';
   order=tags(left+right);
 }else{body=duo(left,right);order=tags(left+right);}
 const seam=(45+630*sideWidth/100+12)*100/720;
 return {kind,order:['H01','H02',...order,'F01'],layout:{dual,top:11,bottom:89,x:seam},
   html:'<article class="'+kind+' '+(large?'large':'small')+'">'+head+body+foot+'</article>'};
};
const css='@page{size:720px 980px;margin:0}*{box-sizing:border-box}body{margin:0;font:15px/1.45 Arial,sans-serif}article{position:relative;height:980px;width:720px;padding:35px 45px;break-after:page}article:last-child{break-after:auto}.top{height:102px}h1{font-size:23px;margin:0 0 6px}h2{font-size:18px;margin:12px 0 17px}p{margin:0}.cols{display:grid;column-gap:24px}.aside aside{padding:7px;background:#eef4f0}.large{font:17px/1.55 Georgia,serif}section{padding:0 0 16px}.cards section{padding-bottom:9px}.narrow section:nth-child(even){margin-left:12px}footer{position:absolute;left:45px;bottom:43px;font-size:13px}ul{list-style:none;padding:0;margin:0}li{display:flex;justify-content:space-between;margin:0 0 20px}';
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage();await p.context().setOffline(true);
   const cases=['narrow','aligned','aside','roles','cards'].flatMap(k=>Array.from({length:10},(_,i)=>source(i,k)));
   await p.setContent('<!doctype html><html lang="en"><style>'+css+'</style><body>'+cases.map(c=>c.html).join('')+'</body></html>');
   await p.evaluate(()=>document.fonts.ready);
   const pdf=await p.pdf({preferCSSPageSize:true,printBackground:true});
   await p.goto(pathToFileURL(path.resolve('docs/folio/index.html')).href);
   const pages=await p.evaluate(async base=>{
     const doc=await Reader.open(new Blob([Uint8Array.from(atob(base),c=>c.charCodeAt(0))]));
     const out=[];
     try{
       for(let i=1;i<=doc.numPages;i++){
         const page=await doc.getPage(i),v=page.getViewport({scale:1});
         out.push({v:{w:v.width,h:v.height,mat:v.transform},data:await page.getTextContent()});page.cleanup();
       }
     }finally{await Reader.close(doc);}
     return out;
   },pdf.toString('base64'));
   a.equal(cases.length,pages.length);
   const counts={},errors=[];
   for(const [i,{v,data}] of pages.entries()){
     const page=F.geometry(v,data),layout=F.suggest(page),auto=F.build(page,layout);
     const c=cases[i],manual=F.build(page,c.layout);
     const group=counts[c.kind]??={pages:0,file:0,auto:0,manual:0};
     group.pages++;
     for(const [name,rows] of [['file',auto.file],['auto',auto.column],['manual',manual.column]]){
       const order=F.text(rows).match(/[LRDJHFX]\d\d/g)||[];
       a.deepEqual(order.slice().sort(),c.order.slice().sort(),'lost label at '+i);
       if(order.join()==c.order.join())group[name]++;
       else if(name==='auto')errors.push([i,layout,order.findIndex((s,k)=>s!==c.order[k])]);
     }
   }
   console.log(counts);console.log(errors.length,'pages requiring review',JSON.stringify(errors.slice(0,5)));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
