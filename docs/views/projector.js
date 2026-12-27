'use strict';
// Orthographic projection of axis-aligned stacks. Coordinates use a bottom front left origin.
const Projector=(()=>{
 function scene(n,h,yaw=34,tilt=29,selected=-1,marked=[],english=false){
   const a=yaw*Math.PI/180,b=tilt*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a);
   const basic=(x,y,z)=>[x*Math.cos(a)+y*Math.sin(a),(x*dx+y*dy)*Math.sin(b)-z*Math.cos(b)];
   const ground=[],faces=[];
   const heights=(x,y)=>x<0||y<0||x>=n||y>=n?0:h[y*n+x];
   const zMax=Math.max(1,...h);
   const corners=[0,n].flatMap(x=>[0,n].flatMap(y=>[0,zMax].map(z=>basic(x,y,z))));
   const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
   const scale=Math.min(462/(Math.max(...xs)-Math.min(...xs)),311/(Math.max(...ys)-Math.min(...ys)),112);
   const ox=280-scale*(Math.max(...xs)+Math.min(...xs))/2;
   const oy=182-scale*(Math.max(...ys)+Math.min(...ys))/2;
   const point=(x,y,z=0)=>{
     const p=basic(x,y,z);
     return [+(ox+p[0]*scale).toFixed(2),+(oy+p[1]*scale).toFixed(2)];
   };
   const poly=(ps,fill,stroke='#235783',width=1.4)=>'<polygon points="'+ps.map(p=>point(...p).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
   const plane=(x,y,z)=>[[x,y,z],[x+1,y,z],[x+1,y+1,z],[x,y+1,z]];
   for(let i=0;i<n*n;i++){
     const x=i%n,y=Math.floor(i/n),z=h[i],active=selected===i,highlight=marked.includes(i);
     const group='<g data-cell="'+i+'">';
     ground.push(group+poly(plane(x,y,0),active?'#ffedbe':highlight?'#ffe0e0':(x+y)%2?'#eff5f9':'#f8fbff','#b6cbd9',1.15)+'</g>');
     if(!z)continue;
     const stroke=active?'#9b551d':highlight?'#943e50':'#205585';
     const colors=active?['#ffe5a0','#ffc25f','#e79443']:highlight?['#ffccdb','#f49baf','#da6e88']:['#cef1ff','#7ebdf1','#5599df'];
     const signX=dx>=0?1:-1,signY=dy>=0?1:-1;
     const nearX=x+(signX===1?1:0),nearY=y+(signY===1?1:0);
     let block=group;
     for(let k=0;k<z;k++){
       if(Math.abs(dx)>1e-6&&heights(x+signX,y)<=k)block+=poly([[nearX,y,k],[nearX,y+1,k],[nearX,y+1,k+1],[nearX,y,k+1]],colors[2],stroke);
       if(Math.abs(dy)>1e-6&&heights(x,y+signY)<=k)block+=poly([[x,nearY,k],[x+1,nearY,k],[x+1,nearY,k+1],[x,nearY,k+1]],colors[1],stroke);
     }
     block+=poly(plane(x,y,z),colors[0],stroke,active?2.6:1.5);
     if(active){
       const [cx,cy]=point(x+.5,y+.5,z);
       block+='<circle cx="'+cx+'" cy="'+cy+'" r="5" fill="#96501c"/>';
     }
     faces.push({order:x*dx+y*dy,body:block+'</g>'});
   }
   function side(x,y,title){
     const [cx,cy]=point(x,y);
     return '<text x="'+cx+'" y="'+(cy+6)+'" fill="#365e79" font-size="17" font-weight="600" text-anchor="middle" stroke="#f6fbff" stroke-width="5" paint-order="stroke" pointer-events="none">'+title+'</text>';
   }
   const gap=27/scale;
   const text=(dy<-.1?side(n/2,-gap,english?'Front':'前'):dy>.1?side(n/2,n+gap,english?'Back':'后'):'')+
    (dx>.1?side(n+gap,n/2,english?'Right':'右'):dx<-.1?side(-gap,n/2,english?'Left':'左'):'');
   return '<g>'+ground.join('')+faces.sort((x,y)=>x.order-y.order).map(f=>f.body).join('')+'</g>'+text;
 }
 return {scene};
})();
if(typeof module!=='undefined')module.exports=Projector;
