'use strict';
const MotionChart=(()=>{
 function num(v,n=4){
   if(!Number.isFinite(v))return '—';
   if(Math.abs(v)<1e-12)return '0';
   if(Math.abs(v)<1e-3||Math.abs(v)>=100000)return v.toExponential(2);
   return String(Number(v.toPrecision(n)));
 }
 function axes(values){
   let lo=Math.min(...values),hi=Math.max(...values);
   const delta=hi-lo>1e-10*Math.max(1,Math.abs(hi))?hi-lo:Math.max(1,Math.abs(hi))*.1;
   lo-=.08*delta;hi+=.08*delta;
   const span=hi-lo;
   const power=10**Math.floor(Math.log10(span/4));
   const step=[1,2,2.5,5,10].find(k=>power*k>=span/4)*power;
   const first=Math.ceil(lo/step)*step;
   const ticks=Array.from({length:7},(_,i)=>first+i*step).filter(v=>v<=hi);
   return {lo,hi,ticks};
 }
 function make(info,mode,forFile=false){
   const {rows,chosen,cal,x,y,degree}=info;
   const res=mode==='dy',xy=mode==='xy',key=mode==='x'?'x':'y';
   const u=cal.unit;
   const points=rows.filter(r=>!res||r.dy!=null).map(r=>({a:xy?r.x:r.t,b:res?r.dy:r[key],r}));
   const curve=[];
   if(x&&y)for(let i=0;i<=100;i++){
     const t=x.first+(x.last-x.first)*i/100;
     curve.push({a:xy?x.predict(t):t,b:res?0:key==='x'?x.predict(t):y.predict(t)});
   }
   if(!points.length)return '';
   const all=points.concat(curve),ax=axes(all.map(p=>p.a)),ay=axes(all.map(p=>p.b));
   const left=109,top=51,right=660,bottom=314;
   const px=a=>left+(right-left)*(a-ax.lo)/(ax.hi-ax.lo),py=b=>bottom-(bottom-top)*(b-ay.lo)/(ay.hi-ay.lo);
   const Y=res?'y 残差':key,X=xy?'x / '+u:'t / s';
   const labels=(x,y,text,anchor='start',color='#485e76',size=21)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+color+'" font-size="'+size+'">'+text+'</text>';
   const line=(x1,y1,x2,y2,stroke='#dee8ed')=>'<line x1="'+x1+'" x2="'+x2+'" y1="'+y1+'" y2="'+y2+'" stroke="'+stroke+'" stroke-width="1.2"/>';
   const modeLabel=({x:'水平位置',y:'纵向位置',dy:'纵向残差',xy:'平面轨迹'})[mode];
   const subtitle=(degree===2?'二次':'线性')+(x&&y?'拟合':'模型')+' · '+chosen.length+' / '+rows.length+' 点';
   const height=forFile?520:379;
   let svg='<svg xmlns="http://www.w3.org/2000/svg" width="700" height="'+height+'" viewBox="0 0 700 '+height+'" font-family="Segoe UI, Microsoft YaHei, sans-serif" role="img" aria-label="'+modeLabel+'">'+
     '<rect width="700" height="'+height+'" fill="#fff"/>'+labels(14,28,Y+' / '+u,'start','#173954',22)+labels(659,28,subtitle,'end','#35546c',21);
   for(const v of ax.ticks)svg+=line(px(v),top,px(v),bottom)+labels(px(v),340,num(v),'middle');
   for(const v of ay.ticks)svg+=line(left,py(v),right,py(v))+labels(left-13,py(v)+6,num(v),'end');
   svg+=line(left,top,left,bottom,'#68839b')+line(left,bottom,right,bottom,'#68839b')+labels(right,370,X,'end','#173954',22);
   if(curve.length)svg+='<polyline fill="none" stroke="#196eab" stroke-width="3" stroke-linejoin="round" points="'+curve.map(p=>px(p.a).toFixed(2)+','+py(p.b).toFixed(2)).join(' ')+'"/>';
   for(const {a,b,r} of points){
     const xx=px(a),yy=py(b);
     svg+='<g data-index="'+r.i+'"><title>第 '+(r.i+1)+' 点 · '+num(a,6)+' , '+num(b,6)+'</title>';
     if(res)svg+=line(xx,py(0),xx,yy,r.point.used?'#43a29c':'#adb6c1');
     svg+='<circle cx="'+xx+'" cy="'+yy+'" r="6.1" stroke-width="2.3" stroke="'+(r.point.used?'#154972':'#939dad')+'" fill="'+(r.point.used?'#ffce64':'white')+'"/></g>';
   }
   if(forFile){
     svg+=line(17,389,677,389);
     for(const [i,[axis,f]] of [['x',x],['y',y]].entries()){
       if(f)svg+=labels(17,415+25*i,axis+'(0) = '+num(f.pos,5)+'　v'+axis+'(0) = '+num(f.vel,5)+(degree===2?'　a'+axis+' = '+num(f.acc,5):''),'start','#19394f',17);
     }
     svg+=labels(17,467,'长度 '+u+'，时间 s。空心点未参与拟合。'+(info.estimated?'时间含近似值。':'')+(xy?'两轴比例可不同。':''),'start','#405670',15);
     svg+=labels(17,495,'CampusKit  ·  轨迹尺  /  '+modeLabel+(rows[0]?.point.kind==='demo'?'  ·  模拟数据':''),'start','#566a80',15);
   }
   return svg+'</svg>';
 }
 return {make,num};
})();
if(typeof module!=='undefined')module.exports=MotionChart;
