'use strict';
const NoteOutput=(()=>{
 const {t,english}=NotebookWords,{h,$}=Kit;
 const S=NotesSheet,M=NotePair;
 const check=(value,code)=>{if(!value)throw Error(code);};
 async function fingerprint(file,signal){
   // A bounded local identifier made from 4 MiB blocks. It never leaves
   // this device unless the user shares a saved draft.
   if(!file)return '-';
   check(globalThis.crypto?.subtle,'browser');
   const step=4194304,ids=new Uint8Array(32*Math.ceil(file.size/step));
   for(let i=0;i<file.size;i+=step){
     signal?.throwIfAborted();
     const bytes=await file.slice(i,i+step).arrayBuffer();
     ids.set(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),i/step*32);
   }
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',ids));
   return Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('');
 }
 const dispose=async src=>{if(src?.pdf)await Reader.close(src.pdf.doc);};
 async function withPdf(src,file,tick,signal){
   const pdf=await SlidePages.open(file,(a,b)=>tick('PDF',a,b),signal);
   try{
     const id=await fingerprint(file,signal);
     signal.throwIfAborted();
     const pages=pdf.pages;
     if(!src){
       const slides=pages.map((_,i)=>({num:i+1,title:'',text:'',note:'',hidden:false,visuals:1,ignored:0,broken:false}));
       return {slides,orphans:0,fingerprint:'pdf-'+id,pdf,hasImages:true,kind:'pdf'};
     }
     const info=M.measure(src.slides,pages);
     return {...src,pdf,info,fingerprint:src.pptId+'/'+id,hasImages:true};
   }catch(err){await Reader.close(pdf.doc);throw err;}
 }
 async function open(ppt,pdf,tick,signal){
   check(ppt||pdf,'file');
   let src=null;
   if(ppt){
     const {slides,orphans}=await LectureNotes.read(ppt,(a,b)=>tick('PPTX',a,b),signal);
     const pptId=await fingerprint(ppt,signal);
     src={kind:'ppt',slides,orphans,pptId,fingerprint:pptId,hasImages:false};
   }
   if(pdf)src=await withPdf(src,pdf,tick,signal);
   return src;
 }
 function measure(){
   const c=document.createElement('canvas').getContext('2d');
   c.font='16px "Times New Roman","SimSun",serif';
   const widths=new Map();
   return s=>{
     let sum=0;
     for(const part of s){
       if(!widths.has(part))widths.set(part,c.measureText(part).width*.75);
       sum+=widths.get(part);
     }
     return sum;
   };
 }
 function pending(src,state,map){
   if(!src.info||state.mode!=='image')return [];
   return S.included(state).filter(i=>M.reason(src.info,map,i));
 }
 function visible(src,map,i){
   if(src.kind==='pdf'||src.kind==='sample')return i;
   return src.info?M.use(src.info,map,i):-1;
 }
 async function prepare(src,state,map,preview,tick,signal){
   const items=S.included(state),photos=new Map();
   check(items.length,'none');
   check(!pending(src,state,map).length,'review');
   if(preview)check(items.length<=120,'preview');
   let total=0,n=0;
   if(state.mode==='image')for(const i of items){
     signal.throwIfAborted();
     const j=visible(src,map,i);
     tick(t('整理课件','Collecting slides'),++n,items.length);
     if(j<0)continue;
     const picture=src.kind==='sample'?await NotesExample.picture(src,i):await SlidePages.picture(src.pdf,j,1120,signal);
     check((total+=picture.file.size)<=1024*1024*148,'memory');
     photos.set(i,picture);
   }
   signal.throwIfAborted();
   tick(t('安排续行','Laying out rows'),1,1);
   const plan=S.build(src.slides,state,photos,english(),measure());
   if(preview)check(plan.sheets.flat().length<=120,'preview');
   return plan;
 }
 let urls=[];
 function release(){
   for(const url of urls)URL.revokeObjectURL(url);
   urls=[];$('paper').replaceChildren();$('paper').hidden=true;
   $('paperSize').textContent='';document.body.classList.remove('printing');
 }
 function rows(plan,sheet,links){
   const d=plan.dims;
   const at=n=>(n/d.w*100).toFixed(5)+'cqw';
   const line=s=>'<div class="txt" dir="auto">'+h(s)+'</div>';
   const html=sheet.map(r=>{
     let left;
     if(r.picture){
       const url=links.get(r.index);
       left='<img alt="" src="'+url+'" style="max-height:'+at(d.picture.h)+'">';
     }else left=line(r.text||r.title);
     const right=r.entries.map(e=>'<b>'+e.label+'</b>'+line(e.text)).join('')+'<i></i>'.repeat(r.space);
     return '<section style="min-height:'+at(d.slot-13)+'"><div><b>'+h(r.label)+'</b>'+left+'</div><div>'+right+'</div></section>';
   }).join('');
   return '<div class="sheet" style="aspect-ratio:'+d.w+'/'+d.h+';--cols:'+(d.left/d.width*100)+'%;--scale:'+(100/d.w)+'cqw">'+
    '<div class="inner"><h2>'+h(plan.title)+'</h2><div class="columns"><span>'+plan.left+'</span><span>'+plan.right+'</span></div>'+html+'</div></div>';
 }
 function preview(plan,dialog,close){
   release();
   const links=new Map(),d=plan.dims;
   for(const r of plan.sheets.flat())if(r.picture){
     const url=URL.createObjectURL(r.picture.file);urls.push(url);links.set(r.index,url);
   }
   const sheets=plan.sheets.map(s=>rows(plan,s,links));
   let index=0;
   dialog(t('讲义预览','Preview'),
    '<div class="between wrap"><div class="row"><button id="minus" aria-label="'+t('上一页','Previous')+'">←</button><span id="number"></span><button id="plus" aria-label="'+t('下一页','Next')+'">→</button></div>'+
    '<button id="printNow" class="primary">'+t('打印或存 PDF','Print or save PDF')+'</button></div>'+
    '<div class="hint">'+t('按所选纸张原尺寸打印，关闭页眉和页脚。Word 的分页会随字体和打印设置变化。','Use the selected paper at actual size without headers or footers. Word pagination depends on fonts and print settings.')+'</div>'+
    '<div id="paperPreview"></div>',true);
   function show(){
     $('number').textContent=(index+1)+' / '+sheets.length;
     $('minus').disabled=!index;$('plus').disabled=index===sheets.length-1;
     $('paperPreview').innerHTML=sheets[index];
   }
   show();
   $('minus').onclick=()=>{index--;show();};$('plus').onclick=()=>{index++;show();};
   $('printNow').onclick=async()=>{
     const btn=$('printNow');btn.disabled=true;
     $('paperSize').textContent='@page{size:'+(d.w>600?'letter':'A4')+' portrait;margin:0}';
     $('paper').innerHTML=sheets.join('');
     try{await Promise.all([...$('paper').querySelectorAll('img')].map(el=>el.decode()));}
     catch{if(btn.isConnected){$('warning').textContent=t('图片未加载完成，请重试。','Could not load images. Retry.');$('warning').hidden=false;btn.disabled=false;}return;}
     if(!btn.isConnected)return;
     close(true);$('paper').hidden=false;document.body.classList.add('printing');
     window.print();
   };
 }
 addEventListener('afterprint',()=>{if(document.body.classList.contains('printing'))release();});
 return {open,withPdf,dispose,measure,pending,visible,prepare,preview,release};
})();
