'use strict';
// An editable SVG for a lab report. Only values from the selected output
// and its variance budget appear in the figure.
const LabPlot=(()=>{
 const K=typeof module==='undefined'?Kit:require('../shared/common.js');
 const U=typeof module==='undefined'?Measurement:require('./model.js');
 const {h}=K;
 function chart(y,en=false){
   if(!y.u)throw Error('No variance');
   const tr=(cn,eng)=>en?eng:cn;
   const types={repeat:tr('均值','Mean'),paired:tr('配对组','Paired'),common:tr('共享','Shared'),instrument:tr('仪器','Device')};
   const palette={repeat:'#1a7869',paired:'#345f96',common:'#996323',instrument:'#597093'};
   const W=1160,row=54,parts=y.parts.slice().sort((a,b)=>b.variance-a.variance);
   const H=278+row*parts.length+(y.warnings.length?42:0);
   const clip=(s,n)=>{
     let size=0,t='';
     for(const a of s){
       size+=a.charCodeAt(0)<128?1:2;
       if(size>n)return t+'…';
       t+=a;
     }
     return t;
   };
   const text=(x,y,s,size=20,color='#183e37',weight=500,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'" text-anchor="'+anchor+'">'+h(s)+'</text>';
   const rect=(x,y,w,h,color,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>';
   const title=y.name+' · '+tr('标准不确定度分量','Standard uncertainty components');
   const chart=[rect(0,0,W,H,'#fff'),rect(0,0,10,117,'#29856e'),
     text(40,51,title,29,'#123e36',700),text(40,91,'u = '+U.pretty(y.u,7)+' '+clip(y.unit,48),22,'#2c6358'),
     text(1118,49,'CampusKit',22,'#39635b',600,'end'),text(1118,88,tr('一阶合成','First-order model'),17,'#546661',500,'end'),
     rect(32,131,1096,47,'#edf3f1',6),
     text(48,161,tr('来源','Source'),18),text(429,161,tr('占总方差的比例','Share of total variance'),18),
     text(928,161,tr('占比','Share'),18,'#183e37',600,'end'),text(1111,161,tr('标准分量','Standard u'),18,'#183e37',600,'end')];
   parts.forEach((part,i)=>{
     const y=182+i*row,v=part.variance,ratio=Math.max(0,Math.min(1,v/parts.reduce((s,p)=>s+p.variance,0)));
     const percent=ratio===0?'0%':ratio<.0005?'<0.05%':(100*ratio).toFixed(1)+'%';
     chart.push('<g><title>'+h(part.name)+'</title>',text(48,y+33,types[part.type],17,palette[part.type],650),
       text(135,y+33,clip(part.name,23),19),rect(430,y+19,365,14,'#ecf0ed',6),
       rect(430,y+19,Number((ratio*365).toFixed(4)),14,palette[part.type],6),
       text(928,y+33,percent,19,'#143e38',650,'end'),text(1111,y+33,U.pretty(part.u,5),19,'#203a34',500,'end'),
       rect(40,y+52,1080,1,'#e2e8e5'),'</g>');
   });
   const bottom=182+row*parts.length;
   chart.push(text(42,bottom+37,tr('每个配对组和每个共享来源各计一次。百分比可能因舍入略有偏差。','Paired trials and shared effects are each grouped by source. Percentages are rounded.'),18,'#475e58'));
   chart.push(text(42,bottom+69,tr('各来源的方差之和等于合成标准不确定度的平方。','The component variances sum to the squared combined standard uncertainty.'),18,'#475e58'));
   if(y.warnings.length)chart.push(text(42,bottom+109,tr('有模型警告，请在使用前核对计算明细。','Model warnings apply. Review the calculation before use.'),19,'#8f3d17',650));
   return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" font-family="Arial,PingFang SC,Microsoft YaHei,sans-serif" role="img"><title>'+h(title)+'</title>'+chart.join('')+'</svg>';
 }
 return {chart};
})();
if(typeof module!=='undefined')module.exports=LabPlot;
