'use strict';
// Only the built-in examples can use the cached views. The online parser is
// always the same public resource, prepared independently of any selected PDF.
// The single-file edition substitutes the full parser for the view cache.
const FlowBoot=(()=>{
 const {$}=Kit,{t}=FlowLabels;
 const root=document.documentElement;
 const offline=root.hasAttribute('data-offline');
 const ready=()=>typeof PdfBundle==='string'&&PdfBundle.length>0;
 let pending=null,notify=false,timer=0;
 function state(value){
   root.dataset.parser=value;
   if(value!=='loading'){clearTimeout(timer);notify=value==='failed';}
   display();
 }
 function display(){
   $('loading').hidden=!notify;
   const failed=root.dataset.parser==='failed';
   $('notice').textContent=failed?
     t('解析组件下载失败，示例可以照常使用。','The PDF reader could not load. Both examples are still available.'):
     t('示例可以先试。打开自己的文件还需等待 PDF 组件下载。','Try the examples while the PDF reader loads for your own file.');
   $('retry').hidden=!failed;
 }
 function start(){
   if(ready()){state('ready');return Promise.resolve(true);}
   if(offline){state('failed');return Promise.resolve(false);}
   if(pending)return pending;
   notify=false;state('loading');
   timer=setTimeout(()=>{notify=true;display();},1600);
   pending=new Promise(resolve=>{
     const tag=document.createElement('script');
     tag.src='../folio/vendor/pdfjs.js';
     tag.async=true;tag.fetchPriority='low';
     const finish=()=>{
       pending=null;tag.remove();
       state(ready()?'ready':'failed');resolve(ready());
     };
     tag.onload=finish;tag.onerror=finish;
     document.head.appendChild(tag);
   });
   return pending;
 }
 async function sample(lang,tag){
   if(offline||typeof FlowDemoView==='undefined')return null;
   try{
     const data=FlowDemoView[lang],img=new Image();
     img.src=data.url;
     await img.decode();
     const canvas=document.createElement('canvas');
     canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
     canvas.getContext('2d').drawImage(img,0,0);
     return {canvas,view:data.view,content:data[tag]};
   }catch{return null;}
 }
 $('retry').addEventListener('click',start);
 if(ready())state('ready');
 else window.addEventListener('load',()=>{if(root.dataset.parser!=='failed')start();},{once:true});
 return {display,start,sample,ready};
})();
