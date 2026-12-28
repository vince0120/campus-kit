'use strict';
// A fictional campus observation, drawn locally. No template or third-party
// slides are distributed and no student names are present in the sample.
const NotesExample=(()=>{
 function build(en){
   const item=(a,b)=>en?b:a;
   const cases=[
    [item('午餐要排多久？','The lunch queue'),
     item('等候超过 10 分钟的人数','Waits over 10 minutes'),
     item('从加入队伍到拿到餐盘计时。两个时段分别观察 20 人，先比较比例，再看抽样时段。','Time each wait from joining the queue to collecting a tray. Compare two groups of 20 before pooling them.'),
     item('如果只在中午十二点调查，结果会偏高吗？','Would a noon-only survey overstate long waits?'),'bars'],
    [item('先定观察规则','Define the sample'),
     item('每 3 位记录 1 位','Record every third person'),
     item('随机选出第一位，然后每隔两人记录一次。两段使用相同的观察规则。','Pick the first person at random, then count every third arrival. Keep the rule the same for both slots.'),
     '','sample'],
    [item('排练时再看','Rehearsal only'),
     item('隐藏页','Hidden slide'),
     item('本页仅供排练使用，默认不出现在讲义里。','This hidden rehearsal slide stays out of the handout by default.'),'','hidden'],
    [item('先算各组比例','Compare the rates'),
     item('每组都观察了 20 人','20 observations in each group'),
     item('12 点有 14 人等了超过 10 分钟，13 点有 2 人。对应比例分别是 70% 和 10%。','At noon, 14 of 20 waited over 10 minutes. At 1 pm, only 2 did. The rates are 70% and 10%.'),
     '','rates'],
    [item('合起来看','Pool the groups'),
     item('把 40 次观察放在一起','40 observed waits'),
     item('这 40 人里有 16 人等了超过 10 分钟。样本比例为 40%，能否代表全天还需更多信息。','Of the 40 observed waits, 16 exceeded 10 minutes. Does this 40% describe the entire day?'),
     item('两个时段的人流量各是多少？','How many people arrived in each slot?'),'pool'],
    [item('人数不同怎么办？','Unequal traffic'),
     item('假设客流量之比为 3 比 1','Assume a traffic ratio of 3 to 1'),
     item('假设两组样本能分别代表各自时段，按 3 比 1 加权后，两个时段合计的估计比例是 55%。','If each sample represents its time slot, weighting them 3 to 1 yields a 55% estimate across these two slots.'),
     '','weights'],
    [item('下一次调查','A better survey'),
     item('换一天，再测一次','Repeat on another day'),
     item('增加调查日期，补上其他时段。记录各时段客流，不记录姓名或学号。','Include other days and times. Count arrivals per slot without recording identities.'),
     '','next']
   ];
   const slides=cases.map(([title,caption,note,memo,kind],i)=>({
     num:i+1,title,text:title+'\n'+caption+(kind==='bars'?'\n12:00   14 / 20\n13:00   2 / 20':''),
     note,memo,kind,caption,hidden:kind==='hidden',ignored:0,broken:false,alternatives:0,visuals:1
   }));
   return {kind:'sample',slides,orphans:0,en,hasImages:true,fingerprint:'example-v1-'+(en?'en':'zh'),
      label:item('食堂排队观察','Studying the lunch queue')};
 }
 function draw(canvas,s,en){
   canvas.width=1120;canvas.height=630;
   const c=canvas.getContext('2d',{alpha:false});
   const ink='#143f39',mint='#228465',fog='#f9fbf5',lite='#dbe9e2',red='#d56638';
   const fill=(x,y,w,h,color,r=0)=>{
     c.beginPath();c.fillStyle=color;c.roundRect(x,y,w,h,r);c.fill();
   };
   const label=(text,x,y,size=36,color=ink,bold=600)=>{
     c.font=bold+' '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
     c.fillStyle=color;c.fillText(text,x,y);
   };
   const tx=(zh,eng)=>en?eng:zh;
   const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
   fill(0,0,1120,630,fog);
   fill(62,52,66,12,mint,6);
   label(tx('抽样与估计','SAMPLING'),151,71,30,mint,700);
   label(String(s.num).padStart(2,'0'),1000,73,34,mint,700);
   label(s.title,62,166,68,ink,700);
   label(s.caption,64,231,40,'#4a625a',500);
   if(s.kind==='bars'||s.kind==='rates'){
     for(let i=0;i<2;i++){
       const y=305+i*135,x=226,n=i?2:14,color=i?red:mint;
       label(i?'13:00':'12:00',62,y+55,44);
       fill(x,y,608,78,lite,13);
       fill(x,y,608*n/20,78,color,13);
       label(s.kind==='rates'?(n*5)+'%':n+' / 20',872,y+56,49,color,700);
     }
   }else if(s.kind==='sample'||s.kind==='pool'){
     const count=s.kind==='pool'?40:18,cols=count===40?10:9;
     for(let i=0;i<count;i++){
       const x=105+99*(i%cols),y=322+(count===40?60:140)*Math.floor(i/cols);
       const selected=count===40?i<16:i%3===1;
       const color=selected?mint:'#c7dcd1';
       if(count===40)dot(x,y,23,color);
       else{dot(x,y,20,color);fill(x-31,y+26,62,45,color,[27,27,7,7]);}
     }
   }else if(s.kind==='weights'){
     for(let i=0;i<4;i++){
       const x=68+184*i;
       fill(x,305,165,187,i<3?mint:red,15);
       label(i<3?'70%':'10%',x+26,421,50,'#ffffff');
     }
     label('55%',840,426,89);
   }else if(s.kind==='next'){
     for(let i=0;i<3;i++){
       const x=70+i*330;
       fill(x,298,282,219,lite,18);
       fill(x,298,282,62,mint,[18,18,0,0]);
       label(tx('第 '+(i+1)+' 天','Day '+(i+1)),x+39,460,48);
     }
   }else label(tx('不随讲义分发','Not for distribution'),68,416,52,red);
   label(tx('虚构数据，仅用于演示','Illustrative data'),66,591,26,'#5c6f68',400);
   return canvas;
 }
 async function picture(source,index){
   const canvas=draw(document.createElement('canvas'),source.slides[index],source.en);
   const file=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.95));
   const {width,height}=canvas;canvas.width=canvas.height=1;
   return {file,width,height};
 }
 return {build,draw,picture};
})();
if(typeof module!=='undefined')module.exports=NotesExample;
