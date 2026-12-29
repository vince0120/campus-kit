'use strict';
const CurvePlot=(()=>{
 const green='#08765b',orange='#cd6a30',purple='#725caa',ink='#193d38',muted='#60746e';
 const h=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const fix=n=>Math.round(n*10)/10;
 const short=(n,p=5)=>{
   const a=Math.abs(n);
   if(!a)return '0';
   if(a<1e-4||a>=1e6)return n.toExponential(Math.min(4,p-1)).replace('e+','e');
   return String(Number(n.toPrecision(p)));
 };
 const cut=(s,n)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s;
 // In each screen column keep both endpoints and both extrema, then put
 // those observations back in time order. The numerical data is untouched.
 function thin(rows,px){
   const out=[];
   for(let start=0;start<rows.length;){
     let end=start+1,low=start,high=start;
     const x=Math.floor(px(rows[start].t));
     while(end<rows.length&&Math.floor(px(rows[end].t))===x){
       if(rows[end].v<rows[low].v)low=end;
       if(rows[end].v>rows[high].v)high=end;
       end++;
     }
     const indices=[...new Set([start,low,high,end-1])].sort((a,b)=>a-b);
     for(const j of indices)out.push(rows[j]);
     start=end;
   }
   return out;
 }
 function steps(a,b,n){
   if(a===b)return [a];
   const stride=Math.max(1,(b-a)/n),base=10**Math.floor(Math.log10(stride));
   const interval=base*[1,2,2.5,5,10].find(z=>base*z>=stride);
   const out=[];
   for(let i=Math.ceil(a/Math.ceil(interval))*Math.ceil(interval);i<=b;i+=Math.ceil(interval))out.push(i);
   return out;
 }
 function draw(state,settings,series,opts){
   const {en=false,ghost=true,percent=false,start=series.start,end=series.end,exporting=false}=opts;
   const width=Math.max(250,Math.round(opts.width||740)),small=width<510;
   const tr=(a,b)=>en?b:a;
   const visible=r=>r.tag===series.tag&&r.t>=start&&r.t<=end&&r.reason!=='skip'&&(ghost||r.reason==='keep');
   const rows=state.rows.filter(r=>r.tag===series.tag&&r.t>=start&&r.t<=end&&r.reason!=='skip');
   const dots=rows.filter(r=>r.v!==null&&visible(r)).sort((a,b)=>a.t-b.t||a.n-b.n);
   const prefix=exporting?82:0,top=prefix+33,bottom=top+(exporting?375:small?201:235),height=bottom+38;
   const text=(x,y,value,color=muted,anchor='middle',size=12,weight=450)=>
     '<text x="'+fix(x)+'" y="'+fix(y)+'" fill="'+color+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'">'+h(value)+'</text>';
   const line=(x,y,u,v,stroke,attr='')=>'<path d="M'+fix(x)+' '+fix(y)+'L'+fix(u)+' '+fix(v)+'" stroke="'+stroke+'" '+attr+'/>';
   const circle=(x,y,r,fill,stroke='none',sw=1)=>'<circle cx="'+fix(x)+'" cy="'+fix(y)+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
   let min=Infinity,max=-Infinity;
   for(const r of dots){min=Math.min(min,r.v);max=Math.max(max,r.v);}
   if(!dots.length){min=0;max=1;}
   const scale=Math.max(Math.abs(min),Math.abs(max))||1;
   const lo=min/scale,hi=max/scale;
   let span=hi-lo||0.2,margin=span*0.12;
   let a=lo-(lo===hi?0.5*span:margin),b=hi+(lo===hi?0.5*span:margin);
   const factor=percent?100:1;
   let tick=10**Math.floor(Math.log10((b-a)/4));
   tick*=[1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(r=>r*tick>=(b-a)/5)||10;
   // Pick round ticks in the original units for everyday ranges.
   if(scale>1e-180&&scale<1e180&&span>1e-12){
     const step=10**Math.floor(Math.log10((b-a)*scale/4));
     tick=([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(r=>r*step>=(b-a)*scale/5)||10)*step/scale;
   }
   let ticks=[];
   const first=Math.ceil(a/tick-1e-9);
   for(let j=0;j<9;j++){
     const tickVal=(first+j)*tick;
     if(tickVal>b+1e-9*tick)break;
     if(Number.isFinite(tickVal*scale*factor))ticks.push(tickVal);
   }
   const fmt=x=>short(x*scale*factor,6)+(percent?'%':'');
   if(!ticks.length||new Set(ticks.map(fmt)).size!==ticks.length){
     ticks=lo===hi?[lo]:[lo,hi];
   }
   const labels=ticks.map(fmt);
   const precision=new Set(labels).size!==labels.length;
   const left=Math.min(width*0.36,Math.max(38,14+Math.max(...labels.map(s=>s.length))*7.3)),right=width-(small?15:22);
   const px=t=>start===end?(left+right)/2:left+(t-start)/(end-start)*(right-left);
   const py=f=>bottom-(f-a)/(b-a)*(bottom-top);
   const xy=r=>[fix(px(r.t)),fix(py(r.v/scale))];
   const chartTitle=series.tag+' · '+tr('训练步数','Training steps')+' '+start+'–'+end;
   let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" font-family="Segoe UI, Microsoft YaHei, sans-serif" role="img" aria-label="'+h(chartTitle)+'"><title>'+h(chartTitle)+'</title><rect width="100%" height="100%" fill="#fff"/>';
   if(exporting){
     svg+=text(24,32,cut(series.tag,49),ink,'start',21,650)+text(width-24,31,'CampusKit',green,'end',15,650);
     let x=24;
     for(const [c,l,d] of [[green,tr('保留','Kept'),false],[orange,tr('未采用','Excluded'),true]]){
       if(d&&!ghost)continue;
       svg+=line(x,59,x+31,59,c,'stroke-width="3"'+(d?' stroke-dasharray="6 4"':''))+text(x+39,64,l,muted,'start',14);
       x+=125;
     }
     svg+=text(width-24,64,tr('训练步数','Training steps')+'  '+start+' – '+end,muted,'end',14);
   }
   for(const t of ticks){
     svg+=line(left,py(t),right,py(t),'#e6ebe8')+text(left-9,py(t)+4,fmt(t),muted,'end',11.5);
   }
   svg+=line(left,bottom,right,bottom,'#bdccc5');
   const stepCount=Math.max(2,Math.floor((right-left)/(end>=1e6?96:small?52:67)));
   const xTicks=steps(start,end,stepCount);
   let prior=-Infinity,priorSize=0;
   for(const step of xTicks){
     const s=step<1e6?String(step):short(step);
     const half=3.4*s.length,mid=Math.min(width-half-4,Math.max(left,px(step)));
     if(mid-prior<half+priorSize+8)continue;
     svg+=text(mid,bottom+22,s);
     prior=mid;priorSize=half;
   }
   const resets=settings.parts.map((p,i)=>({...p,n:i+1})).filter(p=>
     ['from','after'].includes(p.mode)&&start<=p.t&&p.t<=end).sort((a,b)=>a.t-b.t);
   let last=-Infinity;
   for(const p of resets){
     const x=px(p.t);
     svg+=line(x,top-4,x,bottom,'#92aaa4','stroke-dasharray="3 4"');
     const caption=tr('续跑 ','Resume ')+p.t,len=caption.length*6.3+(en?0:12);
     const mid=Math.max(len/2+2,Math.min(x,width-len/2-4));
     if(last+8>mid-len/2)continue;
     svg+=text(mid,top-13,caption,'#476d64','middle',11.5,600);last=mid+len/2;
   }
   const groups={keep:[],excluded:[],ask:[]};
   const kind=r=>r.reason==='keep'?'keep':r.reason==='ask'||r.reason==='conflict'?'ask':'excluded';
   const byStep=new Map(series.values.map(r=>[r.t,r]));
   let prev=null,group=null;
   for(const row of rows){
     if(row.v===null){prev=null;continue;}
     const k=kind(row);
     if(!prev||prev.n!==row.n||kind(prev)!==k||prev.t>=row.t){
       group=[];
       groups[k].push(group);
       if(prev&&prev.n===row.n&&prev.t<row.t&&(
         k==='excluded'&&prev.reason==='keep'&&row.reason==='tail'||
         k==='keep'&&prev.reason==='prefix'&&byStep.get(prev.t)?.v===prev.v&&prev.t===settings.parts[row.n].t
       ))group.push(prev);
     }
     group.push(row);prev=row;
   }
   let reduced=false;
   for(const [k,color] of [['excluded',orange],['ask',purple],['keep',green]]){
     if(!ghost&&k!=='keep')continue;
     const solid=k==='keep';
     const list=groups[k];
     const pointOnly=list.length>2*width;
     const chunks=pointOnly?[dots.filter(r=>kind(r)===k)]:list;
     reduced=reduced||pointOnly;
     let lines='',markers='';
     for(let run of chunks){
       if(run.length>2*(right-left)){
         const compressed=thin(run,px);
         if(compressed.length<run.length)reduced=true;
         run=compressed;
       }
       if(!pointOnly&&run.length>1){
         lines+='M'+run.map(r=>xy(r).join(' ')).join('L');
       }
       if(pointOnly||run.length===1||dots.length<125){
         for(const r of run){
           const [x,y]=xy(r);
           if(pointOnly||dots.length>=125)markers+='M'+x+' '+y+'h.01';
           else svg+=circle(x,y,solid?3.6:3,'white',color,solid?2.1:1.5);
         }
       }
     }
     if(lines)svg+='<path d="'+lines+'" stroke="'+color+'" stroke-width="'+(solid?2.8:2)+'" stroke-linecap="round" stroke-linejoin="round" fill="none"'+(solid?'':' stroke-dasharray="5 5"')+'/>';
     if(markers)svg+='<path d="'+markers+'" stroke="'+color+'" stroke-linecap="round" stroke-width="3.4" fill="none"/>';
   }
   for(const r of new Set([series.original,series.best])){
     if(!r||!visible(r))continue;
     const [x,y]=xy(r),color=kind(r)==='keep'?green:kind(r)==='ask'?purple:orange;
     svg+=circle(x,y,10,color+'23')+circle(x,y,5.4,color,'white',1.8);
   }
   if(!dots.length)svg+=text((left+right)/2,(top+bottom)/2,tr('区间内没有数值','No values in range'),muted,'middle',13);
   svg+='<g id="cursor"></g></svg>';
   const cursor=t=>{
     if(t===null||t<start||t>end)return '';
     let drawing=line(px(t),top-3,px(t),bottom+2,ink,'opacity="0.52" stroke-dasharray="2 4"');
     for(const r of buckets.get(t)?.slice(0,10)??[])drawing+=circle(...xy(r),7,'none',ink,1.3);
     return drawing;
   };
   const buckets=new Map();
   for(const r of dots){
     if(!buckets.has(r.t))buckets.set(r.t,[]);
     buckets.get(r.t).push(r);
   }
   const positions=[...buckets.keys()];
   function nearest(x){
     if(!positions.length)return null;
     let l=0,r=positions.length-1;
     while(l<r){
       const m=(l+r)>>1;
       if(px(positions[m])<x)l=m+1;else r=m;
     }
     return positions[l>0&&x-px(positions[l-1])<px(positions[l])-x?l-1:l];
   }
   return {svg,cursor,nearest,width,height,positions,buckets,px,reduced,precision};
 }
 return {draw,thin,short,steps};
})();
if(typeof module!=='undefined')module.exports=CurvePlot;
