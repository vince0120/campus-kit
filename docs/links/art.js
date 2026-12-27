'use strict';
const LinkArt=(()=>{
 const {h}=Kit;
 const digits=n=>String(n).padStart(2,'0');
 const font='system-ui,"Segoe UI","Microsoft YaHei",sans-serif';
 const mono='"Cascadia Mono","Consolas","Liberation Mono",monospace';
 function groups(s){
   if(typeof Intl.Segmenter!=='function')return Array.from(s);
   return Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s),x=>x.segment);
 }
 function wrap(g,s,width,byWord){
   if(!s)return [];
   const tokens=groups(s),out=[];
   let line='';
   for(const t of tokens){
     if(g.measureText(line+t).width<=width){line+=t;continue;}
     let pivot=line.lastIndexOf(' ');
     if(byWord&&pivot>line.length*.38){out.push(line.slice(0,pivot));line=line.slice(pivot+1)+t;}
     else{out.push(line);line=t;}
   }
   if(line)out.push(line);
   return out;
 }
 function block(g,s,x,y,w,height,start,min,weight,color,family=font,byWord=true){
   if(!s)return 0;
   g.fillStyle=color;g.textBaseline='top';g.textAlign='left';
   for(let n=start;n>=min;n--){
     g.font=weight+' '+n+'px '+family;
     const lines=wrap(g,s,w,byWord),dy=Math.ceil(n*1.25);
     if(lines.length*dy>height||lines.some(l=>g.measureText(l).width>w+.05))continue;
     if(!byWord&&n>min&&lines.length>1&&lines.at(-1).length<Math.min(13,lines[0].length*.33))continue;
     lines.forEach((line,i)=>g.fillText(line,x,y+dy*i));
     return dy*lines.length;
   }
   throw Error('fit');
 }
 function qr(g,code,cx,cy,box){
   const k=Math.floor(box/code.side),n=code.side*k;
   const x=Math.round(cx-n/2),y=Math.round(cy-n/2);
   g.fillStyle='#fff';g.fillRect(x,y,n,n);g.fillStyle='#000';
   for(const [j,i,r] of code.runs)g.fillRect(x+j*k,y+i*k,r*k,k);
   return {x,y,n,module:k};
 }
 function picture(code){
   const c=document.createElement('canvas');
   c.width=c.height=code.side*Math.floor(1152/code.side);
   qr(c.getContext('2d'),code,c.width/2,c.height/2,c.width);
   return c;
 }
 function slide(canvas,data,index,code,en){
   const card=data.cards[index];
   canvas.width=1920;canvas.height=1080;
   const g=canvas.getContext('2d');
   function shape(x,y,w,h,r,c){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();}
   g.fillStyle='#102f39';g.fillRect(0,0,1920,1080);
   g.lineWidth=2;g.strokeStyle='#31525a';
   for(let r=515;r<930;r+=60){
     g.beginPath();g.arc(1550,115,r,-Math.PI*.19,Math.PI*.94);g.stroke();
   }
   for(let y=840;y<1120;y+=33)for(let x=1255;x<1960;x+=33){
     g.beginPath();g.arc(x,y,3.4,0,Math.PI*2);g.fillStyle='#3b6266';g.fill();
   }
   shape(94,90,170,75,38,'#d9f889');
   g.font='bold 35px '+font;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#102f39';
   g.fillText(digits(index+1)+' / '+digits(data.cards.length),179,127);
   block(g,data.course,298,98,685,89,38,23,550,'#d7e9e6');
   const t=block(g,card.title,98,278,923,295,108,43,720,'#fff');
   block(g,card.note,102,Math.max(457,278+t+36),917,190,45,26,480,'#cee0df');
   shape(102,818,912,2,1,'#456069');
   block(g,card.url,102,853,917,188,37,20,500,'#d9f889',mono,false);
   shape(1110,147,715,715,48,'#fff');
   const region=qr(g,code,1467,505,681);
   shape(1323,899,287,74,37,'#102f39');
   g.fillStyle='#fff';g.font='600 36px '+font;g.textAlign='center';g.textBaseline='middle';
   g.fillText(en?'Scan to open':'扫码打开',1467,934);
   return region;
 }
 function pages(data,codes,perPage,repeat=1){
   const cards=data.cards.flatMap((v,i)=>Array(repeat).fill(i));
   const out=[];
   for(let j=0;j<cards.length;j+=perPage){
     const articles=cards.slice(j,j+perPage).map(index=>{
       const {title,note,url}=data.cards[index];
       return '<article class="printCard" data-i="'+index+'"><div class="printQR" aria-hidden="true">'+LinkCards.svg(codes[index])+'</div>'+
         '<div class="printBody"><div class="printTopic"><b>'+digits(index+1)+'</b><span dir="auto">'+h(data.course)+'</span></div>'+
         '<h2 dir="auto">'+h(title)+'</h2>'+(note?'<p dir="auto">'+h(note)+'</p>':'')+'</div>'+
         '<div class="printURL" dir="ltr">'+h(url)+'</div></article>';
     });
     out.push('<section class="paper '+(perPage===8?'eight':'four')+'">'+articles.join('')+'</section>');
   }
   return out;
 }
 function text(data){
   return (data.course?data.course+'\r\n\r\n':'')+data.cards.map(({title,url,note},i)=>
     digits(i+1)+'   '+title+'\r\n'+(note?note+'\r\n':'')+url).join('\r\n\r\n')+'\r\n';
 }
 const png=c=>new Promise((resolve,reject)=>c.toBlob(v=>v?resolve(v):reject(Error('save')),'image/png'));
 return {slide,picture,pages,qr,wrap,text,png,digits};
})();
