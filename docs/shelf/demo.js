'use strict';
const ShelfDemo=(()=>{
 function records(en){
   const t=(a,b)=>en?b:a;
   const paper=[
     '# '+t('午间食堂等候观察','Lunch line study'),'',
     '!['+t('午间等候时间','Lunch wait times')+'](assets/lunch.PNG)','',
     '['+t('观察记录','Field notes')+'](docs/Field Notes.md)',
     '['+t('如何记录','Our method')+'](docs/notes.md#'+t('记录方式','our-method')+')',
     '['+t('第二周数据','Week two data')+'](data/daily.csv)','',
     '## '+t('结果','Results'),'',
     '!['+t('入口示意图','Entrance map')+'](assets/map.png)',
     '['+t('调查问卷','Survey form')+'](survey.txt)',
     '['+t('结果说明','Findings')+'](docs/notes.md#'+t('结果','results')+')',
     '['+t('回到结果','Back to results')+'](#'+t('结果','results')+')',
     '[GitHub Docs](https://docs.github.com/)',''
   ].join('\n');
   const details=['# '+t('观察笔记','Observation notes'),'',
     '## '+t('记录方法','Method'),t('在同一时段测量。','Measure at the same time of day.'),'',
     '## '+t('结果','Results'),t('周四排队用时最短。','Thursday had the shortest wait.'),'',
     '## '+t('局限','Limitations'),t('只观察了一个窗口。','Only one counter was observed.'),''].join('\n');
   const days=v=>'day,min\n'+v.map((m,i)=>(i+1)+','+m).join('\n')+'\n';
   return new Map([
     ['README.md',paper],['docs/notes.md',details],['docs/Field Notes.md',t('# 观察记录','# Field notes')],
     ['data/week1/daily.csv',days([11,14,8,13,9])],['data/week2/daily.csv',days([9,6,8,4,7])],
     ['survey.txt',t('等候了几分钟？','How many minutes did you wait?')]
   ]);
 }
 async function picture(en){
   const c=document.createElement('canvas');c.width=800;c.height=412;
   const g=c.getContext('2d');
   g.fillStyle='#f7f5eb';g.fillRect(0,0,800,412);
   g.fillStyle='#322e55';g.font='bold 37px sans-serif';
   g.fillText(en?'Lunch wait · min':'午间等候时间 · 分钟',44,59);
   g.fillStyle='#ee9254';g.beginPath();g.roundRect(596,24,160,50,25);g.fill();
   g.fillStyle='#4d2919';g.textAlign='center';g.font='bold 25px sans-serif';g.fillText(en?'WEEK 2':'第 2 周',676,58);
   g.strokeStyle='#ccd1d3';g.lineWidth=3;
   for(let i=0;i<4;i++){g.beginPath();g.moveTo(43,333-64*i);g.lineTo(757,333-64*i);g.stroke();}
   const names=en?['Mo','Tu','We','Th','Fr']:['一','二','三','四','五'];
   [9,6,8,4,7].forEach((v,i)=>{
     const x=123+139*i;
     g.fillStyle=i===3?'#ee9254':'#427e76';g.beginPath();g.roundRect(x-42,333-22*v,84,22*v,[12,12,0,0]);g.fill();
     g.fillStyle='#322e55';g.font='bold 33px sans-serif';g.fillText(v,x,321-22*v);
     g.font='30px sans-serif';g.fillText(names[i],x,383);
   });
   return new Promise(resolve=>c.toBlob(resolve,'image/png'));
 }
 async function files(en){
   const docs=records(en);docs.set('assets/Lunch.png',await picture(en));
   return Array.from(docs,([name,content])=>new File([content],name));
 }
 async function source(en){
   const items=await files(en),source=ShelfReader.folder(items,'demo','lunch-study');
   source.tracked=items.map(x=>x.name).filter(n=>n!=='survey.txt').join('\n');
   return source;
 }
 async function download(en){
   const items=await files(en);
   const zip=await Packet.tree(items.map(file=>({file,name:'lunch-study/'+file.name})));
   Kit.download('lunch-study.zip',zip,'application/zip');
 }
 return {records,source,download};
})();
if(typeof module!=='undefined')module.exports=ShelfDemo;
