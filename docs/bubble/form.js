'use strict';
// The same physical coordinates drive printing, recognition and review.
const BubbleForm=(()=>{
 const width=900,height=1260,options='ABCDE';
 const columns=[30,310,590,870];
 const anchors=[[30,30],[870,30],[870,1230],[30,1230]];
 const line=row=>205+44*row+26*Math.floor(row/5);
 const centers=Array.from({length:20},(_,i)=>line(i));
 const point=(i,j)=>[columns[Math.floor(i/20)]+75+41*j,line(i%20)];
 const marks=[];
 // Asymmetric registration key. No answers or identifying data are encoded here.
 for(const [y,bits] of [[31,'111001001011'],[1229,'100110101000']]){
   for(let i=0;i<bits.length;i++)marks.push({x:153+54*i,y,dark:bits[i]==='1'});
 }
 const box=(x,y,w,h=w,fill='#111')=>'<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
 const text=(x,y,s,size=16,weight=500,anchor='middle')=>'<text x="'+x+'" y="'+y+'" font-weight="'+weight+'" font-size="'+size+'" text-anchor="'+anchor+'">'+s+'</text>';
 function card(answers=[]){
   const out=['<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1260" viewBox="0 0 900 1260" role="img" aria-label="CampusKit 单选自测卡 CK60" font-family="Microsoft YaHei, PingFang SC, Arial, sans-serif" fill="#151b23">',
     '<rect width="900" height="1260" fill="#fff"/>'];
   for(const [x,y] of anchors)out.push(box(x,y,42),box(x,y,28,28,'white'),box(x,y,14));
   for(const {x,y,dark} of marks)if(dark)out.push(box(x,y,22,12));
   out.push(text(30,95,'单选自测卡',34,720,'start'),text(870,94,'CampusKit   /   CK60',22,650,'end'),
     text(30,140,'用深色笔填满一个圆。按列从上到下作答，不用的题目留空。',18,500,'start'),
     text(790,140,'填涂示例',16,500,'end'),'<circle cx="819" cy="134" r="13" fill="#222"/>');
   for(let row=0;row<20;row++){
     const y=line(row);
     if(row%5===0)out.push(box(450,y-51,840,1.3,'#72808c'));
     for(const x of columns)out.push(box(x,y,13));
     for(let col=0;col<3;col++){
       const i=col*20+row;
       if(row%5===0)out.push(text(columns[col]+31,y-26,'题号',14,650));
       out.push(text(columns[col]+31,y+6,i+1,18,670));
       for(let j=0;j<5;j++){
         const [x]=point(i,j);
         if(row%5===0)out.push(text(x,y-26,options[j],17,650));
         out.push('<circle cx="'+x+'" cy="'+y+'" r="13.5" stroke="#5a6573" stroke-width="1.7" fill="#fff"/>');
         const token=answers[i]||'';
         if(token.toUpperCase().includes(options[j])){
           const color=token.includes(options[j])?'#23262a':'#b4b5b7';
           out.push('<ellipse cx="'+(x+(i%3-1))+'" cy="'+(y+(j%3-1))+'" rx="11.7" ry="10.9" fill="'+color+'"/>');
         }
       }
     }
   }
   out.push(box(450,1156,840,1.3,'#72808c'),
     text(450,1191,'请保持纸面平整，保留四角和全部黑色定位标记。拍照时避开反光和阴影。',17,500),'</svg>');
   return out.join('');
 }
 const key='ACBDDABECADABCEDBDAC';
 const sample=[...key];sample[1]='B';sample[3]='';sample[6]='BC';sample[10]='d';sample[13]='E';
 return {width,height,columns,anchors,centers,options,point,marks,card,key,sample};
})();
if(typeof module!=='undefined')module.exports=BubbleForm;
