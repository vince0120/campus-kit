'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'poster',labels:['海报分印','Poster Tiles'],width:1120,height:810,
 css:'header,.intro,footer,#bottom{display:none!important}main.shell{width:96%;padding-top:22px}#board{height:573px}#modal .body{gap:8px}#panel{gap:10px}#guard{max-height:41dvh}#modal{max-height:96dvh}#actions{padding-bottom:9px}',
 ready:'#work[data-ready=yes] .sheet',
 async walk({p,title,snap,click}){
   await title('四张 A4 够用，可是二维码被分到了两张纸上','Four A4 sheets, but the QR code sits across two of them.');
   await snap(2300,'start');
   await title('白线是接缝，橙色部分拼好后会被盖住','White lines show joins. Orange is the underlay.');
   await click('#whole');await snap(1750,'whole');
   await title('手动框住重点，或者在本机查找二维码','Draw a box or find QR codes on this device.');
   await click('#protect');await snap(1750,'guard');
   await title('还是四张纸。成品宽度从 368 降到 335.8 毫米','Still four sheets. Width falls from 368 to 335.8 mm.');
   await click('#scan');a.equal(await p.innerText('#boxCount'),'1 / 12');
   await snap(2450,'scan');await click('#useBoxes');
   await title('从左到右、从上到下拼，新纸压在旧纸上','Work across, then down. Place each new piece on top.');
   await snap(1950,'joined');await click('#tiles');
   await title('二维码完整留在右下角。损坏时单独补印 B2','The QR fits on B2. Replace just that sheet if needed.');
   await snap(2450,'tiles');
   await click('#detail');await p.selectOption('#go','3');await snap(1900,'repair');
 }
}).catch(e=>{console.error(e.message.slice(0,430));process.exitCode=1;});
