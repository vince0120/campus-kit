'use strict';
const Motion=(()=>{
 const need=(ok,msg)=>{if(!ok)throw Error(msg);};
 const number=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
 const integer=(x,lo,hi)=>Number.isInteger(x)&&number(x,lo,hi);
 const sum=list=>list.reduce((a,b)=>a+b,0);
 const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 const mean=list=>sum(list)/list.length;
 const us=1000000;
 const timeOf=(index,fps)=>Math.round(index*us/fps);
 function source(raw){
   const {type,width,height,count,fps,duration,size}=raw||{};
   need(['demo','video','series'].includes(type),'素材类型不支持');
   need(integer(width,2,10000)&&integer(height,2,10000)&&width*height<=32000000,'单帧请使用 3200 万像素以内的画面');
   need(integer(size,0,600*1024*1024),'素材大小超出 600 MB');
   if(type==='video'){
     need(integer(duration,1000,3600*us),'视频时长应在一小时以内');
     return {type,width,height,duration,size};
   }
   need(integer(count,2,600),'请输入 2 至 600 张连续图片');
   need(number(fps,0.1,5000),'请填写 0.1 至 5000 帧每秒的采集帧率');
   if(type==='demo')need(width===960&&height===560&&fps===10&&count===9&&size===0,'示例设置有误');
   return {type,width,height,count,fps,duration:timeOf(count-1,fps),size};
 }
 function coords(raw,src){
   need(raw&&number(raw.x,0,src.width)&&number(raw.y,0,src.height),'坐标超出画面范围');
   return {x:raw.x,y:raw.y};
 }
 function setup(raw,src){
   need(typeof raw?.along==='boolean'&&number(raw.cm,0.0001,1000000),'标尺长度应为 0.0001 至 1000000 厘米');
   const {a,b,origin,cm,along}=raw;
   const out={a:a===null?null:coords(a,src),b:b===null?null:coords(b,src),origin:origin===null?null:coords(origin,src),cm,along};
   need(!!a===!!b,'请点选标尺两端');
   if(a)need(Math.hypot(b.x-a.x,b.y-a.y)>=2,'标尺两点太近，请拉开至少 2 个像素');
   return out;
 }
 function measure(cfg,src){
   const {a,b,origin,cm,along}=setup(cfg,src);
   const pixels=a?Math.hypot(b.x-a.x,b.y-a.y):0;
   const ux=a&&along?(b.x-a.x)/pixels:1,uy=a&&along?(b.y-a.y)/pixels:0;
   const originPt=origin||{x:0,y:src.height},scale=pixels?cm*.01/pixels:1;
   const world=point=>{
     const x=point.x-originPt.x,y=point.y-originPt.y;
     return {x:(x*ux+y*uy)*scale,y:(x*uy-y*ux)*scale};
   };
   const pixel=point=>({x:originPt.x+(point.x*ux+point.y*uy)/scale,y:originPt.y+(point.x*uy-point.y*ux)/scale});
   return {pixels,scale,unit:a?'m':'px',ux,uy,originPt,world,pixel};
 }
 function mark(raw,src){
   const {at,request,kind,used}=raw||{};
   need(typeof used==='boolean','测量点状态异常');
   need(integer(at,0,src.duration)&&integer(request,0,src.duration),'时间超出素材范围');
   if(src.type==='video')need((kind==='pts'&&Math.abs(at-request)<=500000)||(kind==='seek'&&at===request),'视频时间来源有误');
   else need(kind===src.type&&at===request&&at===timeOf(Math.round(at*src.fps/us),src.fps),'图片编号与时间不符');
   return {...coords(raw,src),at,request,kind,used};
 }
 function insert(points,raw,src){
   const point=mark(raw,src);
   const index=points.findIndex(x=>x.at>=point.at);
   const next=points.slice();
   if(index<0)next.push(point);
   else if(points[index].at===point.at)next[index]=point;
   else next.splice(index,0,point);
   need(next.length<=2000,'最多记录 2000 个时间点');
   return next;
 }
 function project(src,cfg,points,degree){
   src=source(src);
   need(degree===1||degree===2,'拟合阶次无效');
   need(Array.isArray(points)&&points.length<=2000,'取点记录有误');
   const values=points.map(x=>mark(x,src));
   need(values.every((x,i)=>!i||values[i-1].at<x.at),'时间应递增，不能有重复帧');
   return {format:'CampusKit/motion/1',src,cfg:setup(cfg,src),points:values,degree};
 }
 function restore(data,original){
   need(data?.format==='CampusKit/motion/1','请选择轨迹尺生成的 JSON 记录');
   const d=project(data.src,data.cfg,data.points,data.degree);
   if(original){
     const expected=source(original);
     need(Object.keys(expected).every(k=>expected[k]===d.src[k]),'当前素材类型、尺寸、大小、帧率或时长与保存记录不一致。请重新打开原素材。');
   }
   return d;
 }
 // Orthogonalize [1,t,t²] after centering and scaling time. Avoid solving
 // the normal equations and evaluate in the centered basis for stability.
 function fit(rows,key,degree){
   const n=rows.length;if(n<=degree)return null;
   const t=rows.map(x=>x.t),y=rows.map(x=>x[key]);
   const mid=mean(t),r=Math.max(mid-t[0],t.at(-1)-mid);
   if(!r)return null;
   const z=t.map(v=>(v-mid)/r),zz=z.map(v=>v*v),v2=sum(zz),ave=v2/n;
   const w=dot(z,zz)/v2,q=zz.map((s,i)=>s-ave-w*z[i]),qq=dot(q,q);
   if(degree===2&&qq<1e-16*n)return null;
   const ym=y.every(v=>v===y[0])?y[0]:mean(y),dy=y.map(v=>v-ym),a=degree===2?dot(q,dy)/qq:0;
   const b=dot(z,dy)/v2-a*w,c=ym-a*ave;
   const predict=x=>{const u=(x-mid)/r;return c+u*(b+u*a);};
   const speed=x=>(b+2*a*(x-mid)/r)/r;
   const errors=t.map((x,i)=>y[i]-predict(x)),sse=dot(errors,errors),sst=dot(dy,dy);
   const dof=n-degree-1;
   return {predict,speed,pos:predict(0),vel:speed(0),acc:degree===2?2*a/(r*r):null,
     rms:Math.sqrt(sse/n),r2:sst>0?1-sse/sst:null,n,dof,first:t[0],last:t.at(-1),
     seAcc:degree===2&&dof>0?2*Math.sqrt(sse/dof/qq)/(r*r):null};
 }
 function analyze(input){
   const {src,cfg,points,degree}=restore(input),cal=measure(cfg,src);
   const t0=points[0]?.at||0;
   const rows=points.map((point,i)=>({point,i,t:(point.at-t0)/us,...cal.world(point)}));
   const chosen=rows.filter(x=>x.point.used);
   const x=fit(chosen,'x',degree),y=fit(chosen,'y',degree);
   for(const row of rows){
     if(!x||!y)continue;
     row.vx=x.speed(row.t);row.vy=y.speed(row.t);
     row.dx=row.x-x.predict(row.t);row.dy=row.y-y.predict(row.t);
     row.dist=Math.hypot(row.dx,row.dy);
   }
   return {cal,rows,chosen,x,y,t0,degree,estimated:chosen.some(x=>x.point.kind==='seek')};
 }
 function csv(input){
   const {cal,rows,x,y}=analyze(input),u=cal.unit;
   const header=['t_s','time_source','media_time_s','requested_s','use','px_right','px_down','x_'+u,'y_'+u,'fit_vx_'+u+'_per_s','fit_vy_'+u+'_per_s','residual_x_'+u,'residual_y_'+u,'fit_ax_'+u+'_per_s2','fit_ay_'+u+'_per_s2'];
   const data=rows.map(r=>[r.t,r.point.kind,r.point.at/us,r.point.request/us,+r.point.used,r.point.x,r.point.y,r.x,r.y,r.vx,r.vy,r.dx,r.dy,x?.acc,y?.acc]
     .map(x=>typeof x==='number'?Number(x.toPrecision(13)):x??'').join(','));
   return '\uFEFF'+[header.join(','),...data,''].join('\r\n');
 }
 return {us,source,setup,measure,mark,insert,project,restore,fit,analyze,timeOf,csv};
})();
if(typeof module!=='undefined')module.exports=Motion;
