'use strict';
const CalibrationChart=((M,T)=>{
 const {tr,fmt,word,label,span,status}=T;
 const {h}=Kit;
 const num=v=>(+v.toFixed(2)).toString();
 const ink='#193f37',muted='#556d67',brand='#0b7764',line='#e0e9e4',accent='#b55517',violet='#7061b5';
 const xml=(name,attrs,body='')=>'<'+name+' '+attrs+'>'+body+'</'+name+'>';
 const stroke=(x,y,u,v,c,w=1,dash='')=>xml('line','x1="'+num(x)+'" y1="'+num(y)+'" x2="'+num(u)+'" y2="'+num(v)+'" stroke="'+c+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':''));
 const path=(points,fill,c='none',w=1,dash='')=>xml('path','d="M'+points.map(p=>p.map(num).join(' ')).join('L')+
   (fill==='none'?'':'Z')+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':''));
 const text=(x,y,s,align='start',color=muted,size=13,weight=400,attrs='')=>xml('text','x="'+num(x)+'" y="'+num(y)+'" text-anchor="'+align+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'" '+attrs,h(s));
 const circle=(x,y,r,c,fill='#fff',w=1.5)=>xml('circle','cx="'+num(x)+'" cy="'+num(y)+'" r="'+r+'" stroke="'+c+'" fill="'+fill+'" stroke-width="'+w+'"');
 const clip=(s,n)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s;
 const interp=(a,b,t)=>a+t*(b-a);
 function ticks(lo,hi,n){
   const raw=(hi-lo)/n,base=10**Math.floor(Math.log10(raw));
   const step=base*([1,2,2.5,5,10].find(x=>x*base>=raw)||10);
   const start=Math.ceil(lo/step-1e-9);
   const out=[];
   for(let i=0;i<=n+2;i++){
     const x=(start+i)*step;
     if(x>hi+step*1e-9)break;
     out.push(x);
   }
   return out;
 }
 function axisLabels(lo,hi,n){
   const units=ticks(lo,hi,n);
   const precision=Math.max(4,Math.min(15,Math.ceil(Math.log10(Math.max(Math.abs(lo),Math.abs(hi))/(hi-lo)))+3));
   return units.map(x=>[x,fmt(x,precision)]);
 }
 function render(view,{small=false,focus=-1,file=false}={}){
   const {data,model:f,other,inv,sample,name}=view;
   const unit=data.labels.yUnit,xname=label(data,'x'),yname=label(data,'y');
   const width=file?840:small?366:742,offset=file?88:0;
   const top=offset+34,base=offset+(small?212:246),middle=base+47,end=middle+(small?113:121),height=end+50+(file?77:0);
   const showBand=!f.reason,m=inv?.m||1,otherPts=other?.model.levels.filter(a=>a.x>=f.x.min&&a.x<=f.x.max)||[];
   const predictions=Array.from({length:101},(_,i)=>{
     const xx=interp(f.x.min,f.x.max,i/100);
     const centre=M.prediction(f,xx,m);
     return {xx,...centre};
   });
   const yValues=[f.y.min,f.y.max,...predictions.flatMap(a=>showBand?[a.upper,a.lower]:[a.centre]),...otherPts.map(a=>a.mean)];
   const high=Math.max(...yValues),low=Math.min(...yValues);
   const margin=high!==low?(high-low)*.064:Math.max(1,Math.abs(high)/10);
   const maxR=f.exact?1:Math.max(...f.rows.map(r=>Math.abs(r.resid)))*1.17;
   const yTicks=axisLabels(low-margin,high+margin,4);
   const rTicks=f.exact?[[0,'0']]:axisLabels(-maxR,maxR,4);
   const xTicks=axisLabels(f.x.min,f.x.max,small?4:7);
   const left=Math.min(small?80:115,Math.max(34,Math.max(...[...yTicks,...rTicks].map(a=>a[1].length))*7.7+15));
   const right=width-Math.max(18,Math.min(65,Math.max(...xTicks.map(a=>a[1].length))*4.2+6));
   const x=v=>left+(v-f.x.min)/f.x.span*(right-left);
   const y=v=>base-(v-(low-margin))/(high-low+2*margin)*(base-top);
   const r=v=>middle+(maxR-v)/(2*maxR)*(end-middle);
   const title=tr('标定曲线与残差','Calibration and residuals')+' · '+(name||word('single'));
   const subtitle=tr('实测值减去拟合值','Observed minus fitted');
   const a=['<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" aria-label="'+h(title)+'" font-family="Segoe UI,Microsoft YaHei,sans-serif"><title>'+h(title)+'</title><rect width="100%" height="100%" fill="#fff"/>'];
   if(file){
     a.push(text(22,31,clip(title,51),'start',ink,20,650),text(width-22,29,'CampusKit','end',brand,15,650),
       text(22,57,'y = '+fmt(f.a)+(f.b<0?' − ':' + ')+fmt(Math.abs(f.b))+' x      R² = '+fmt(f.r2,7)+'      n = '+f.n+'      '+word('diag')+'  p '+(f.test.p==null?'—':fmt(f.test.p,4)),'start',muted,15));
     a.push(text(22,79,(data.syntheticStandards?word('example'):word('custom'))+'  ·  '+word(f.reason||f.test.why),'start',f.reason?accent:brand,13,600));
   }
   const axisText=(xx,yy,s,anchor='end',max=left-11)=>text(xx,yy,s,anchor,muted,small?13.5:13,450,
     s.length*7.3>max?'textLength="'+max+'" lengthAdjust="spacingAndGlyphs"':'');
   a.push(text(left,top-13,clip(yname,small?15:40),'start',ink,small?14:15,650),
     text(right,top-13,'R²  '+fmt(f.r2,6),'end',brand,14.5,650));
   a.push(text(left,middle-14,word('resid')+(unit?' / '+clip(unit,small?8:15):''),'start',ink,14,650),
     text(right,middle-14,small?'y − ŷ':subtitle,'end',muted,13));
   for(const [v,s] of yTicks)a.push(stroke(left,y(v),right,y(v),line),axisText(left-9,y(v)+4,s));
   for(const [v,s] of rTicks)a.push(stroke(left,r(v),right,r(v),v===0?'#748f85':line,v===0?1.3:1,v===0?'4 4':''),axisText(left-9,r(v)+4,s));
   for(const [v,s] of xTicks){
     const xx=x(v);
     a.push(stroke(xx,top,xx,base,line),stroke(xx,middle,xx,end,line),axisText(xx,end+18,s,'middle',Math.min((right-left)/xTicks.length-2,2*(width-right-2))));
   }
   a.push(stroke(left,base,right,base,'#bdccc5'),stroke(left,end,right,end,'#bdccc5'),
     text((left+right)/2,end+42,clip(xname,small?23:48),'middle',ink,14,650));
   if(showBand)a.push(path([...predictions.map(p=>[x(p.xx),y(p.upper)]),...predictions.slice().reverse().map(p=>[x(p.xx),y(p.lower)])],'#c5e9dc'));
   if(otherPts.length)a.push(path(otherPts.map(p=>[x(p.x),y(p.mean)]),'none',violet,1.9,'5 4'));
   for(const p of otherPts)a.push(circle(x(p.x),y(p.mean),3.1,violet,'white'));
   a.push(path(predictions.map(p=>[x(p.xx),y(p.centre)]),'none',brand,2.1));
   const focusX=f.levels[focus]?.x;
   if(focusX!==undefined){
     const xx=x(focusX);
     a.push(stroke(xx,top,xx,base,brand,1.2,'3 4'),stroke(xx,middle,xx,end,brand,1.2,'3 4'));
   }
   const radius=f.n>700?2.2:small?3.1:4.2;
   const dots=[];
   for(const row of f.rows){
     const xx=x(row.x),c=row.x===focusX?'#1c5845':brand;
     dots.push(circle(xx,y(row.y),radius,c,'#fff',1.5),circle(xx,r(row.resid),radius,c,'white',1.35));
   }
   a.push('<g opacity="'+(f.n>700?'.58':'.9')+'">',...dots,'</g>');
   for(const row of f.levels){
     if(row.n<=1)continue;
     const xx=x(row.x),yy=r(row.resid);
     a.push(stroke(xx-6,yy,xx+6,yy,'#fff',5),stroke(xx-6,yy,xx+6,yy,ink,3));
   }
   if(inv?.point!=null&&!inv.far){
     const xx=x(Math.max(f.x.min,Math.min(f.x.max,inv.point))),yy=y(inv.mean);
     a.push(stroke(left,yy,xx,yy,accent,1.8,'6 4'),stroke(xx,yy,xx,base,accent,1.8,'6 4'),
       circle(xx,yy,6.1,'white',accent,2));
     const align=xx>(left+right)/2?'end':'start';
     const annotation=(small?'':'x ≈ ')+fmt(inv.point,5);
     a.push(text(xx+(align==='end'?-10:10),yy<top+25?yy+20:yy-12,annotation,align,accent,15,650,'stroke="#fff" stroke-width="5" paint-order="stroke"'));
   }
   if(file){
     const line1=tr('圆点为各次读数，残差中的短横线为同点均值。','Circles show observations. Bars mark mean residuals.')+
       (showBand?tr(' 阴影为 95% 预测带。',' Shading is the 95% prediction band.')+' m = '+m:'')+
       (otherPts.length?' · '+tr('紫色对照','Purple')+' '+clip(other.name,10):'');
     a.push(text(24,end+68,line1,'start',muted,13));
     if(sample)a.push(text(24,end+90,clip(sample.id,14)+'    x ≈ '+fmt(inv.point)+'    '+word('interval')+'  '+span(inv.interval)+'    '+clip(status(inv),36),'start',accent,14,650));
     a.push(text(24,end+113,tr('按新样本分别反算，仅供课程学习。','Single-use inversion for coursework only.'),'start',muted,12));
   }
   a.push('</svg>');
   return {svg:a.join(''),nearest(frac){
     const a=(frac*width-left)/(right-left);
     let min=Infinity,best=0;
     f.levels.forEach((p,i)=>{
       const d=Math.abs(a-(p.x-f.x.min)/f.x.span);
       if(d<min){min=d;best=i;}
     });
     return best;
   }};
 }
 return {render};
})(Calibration,CalibrationText);
