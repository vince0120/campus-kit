'use strict';
// Two original lecture slides. Use regular PDF Highlight annotations so the
// sample exercises the same import, geometry and export paths as a local file.
const RecallDemo=(()=>{
 const ink='#143d3e',muted='#47676c',teal='#147d70',violet='#55549a';
 const gold=[1,.82,.16],mint=[.27,.84,.63],rose=[1,.54,.57];
 function brush(c){
   function text(x,y,s,size=32,w=550,color=ink,align='left'){
     c.fillStyle=color;c.font=w+' '+size+'px Arial,"Microsoft YaHei",sans-serif';
     c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);
     return c.measureText(s).width;
   }
   function path(d,stroke=teal,width=5,fill=''){
     const p=new Path2D(d);
     if(fill){c.fillStyle=fill;c.fill(p);}
     if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
   }
   function dot(x,y,r,color,edge='',line=3){
     c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
     if(edge){c.strokeStyle=edge;c.lineWidth=line;c.stroke();}
   }
   function box(x,y,w,h,r,color){
     c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
   }
   return {text,path,dot,box};
 }
 function slide(no,en){
   const t=(zh,english)=>en?english:zh;
   const art=Sheets.canvas(2592,1620),c=art.getContext('2d');
   c.scale(1.8,1.8);c.lineCap=c.lineJoin='round';
   const {text,path,dot,box}=brush(c),marks=[];
   c.fillStyle='#fffefb';c.fillRect(0,0,1440,900);
   box(69,58,15,28,6,teal);
   text(102,74,t('神经科学  /  基础生理学','NEUROSCIENCE  /  PHYSIOLOGY'),24,650,teal);
   text(1370,74,'02    /    0'+no,24,650,muted,'right');
   text(68,158,no===1?t('神经元的基本结构','Anatomy of a neuron'):t('化学突触如何传递信号？','How does a chemical synapse work?'),55,700);
   path('M70 222H1370','#d2e1df',3);
   path('M70 799H1370','#d2e1df',3);
   text(69,850,t('示意图  ·  未按比例绘制','Schematic  ·  Not to scale'),24,500,muted);
   text(1370,850,'CampusKit   /   Recall Sheet',24,600,muted,'right');
   function label(x,y,s,color,d,target){
     const w=text(x,y,s,36,650,ink,'center');
     marks.push({color,boxes:[[x-w/2-8,y-25,x+w/2+8,y+24]]});
     path(d,muted,2.8);dot(...target,5,ink);
   }
   if(no===1){
     // Branches, soma and axon. Large, separated leader lines remain
     // readable after fitting the page on a phone.
     path('M371 476Q414 466 459 486C535 521 602 500 705 504S986 503 1060 492L1122 488','#307876',25);
     path('M371 476Q414 466 459 486C535 521 602 500 705 504S986 503 1060 492L1122 488','#97d7bd',15);
     for(const [d,w] of [
       ['M302 466Q271 406 232 399L190 357 M275 458L201 478L161 450 M294 495L222 543L182 606 M334 521L296 599L247 629 M303 435L313 379L347 337 M367 437L420 384L469 375 M374 515L412 563L449 567',12],
       ['M233 399L169 400L124 374 M203 369L208 339L182 301 M169 400L144 424L113 423 M161 450L111 495 M201 478L163 528L106 543 M228 538L200 564L155 566 M182 606L147 627 M296 599L320 652 M312 380L292 341 M420 384L399 348 M413 563L407 596L433 617 M449 567L477 552',7],
       ['M182 301L151 304 M182 301L172 276 M124 374L98 389 M124 374L122 351 M111 495L89 492 M111 495L123 519 M163 528L164 550 M147 627L128 666 M147 627L105 612 M247 629L230 669 M247 629L215 613 M320 652L354 661 M347 337L349 305 M347 337L372 321 M469 375L502 396 M469 375L493 350 M433 617L469 636 M433 617L418 645',4.5]
     ])path(d,teal,w);
     path('M244 399Q285 432 307 413Q314 429 332 414Q369 426 407 392Q356 461 445 482Q390 485 401 549Q364 520 335 558Q306 507 251 526Q303 480 220 474Q297 470 244 399Z',teal,6,'#9adcca');
     dot(333,479,38,'#5b59a0','#394779',4);
     dot(342,470,14,'#9189cd');dot(319,499,5,'#a49ad3');
     for(let i=0;i<4;i++){
       c.save();c.translate(493+142*i,499+(i===0?0:i===3?1:5));c.rotate([.075,0,-.014,-.07][i]);
       box(0,-37,117,74,31,'#aa632e');box(4,-33,109,66,28,'#f3bb64');
       box(14,-23,84,13,6,'#ffe4ac');
       for(const x of [23,87])path('M'+x+' -28q-11 24 0 56','#d19044',3);
       c.restore();
     }
     path('M1052 492Q1126 468 1154 419Q1189 373 1244 369 M1098 487Q1196 499 1236 453L1278 448 M1118 489Q1156 549 1220 566L1280 607',teal,11);
     path('M1190 387L1186 348 M1156 421L1232 407 M1205 478L1236 521L1294 513 M1170 546L1174 615 M1220 566L1280 565',teal,7);
     for(const [x,y] of [[1186,348],[1244,369],[1232,407],[1278,448],[1294,513],[1280,565],[1280,607],[1174,615]])
       dot(x,y,13,'#65b6a6','#187467',4);
     label(359,273,t('树突','Dendrites'),gold,en?'M254 278H226V331L236 403':'M294 278H226V331L236 403',[236,403]);
     label(470,717,t('胞体','Cell body'),mint,'M470 674V649L374 515',[374,515]);
     label(723,321,t('髓鞘','Myelin sheath'),gold,'M723 361V431L695 482',[695,482]);
     label(850,657,t('轴突','Axon'),mint,'M850 617V592L895 506',[895,506]);
     label(1176,715,t('轴突末梢','Axon terminals'),gold,'M1176 671V648L1277 608',[1277,608]);
     path('M625 740H948M922 726L950 740L922 754',teal,4);
     text(787,708,t('信号方向','Signal direction'),22,600,teal,'center');
   }else{
     box(70,269,562,481,38,'#f0f5f3');c.save();
     c.clip();
     path('M293 246V307C293 357 128 329 130 492Q143 540 350 524Q589 537 567 474Q568 366 406 323V246',teal,6,'#c6e8da');
     for(const [x,y] of [[243,428],[327,377],[430,424],[340,480]]){
       dot(x,y,37,'#fff7d9','#a97438',4);
       for(const [dx,dy] of [[-16,1],[3,-16],[14,12],[-6,18]])dot(x+dx,y+dy,6,'#e09a38');
     }
     path('M72 668Q163 604 356 616Q583 598 659 681V778H61Z',violet,7,'#dcd9fb');
     for(const [x,y] of [[182,630],[255,618],[383,616],[480,615],[556,628]]){
       c.save();c.translate(x,y);
       path('M-14 18V-27L0 -14L14 -27V18Z',violet,4,'#9389d2');
       c.restore();
     }
     for(const [x,y] of [[181,579],[224,549],[252,591],[279,563],[314,542],[355,560],[404,583],[464,557],[479,588],[528,541],[566,571]])dot(x,y,8,'#e49b31','#a26410',2);
     c.restore();
     text(354,695,t('突触后细胞','Postsynaptic cell'),28,620,violet,'center');
     function point(num,y,q,lines,color){
       dot(714,y,23,'#deeee8');text(714,y,'ABC'[num-1],24,700,teal,'center');
       text(760,y,q,30,580,muted);
       const boxes=[];
       lines.forEach((s,i)=>{
         const cy=y+58+i*50;
         const w=text(760,cy,s,34,670);
         boxes.push([753,cy-20,769+w,cy+20]);
       });
       marks.push({color,boxes});
     }
     point(1,306,t('突触小泡释放什么？','What do the vesicles release?'),[t('神经递质','Neurotransmitters')],gold);
     point(2,456,t('这些分子扩散经过哪里？','Which gap do they cross?'),[t('突触间隙','The synaptic cleft')],mint);
     point(3,606,t('随后发生什么？','What happens next?'),en?['They bind to receptors on the','postsynaptic membrane.']:['递质与突触后膜上的','相应受体结合。'],rose);
   }
   return {art,marks};
 }
 async function file(en){
   const {PDFDocument}=PDFLib;
   const doc=await PDFDocument.create({updateMetadata:false});
   for(const n of [1,2]){
     const {art,marks}=slide(n,en);
     const page=doc.addPage([720,450]);
     const image=await doc.embedJpg(await Sheets.jpeg(art,.96));art.width=1;
     page.drawImage(image,{x:0,y:0,width:720,height:450});
     for(const {color,boxes} of marks){
       const coords=boxes.map(([l,t,r,b])=>[l/2,450-b/2,r/2,450-t/2]);
       const q=coords.flatMap(([x,y,u,v])=>[x,v,u,v,x,y,u,y]);
       const rect=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...coords.map(v=>v[i])));
       const ref=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Highlight',F:4,C:color,Rect:rect,QuadPoints:q}));
       page.node.addAnnot(ref);
     }
   }
   const data=await doc.save({useObjectStreams:false});
   return new File([data],'CampusKit-neuron-'+(en?'en':'zh')+'.pdf',{type:'application/pdf'});
 }
 return {file};
})();
