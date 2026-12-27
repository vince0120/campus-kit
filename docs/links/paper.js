'use strict';
function LinkPaper(tr,navigate){
 const {$}=Kit;
 const windowBox=$('paperWindow'),printRoot=$('paperOutput');
 let current=0,errors='',pageCount=0;
 const perPage=()=>Number($('count').value);
 const repeat=()=>Number($('repeat').value);
 function clear(){
   printRoot.replaceChildren();windowBox.replaceChildren();
   errors='';current=0;pageCount=0;$('print').disabled=true;
 }
 function fit(){
   const paper=windowBox.firstElementChild;
   if(!paper||!windowBox.clientWidth)return;
   const scale=Math.min(1,windowBox.clientWidth/paper.offsetWidth,520/paper.offsetHeight);
   paper.style.transform='scale('+scale+')';
   windowBox.style.height=Math.ceil(paper.offsetHeight*scale)+'px';
   paper.style.left=(windowBox.clientWidth-paper.offsetWidth*scale)/2+'px';
 }
 function show(index){
   current=Math.max(0,Math.min(index,pageCount-1));
   const page=printRoot.children[current];
   windowBox.replaceChildren();
   if(page)windowBox.append(page.cloneNode(true));
   fit();
   navigate(current,pageCount);
 }
 function layout(data,codes,selected,stay=false){
   const previous=current;
   clear();
   const copies=repeat(),multiple=perPage();
   const n=data.cards.length*copies;
   const message=$('fitMessage');
   if(!Number.isInteger(copies)||copies<1||copies>32||n>128||![4,8].includes(multiple)){
     errors=tr('每种 1 至 32 份，合计最多 128 张。','Use 1–32 copies each, up to 128 cards in total.');
   }else{
     const pages=LinkArt.pages(data,codes,multiple,copies);
     pageCount=pages.length;
     printRoot.innerHTML=pages.join('');
     const tooBig=new Set();
     for(const card of printRoot.querySelectorAll('.printCard')){
       for(const section of card.querySelectorAll('.printBody,.printURL')){
         if(section.scrollHeight>section.clientHeight+1||section.scrollWidth>section.clientWidth+1)
           tooBig.add(Number(card.dataset.i)+1);
       }
     }
     if(tooBig.size){
       errors=tr('以下卡片文字放不下，请换成每页 4 张或缩短内容。','Too much text. Use four per page or shorten these cards. ')+Array.from(tooBig).join(', ');
       printRoot.replaceChildren();pageCount=0;
     }
   }
   $('print').disabled=!!errors;
   message.className=errors?'error':'hint';
   message.textContent=errors||tr(n+' 张 · '+pageCount+' 页，沿虚线裁切。',n+' cards on '+pageCount+' page(s). Cut along the dashed lines.');
   windowBox.hidden=!!errors;
   if(!errors)show(stay?previous:Math.floor(selected*copies/multiple));
   else navigate(0,0);
 }
 $('print').onclick=()=>{if(!errors&&pageCount)window.print();};
 new ResizeObserver(fit).observe(windowBox);
 return {clear,layout,move:step=>show(current+step)};
}
