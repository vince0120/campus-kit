'use strict';
const DormArt=(()=>{
 const ink='#27453e',green='#136b56',rust='#a95026',ivory='#fffefa';
 const esc=s=>String(s).replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const nf=x=>Math.round(x*100)/100;
 const point=p=>nf(p.x)+' '+nf(p.y);
 const group=(body,transform='',attrs='')=>'<g '+(transform?'transform="'+transform+'" ':'')+attrs+'>'+body+'</g>';
 const circle=(x,y,r,fill,stroke='none',width=1)=>'<circle cx="'+nf(x)+'" cy="'+nf(y)+'" r="'+nf(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+nf(width)+'"/>';
 const line=(a,b,col,width=1,etc='')=>path('M'+point(a)+'L'+point(b),col,width,etc);
 const path=(d,col,w=1,extra='',fill='none')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+col+'" stroke-width="'+nf(w)+'" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>';
 const rect=(x,y,w,d,fill,rx=0,border='none',sw=0,extra='')=>'<rect x="'+nf(x)+'" y="'+nf(y)+'" width="'+nf(Math.max(0,w))+'" height="'+nf(Math.max(0,d))+'" rx="'+nf(rx)+'" fill="'+fill+'" stroke="'+border+'" stroke-width="'+nf(sw)+'" '+extra+'/>';
 const text=(x,y,s,sz=12,col=ink,fill='',anchor='middle')=>'<text x="'+nf(x)+'" y="'+nf(y)+'" fill="'+col+'" font-size="'+nf(sz)+'" text-anchor="'+anchor+'" font-weight="650" '+fill+'>'+esc(s)+'</text>';
 const translate=(x,y)=>'translate('+nf(x)+' '+nf(y)+')';
 const cut=(s,n)=>Array.from(s).length<=n?s:Array.from(s).slice(0,Math.max(0,n-1)).join('')+'…';
 function furnish(a,i,opts){
   const {unit:u,label,fault,active,ghost=false}=opts;
   const {w,d}=a;
   const k=Math.min(w,d)/10;
   const edge=Math.min(1.4*u,Math.max(0.4,k/3));
   const chair=a.kind==='chair',bed=a.kind==='bed',desk=a.kind==='desk',trunk=a.kind==='trunk';
   const color=bed?'#c6e0d5':chair?'#e3c8a7':desk?'#f3d8ad':trunk?'#ffbb6f':a.kind==='pillar'?'#bdc5c3':'#dbc7aa';
   const border=bed?'#628d82':trunk?'#ac5523':chair?'#996f47':a.kind==='pillar'?'#626f6a':'#9f8157';
   const rad=chair?2.6*k:bed?1.12*k:0.68*k;
   let art=rect(0,1.8*u,w,d,'#18392d22',rad)+rect(0,0,w,d,color,rad,border,edge);
   const horizontal=bed||trunk?w>d:a.facing==='W'||a.facing==='E';
   const W=horizontal?d:w,H=horizontal?w:d;
   const width=W;
   const sub=(svg,angle)=>group(svg,translate(w/2,d/2)+' rotate('+angle+') '+translate(-W/2,-H/2));
   const angle=a.facing==='W'?90:a.facing==='E'?-90:a.facing==='N'?180:0;
   if(bed){
     let part=rect(k*.42,k*.42,W-k*.84,H-k*.84,'#f5faf7',0.82*k,'#acc8bd',edge*.7);
     part+=rect(W*.16,k*1.16,W*.68,k*2.88,ivory,1.05*k,'#c4d8cd',edge*.68);
     part+=rect(k*.44,k*5,W-k*.88,H-5.44*k,'url(#linen)',0.65*k);
     part+=rect(k*.44,k*4.65,W-k*.88,2.05*k,'#98c9b7',0.48*k,'#85bba5',edge*.65);
     part+=rect(k*.74,H-3*k,W-1.48*k,k*.11,'#98c7b4',k*.055);
     art+=sub(part,horizontal?-90:0);
   }else if(desk){
     let part=rect(k*.6,k*.6,W-k*1.2,H-k*1.2,'#f7e3bf',k*.45);
     part+=rect(W*.28,k*1.12,W*.44,H*.34,'#4b6462',k*.55)+rect(W*.32,k*1.45,W*.36,H*.2,'#b3dfcf',k*.25);
     part+=rect(W*.25,k*1.1+H*.35,W*.5,k*.56,'#8daaa4',k*.2);
     part+=group(rect(0,0,width*.16,k*3.7,'#fffefa',k*.15,'#ccbca3',edge*.5)+rect(0,0,width*.16,k*.65,'#d28d4f',k*.12),
       translate(W*.09,H*.21)+' rotate(-10)');
     part+=circle(W*.84,H*.29,.88*k,'#8dbd89','#61936c',edge*.65)+circle(W*.81,H*.25,k*.4,'#c9e6ad');
     art+=sub(part,angle);
   }else if(chair){
     art+=sub(rect(.9*k,.95*k,W-1.8*k,H-1.7*k,'#f2dfc9',2*k,'#c69b70',edge*.65)+rect(.35*k,H-2.1*k,W-.7*k,1.85*k,'#b98b61',k),angle);
   }else if(trunk){
     let part=rect(.6*k,.65*k,W-1.2*k,H-1.3*k,'#ffd298',k*.5,'#e49652',edge*.78);
     for(const y of [.21*H,.79*H])part+=rect(.18*k,y-.48*k,W-.36*k,.96*k,'#e08c44',k*.24);
     part+=rect(W*.31,H*.42,W*.38,H*.16,'#fff1d7',.44*k,'#df9956',edge*.6);
     art+=sub(part,horizontal?90:0);
   }else if(a.kind==='wardrobe'||a.kind==='shelf'){
     let part=rect(k*.55,.55*k,W-k*1.1,H-k*1.1,'#eedbbf',k*.4);
     const count=a.kind==='shelf'?4:2;
     for(let j=1;j<count;j++)part+=line({x:W*j/count,y:.3*k},{x:W*j/count,y:H-.3*k},'#be9c71',edge*.85);
     for(const x of [W*.42,W*.58])part+=circle(x,H-.94*k,k*.27,'#846037');
     art+=sub(part,angle);
   }
   if(a.reserve>0){
     const y=a.facing==='N'?0:a.facing==='S'?d:d/2,x=a.facing==='W'?0:a.facing==='E'?w:w/2;
     art+=circle(x,y,Math.min(2.6*u,k*.68),'#477dab','#fff',u*.8);
   }
   if(opts.names&&Math.max(w,d)>36*u&&Math.min(w,d)>16*u){
     const rotate=d>w*1.44;
     const l=rotate?d:w,fs=Math.min(u*11.8,Math.min(w,d)*.24);
     const size=s=>Array.from(s).reduce((x,c)=>x+(/[\x00-\x7f]/.test(c)?0.65:1),0);
     const shown=chair&&!a.name&&/ [A-Z]$/.test(label)?label.slice(-1):label;
     const caption=cut(shown,Math.max(2,Math.floor((l/fs-1.3)/(size(shown)/Math.max(Array.from(shown).length,1)))));
     const len=Math.min(l-3*u,(size(caption)+1.28)*fs);
     const name=rect(-len/2,-fs*.81,len,1.62*fs,active?'#173f36':'#fffefaed',fs*.5)+
       text(0,fs*.32,caption,fs,active?'#fff':ink);
     art+=group(name,translate(w/2,d/2)+' rotate('+(rotate?-90:0)+')');
   }
   if(a.lock&&w>27*u&&d>28*u&&opts.names){
     art+=group(circle(0,0,7.2,'#fffdf3dc')+rect(-3.4,-.6,6.8,5.3,ink,1.1)+path('M-2.25-.6v-1.7a2.25 2.25 0 0 1 4.5 0v1.7',ink,1.3),translate(w-10*u,10*u)+' scale('+u+')');
   }
   if(active||fault)art+=rect(0,0,w,d,fault?'#d545261c':'none',rad,fault?'#b23a26':'#12614e',2.6*u);
   return group('<title>'+esc(label+' · '+w+' × '+d+' cm')+'</title>'+art,translate(a.x,a.y),ghost?'opacity=".4"':
     'data-item="'+i+'" '+(a.lock?'':'class="movable"'));
 }
 function draw(r,s,o={}){
   const {w,d,bag:b}=r,{entry:e}=s;
   const {active=-1,names=true,zones=true,route=true,at=0,selected=true,display=false,en=false}=o;
   const u=Math.max(w,d)/420;
   const marginX=42*u,marginY=48*u,boxW=w+marginX*2,boxD=d+marginY*2;
   const tr=(a,b)=>en?b:a;
   const title=tr('宿舍试摆','Dorm Layout')+' · '+w+' × '+d+' cm';
   const pngTop=display?68*u:0,pngBottom=display?58*u:0;
   const attrs='font-family="Segoe UI, Microsoft YaHei, sans-serif"';
   const dash=(a,b)=>'stroke-dasharray="'+nf(a*u)+' '+nf(b*u)+'"';
   const outWidth=display?Math.max(450*u,boxW):boxW;
   const left=(w-outWidth)/2;
   let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[left,-marginY-pngTop,outWidth,boxD+pngTop+pngBottom].join(' ')+'" '+attrs+' role="img" aria-label="'+esc(title)+'"><title>'+esc(title)+'</title>';
   svg+='<defs><pattern id="linen" patternUnits="userSpaceOnUse" width="'+nf(12*u)+'" height="'+nf(12*u)+'">'+rect(0,0,12*u,12*u,'#c5e4d6')+
     line({x:0,y:6*u},{x:12*u,y:6*u},'#d8eee6',1.4*u)+line({x:6*u,y:0},{x:6*u,y:12*u},'#daeee3',1.4*u)+'</pattern>'+
     '<pattern id="grain" patternUnits="userSpaceOnUse" width="'+nf(100*u)+'" height="'+nf(44*u)+'">'+rect(0,0,100*u,44*u,'#fdf7e8')+
     group(path('M0 0h100M0 22h100M31 0v22M78 22v22','#eee7d7',.8),'scale('+u+')')+'</pattern>'+
     '<pattern id="zoneHatch" patternUnits="userSpaceOnUse" width="'+nf(10*u)+'" height="'+nf(10*u)+'">'+
     path('M0 '+nf(10*u)+'L'+nf(10*u)+' 0','#7f99ae55',1.45*u)+'</pattern></defs>';
   if(display){
     svg+=rect(left,-marginY-pngTop,outWidth,boxD+pngTop+pngBottom,'#f6f8f5');
     svg+=text(left+18*u,-marginY-35*u,title,15.5*u,ink,'','start');
     svg+=text(left+outWidth-18*u,-marginY-35*u,'CampusKit',13*u,green,'','end');
     svg+=text(left+18*u,-marginY-14*u,tr('箱子 ','Bag ')+b.w+' × '+b.d+' cm   ·   '+tr('每侧留 ','Margin per side ')+b.pad+' cm',11*u,ink,'','start');
     svg+=text(left+18*u,d+marginY+14*u,o.verdict,12.5*u,ink,'','start');
     svg+=text(left+18*u,d+marginY+36*u,tr('仅检查平面尺寸，现场请复量。','Plan view only. Verify measurements on site.'),10.5*u,'#5a7065','','start');
   }
   svg+=rect(-2*u,3*u,w+4*u,d+5*u,'#294a3720',5*u);
   svg+=rect(0,0,w,d,'url(#grain)',0,'#465b55',6*u);
   // Measurement rulers are outside the walls.
   const dim='#768b85';
   const marker=(x,y,txt,rotate=false,sz=11.5)=>{
     const ww=Math.max(30,txt.length*6.7+9);
     return group(rect(-ww/2,-10,ww,20,'#f6f8f5',5)+text(0,4.1,txt,sz,'#455f56'),translate(x,y)+' scale('+u+')'+(rotate?' rotate(-90)':''));
   };
   const ruler=(len,txt,turn=false)=>{
     const far=turn?r.door.side==='W':r.door.side==='N';
     const side=turn?1:-1,y=far?-side*((turn?w:d)+23*u):side*23*u;
     return group(line({x:0,y},{x:len,y},dim,.9*u)+[0,len].map(x=>line({x,y:y-4*u},{x,y:y+4*u},dim,1.25*u)).join('')+
       marker(len/2,y,txt,false,11.5),turn?'rotate(90)':'');
   };
   svg+=ruler(w,w+' cm')+ruler(d,d+' cm',true);
   const doorPath='M'+point(e.h)+'L'+point(e.shut)+' A'+e.size+' '+e.size+' 0 0 '+(e.clockwise?1:0)+' '+point(e.open)+'Z';
   if(e.inward&&zones)svg+=path(doorPath,'#9c9e89',1.1*u,dash(4,4),'#dedfc858');
   svg+=line(e.h,e.shut,'#f5f8f4',7*u);
   svg+=line(e.h,e.shut,'#abbcb5',1.05*u,dash(3,4));
   if(e.panel)svg+=rect(e.panel.x,e.panel.y,e.panel.w,e.panel.d,'#4c665d',0,'#4c665d',u*.35);
   else if(e.inward)svg+=line(e.h,e.open,'#4c665d',u);
   svg+=circle(e.h.x,e.h.y,3*u,green);
   const labelSide=e.fixed?1:-1;
   const pos=e.offset+e.size/2;
   const label=tr('门 ','Door ')+e.size;
   const labelOffset=26*u;
   const labelX=e.alongY?e.fixed+labelSide*labelOffset:pos;
   const labelY=e.alongY?pos:e.fixed+labelSide*labelOffset;
   svg+=marker(labelX,labelY,label,e.alongY);
   if(zones)for(const a of s.zones)if(a)svg+=rect(a.x,a.y,a.w,a.d,'url(#zoneHatch)',u,'#6f92aa',u,dash(4,3));
   const faults=new Set(s.issues.flatMap(a=>[a.i,a.j]));
   if(o.before){
     const old=o.before;
     svg+=rect(old.x,old.y,old.w,old.d,'#c24b2e19',2*u,'#ba542c',u*2,dash(5,4));
   }
   for(const [i,a] of r.items.entries())svg+=furnish(a,i,{unit:u,label:o.labels[i],names,fault:faults.has(i),active:selected&&active===i});
   const linePath=s.current.path;
   const present=linePath&&route;
   let centre=null;
   if(present){
     const series='M'+linePath.map(point).join('L');
     svg+=path(series,'#ffffffed',6*u)+path(series,'#117d66',2.7*u,dash(5,4));
     for(const [i,p] of linePath.entries()){
       if(i===linePath.length-1)continue;
       svg+=circle(p.x,p.y,3.5*u,'#117d66','#fff',1.3*u);
     }
     centre=DormPlan.locate(linePath,at);
   }
   const goal=translate(b.x,b.y)+' scale('+u+')';
   if(!present||!centre)centre=b;
   const bag=(p,blocked)=>{
     const col=blocked?'#a74b31':'#22655e';
     const {w,d,pad}=b,rx=Math.min(w,d)*.17;
     const shape=rect(-w/2-pad,-d/2-pad,w+2*pad,d+2*pad,'#fff9',rx,col,u,dash(2.3,2))+
       rect(-w/2,-d/2,w,d,blocked?'#ffdccc':'#b9e5cf',rx,col,1.5*u)+
       rect(-w*.14,-d*.39,w*.28,d*.1,'none',rx*.25,col,u)+
       rect(-w*.31,-d*.41,w*.09,d*.82,col+'83',rx*.3)+rect(w*.22,-d*.41,w*.09,d*.82,col+'83',rx*.3);
     const mark=blocked?'M-3.2-3.2l6.4 6.4m0-6.4-6.4 6.4':'M-4 .1l2.6 3 6-6.8';
     const scale=Math.min(Math.min(w,d)/19,u);
     return group(shape+group(circle(0,0,7.6,col)+path(mark,'white',1.9),'scale('+scale+')'),translate(p.x,p.y),'data-item="-1" class="movable"');
   };
   const failed=!!s.current.error;
   if(present&&Math.abs(centre.x-b.x)+Math.abs(centre.y-b.y)>1){
     svg+=group(circle(0,0,11,'#fff',green,1.6)+circle(0,0,6,green,'white',2),goal,'data-item="-1" class="movable"');
   }
   svg+=bag(centre,failed);
   if(selected&&active===-1)svg+=circle(b.x,b.y,Math.hypot(b.w,b.d)*.5+3*u,'none',green,u);
   const gap=o.gap;
   if(!present&&gap&&gap.span>24*u){
     const {a,b,span}=gap,c=failed?rust:green;
     const tick=()=>path(e.alongY?'M-4 0H4':'M0 -4V4',c,1.6);
     const length=String(span).length*7+8;
     svg+=line(a,b,c,1.5*u);
     for(const p of [a,b])svg+=group(tick(),translate(p.x,p.y)+' scale('+u+')');
     const tag=rect(-length/2,-9,length,18,c,5)+text(0,4,String(span),11,'#fff');
     svg+=group(tag,translate((a.x+b.x)/2,(a.y+b.y)/2)+' scale('+u+')'+(e.alongY?' rotate(-90)':''));
   }
   return svg+'</svg>';
 }
 return {draw};
})();
if(typeof module!=='undefined')module.exports=DormArt;
