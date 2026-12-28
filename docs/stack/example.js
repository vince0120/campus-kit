'use strict';
const StackSample=(()=>{
 async function plot(pool,key,answer){
   const canvas=Sheets.canvas(1120,362),g=canvas.getContext('2d');
   g.scale(2,2);
   g.fillStyle='#f5f8fc';g.fillRect(0,0,560,181);
   g.lineWidth=.65;g.strokeStyle='#e1e9f2';
   for(let x=8;x<560;x+=16){g.beginPath();g.moveTo(x,0);g.lineTo(x,181);g.stroke();}
   for(let y=11;y<181;y+=16){g.beginPath();g.moveTo(0,y);g.lineTo(560,y);g.stroke();}
   const y=x=>107-48*Math.cos(2*Math.PI*(x-120)/224);
   g.beginPath();g.moveTo(21,107);g.lineTo(539,107);
   g.lineWidth=1.25;g.strokeStyle='#93a4b9';g.stroke();
   g.beginPath();g.moveTo(21,107);
   for(let x=21;x<=539;x+=1)g.lineTo(x,y(x));
   g.lineTo(539,107);g.closePath();
   g.fillStyle='#d6e6ffb9';g.fill();
   g.beginPath();for(let x=21;x<=539;x+=1)g.lineTo(x,y(x));
   g.strokeStyle='#335ec4';g.lineWidth=4;g.lineCap='round';g.stroke();
   g.strokeStyle='#be5531';g.fillStyle=g.strokeStyle;
   g.lineWidth=1.7;
   const mark=(x,y)=>{g.beginPath();g.arc(x,y,5.2,0,Math.PI*2);g.fill();};
   if(key==='lambda'){
     g.setLineDash([4,4]);
     for(const x of [120,344]){g.beginPath();g.moveTo(x,30);g.lineTo(x,59);g.stroke();mark(x,59);}
     g.setLineDash([]);
     g.beginPath();g.moveTo(120,30);g.lineTo(209,30);g.moveTo(255,30);g.lineTo(344,30);
     for(const x of [120,344]){
       const k=x===120?1:-1;
       g.moveTo(x+7*k,26);g.lineTo(x,30);g.lineTo(x+7*k,34);
     }
     g.stroke();
   }else{
     mark(344,59);g.beginPath();g.moveTo(344,59);g.lineTo(344,107);
     g.moveTo(339,100);g.lineTo(344,107);g.lineTo(349,100);g.stroke();
   }
   g.textAlign='center';g.font='bold 24px Georgia,serif';
   g.fillText(answer?(key==='lambda'?'λ':'A'):'?',key==='lambda'?232:364,key==='lambda'?37:91);
   g.font='italic 17px Georgia,serif';g.fillStyle='#4d637e';g.fillText('x',536,125);
   const file=await StackPhotos.encode(await new Promise(r=>canvas.toBlob(r,'image/png')));
   canvas.width=1;
   return pool.add(file,(key==='lambda'?'λ':'A')+(answer?' · 2':' · 1'));
 }
 async function example(){
   const {t}=StackWords,catalog=StackPhotos.pool();
   const entries=[
     [t('图中相邻波峰的距离表示什么？','What does the distance between adjacent crests represent?'),
      t('波长 λ。沿传播方向，相邻两个同相位点之间的距离。','The wavelength λ. It is the distance between successive points in phase along the direction of travel.'),'lambda'],
     [t('频率是 5 Hz，周期是多少？','What is the period at 5 Hz?'),'T = 1/f = 0.2 s'],
     [t('箭头标出的竖直距离叫什么？','What does the vertical arrow measure?'),
      t('振幅 A，即偏离平衡位置的最大距离。','The amplitude A, the maximum displacement from equilibrium.'),'amplitude'],
     [t('波长 2 m，频率 5 Hz，波速是多少？','Find the speed for a wavelength of 2 m at 5 Hz.'),'v = λf = 10 m/s'],
     [t('质点完成一次全振动，波向前传播多远？','How far does the wave travel in one period?'),t('一个波长。','One wavelength.')],
     [t('相隔半个波长的两点，相位差是多少？','What is the phase difference half a wavelength apart?'),'π rad (180°)']
   ];
   const rows=[];
   for(const [i,[front,back,plotKey]] of entries.entries()){
     const row={...StackTable.blank(),id:'W0'+(i+1),front,back,tags:t('物理 ','Physics ')+(plotKey?t('读图','Diagram'):t('波动','Waves')),
       source:t('波动笔记','Wave notes')+' · p. '+(i<3?4:5)};
     if(plotKey){
       row.frontImage=await plot(catalog,plotKey,false);
       row.backImage=await plot(catalog,plotKey,true);
     }
     rows.push(row);
   }
   return {catalog,rows,name:t('大学物理 · 波动','Physics · Waves'),demo:true};
 }
 return {example};
})();
