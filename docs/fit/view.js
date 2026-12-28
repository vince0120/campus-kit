'use strict';
// Small orthographic z-buffer. A separate ID buffer lets a tap select an
// actual visible triangle even when the mesh folds back on itself.
const PrintView=(()=>{
 const rad=Math.PI/180;
 const canvas=()=>document.createElement('canvas');

 function create(el){
   const ctx=el.getContext('2d',{alpha:false});
   const plane=canvas(),gfx=plane.getContext('2d');
   let ids,depth,frame=null;
   function project(p,vertices,camera,coarse){
     const width=Math.max(el.clientWidth,150),height=Math.max(el.clientHeight,140);
     const ratio=coarse ? .82 : Math.min(2,1550/width,1150/height);
     const W=Math.floor(width*ratio),H=Math.floor(height*ratio);
     const a=camera.az*rad,b=camera.alt*rad,c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
     const {w,d}=p.bed;
     const raw=(x,y,z)=>[c*x+s*y,s*v*x-c*v*y-u*z,s*u*x-c*u*y+v*z];
     let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
     const include=(x,y)=>{
       left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
     };
     for(const x of [-w/2,w/2])for(const y of [-d/2,d/2])include(...raw(x,y,0));
     const points=new Float64Array(vertices.length);
     for(let i=0;i<vertices.length;i+=3){
       const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
       points[i]=c*x+s*y;points[i+1]=s*v*x-c*v*y-u*z;points[i+2]=s*u*x-c*u*y+v*z;
       include(points[i],points[i+1]);
     }
     const scale=Math.min((W-42*ratio)/(right-left),(H-52*ratio)/(bottom-top))*camera.zoom;
     const ox=(W-(left+right)*scale)/2,oy=(H-(top+bottom)*scale)/2;
     for(let i=0;i<points.length;i+=3){
       points[i]=ox+points[i]*scale;points[i+1]=oy+points[i+1]*scale;
     }
     const map=(x,y,z=0)=>{
       const p=raw(x,y,z);return [p[0]*scale+ox,p[1]*scale+oy,p[2]];
     };
     return {points,map,scale,c,s,u,v,ox,oy,W,H,ratio};
   }
   function paintBase(F,p){
     const {W,H,map,ratio,scale}=F;
     const {w,d,g}=p.bed;
     const gradient=ctx.createRadialGradient(.52*W,.47*H,0,W/2,H/2,Math.max(W,H)*.68);
     gradient.addColorStop(0,'#285055');gradient.addColorStop(1,'#102e36');
     ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
     function bed(inset){
       const x=w/2-inset,y=d/2-inset;
       ctx.beginPath();
       for(const [i,q] of [[-x,-y],[x,-y],[x,y],[-x,y]].entries()){
         const [a,b]=map(q[0],q[1]);if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);
       }
       ctx.closePath();
     }
     ctx.save();ctx.translate(0,5*ratio);bed(0);
     ctx.fillStyle='#0c2229';ctx.fill();ctx.restore();
     bed(0);ctx.fillStyle='#2e5a5f';ctx.fill();
     ctx.lineWidth=1.5*ratio;ctx.strokeStyle='#8ebaba';ctx.stroke();
     const grid=Math.max(1,10**Math.ceil(Math.log10(8*ratio/scale)));
     for(let j=0;j<2;j++){
       const k=(j?w:d)/2;
       if(k/grid>1000)continue;
       for(let i=-Math.floor(k/grid);i<=Math.floor(k/grid);i++){
         const start=j?map(i*grid,-d/2):map(-w/2,i*grid),end=j?map(i*grid,d/2):map(w/2,i*grid);
         ctx.beginPath();ctx.moveTo(start[0],start[1]);ctx.lineTo(end[0],end[1]);
         ctx.lineWidth=(i%5 ? .58 : .9)*ratio;ctx.strokeStyle=i%5?'#9fcac933':'#b1d5d466';ctx.stroke();
       }
     }
     if(g){
       bed(g);ctx.setLineDash([4*ratio,4*ratio]);ctx.strokeStyle='#daefb5';ctx.lineWidth=ratio;ctx.stroke();ctx.setLineDash([]);
     }
   }
   function paintMesh(F,p,coarse){
     const {points,W,H,scale,c,s,u,v,ox,oy,ratio}=F;
     const {w,d,g,h}=p.bed,wx=w/2-g,wy=d/2-g;
     const indices=p.projection.mesh.ids;
     const size=W*H;
     if(!ids||ids.length!==size){ids=new Int32Array(size);depth=new Float32Array(size);}
     ids.fill(-1);depth.fill(-Infinity);
     const image=gfx.createImageData(W,H),rgba=image.data;
     const zspan=Math.max(...p.span);
     // A tiny STL can repeat thousands of full-screen triangles. Limit the
     // actual pixel loops per frame. Measurements still use every vertex.
     const budget=coarse?5000000:32000000;
     let work=0;
     for(let i=0;i<indices.length;i+=3){
       const a=indices[i]*3,b=indices[i+1]*3,k=indices[i+2]*3;
       const dx=Math.min(W,Math.max(points[a],points[b],points[k]))-Math.max(0,Math.min(points[a],points[b],points[k]));
       const dy=Math.min(H,Math.max(points[a+1],points[b+1],points[k+1]))-Math.max(0,Math.min(points[a+1],points[b+1],points[k+1]));
       if(dx>0&&dy>0)work+=(dx+1)*(dy+1);
     }
     const step=Math.max(1,Math.ceil(work/budget));
     let spent=0;F.sampled=false;
     for(let face=0;face<indices.length;face+=3){
       const a=indices[face]*3,b=indices[face+1]*3,k=indices[face+2]*3;
       const x0=points[a],y0=points[a+1],z0=points[a+2];
       const x1=points[b],y1=points[b+1],z1=points[b+2];
       const x2=points[k],y2=points[k+1],z2=points[k+2];
       const dx1=x1-x0,dy1=y1-y0,dx2=x2-x0,dy2=y2-y0;
       const det=dx1*dy2-dy1*dx2;
       if(Math.abs(det)<1e-10)continue;
       const xlo=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),xhi=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)-.5));
       const ylo=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),yhi=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)-.5));
       if(xlo>xhi||ylo>yhi)continue;
       const cost=(xhi-xlo+1)*(yhi-ylo+1);
       if(face/3%step||spent+cost>budget){F.sampled=true;continue;}
       spent+=cost;
       const dz1=(z1-z0)*scale,dz2=(z2-z0)*scale;
       const nx=dy1*dz2-dz1*dy2,ny=dz1*dx2-dx1*dz2;
       const len=(det<0?-1:1)/Math.sqrt(nx*nx+ny*ny+det*det);
       const light=Math.max(0,(-.34*nx-.6*ny+.72*det)*len);
       const gain=.54+.46*light;
       const rv=255*gain,gv=199*gain*gain,bv=108*gain*gain;
       const inv=1/det;
       for(let y=ylo;y<=yhi;y++){
         const py=y+.5-y0,ry=(y+.5-oy)/scale;
         for(let x=xlo;x<=xhi;x++){
           const px=x+.5-x0;
           const l=(px*dy2-py*dx2)*inv;
           if(l< -1e-8||l>1.00000001)continue;
           const m=(py*dx1-px*dy1)*inv;
           if(m< -1e-8||l+m>1.00000001)continue;
           const z=z0+l*(z1-z0)+m*(z2-z0),j=y*W+x;
           if(z<=depth[j])continue;
           const rz=v*z-u*ry,rx=(x+.5-ox)/scale;
           const far=v*ry+u*z;
           const outside=!p.fits&&(Math.abs(c*rx+s*far)>wx+1e-6||Math.abs(s*rx-c*far)>wy+1e-6||rz>h+1e-6);
           const q=4*j;
           if(outside){
             rgba[q]=255*gain;rgba[q+1]=96*gain;rgba[q+2]=84*gain;
           }else{
             rgba[q]=rv;rgba[q+1]=gv;rgba[q+2]=bv;
           }
           rgba[q+3]=255;ids[j]=face/3;depth[j]=z;
         }
       }
     }
     if(!coarse){
       const tol=Math.max(zspan*.03,3/scale);
       for(let i=W+1;i<size-W-1;i++){
         if(ids[i]<0)continue;
         const diff=Math.max(depth[i]-depth[i-1],depth[i]-depth[i-W]);
         if(diff>tol){
           const k=4*i;rgba[k]+=25;rgba[k+1]+=36;rgba[k+2]+=32;
         }
       }
     }
     gfx.putImageData(image,0,0);
     if(!coarse){
       ctx.save();ctx.shadowOffsetY=6*ratio;ctx.shadowOffsetX=2*ratio;
       ctx.shadowColor='rgba(6,22,29,.4)';ctx.shadowBlur=11*ratio;
       ctx.drawImage(plane,0,0);ctx.restore();
     }else ctx.drawImage(plane,0,0);
   }

   function highlight(F,p){
     const {points,ratio}=F,issues=p.projection.mesh.problems;
     ctx.save();
     ctx.lineWidth=2.2*ratio;ctx.lineCap='round';ctx.strokeStyle='#ff766c';
     ctx.beginPath();
     for(let i=0;i<issues.length;i+=3){
       const a=3*issues[i],b=3*issues[i+1];
       ctx.moveTo(points[a],points[a+1]);ctx.lineTo(points[b],points[b+1]);
       if(i%300===297){ctx.stroke();ctx.beginPath();}
     }
     ctx.stroke();ctx.restore();
   }
   function draw(p,vertices,cam,edges=false,coarse=false){
     const f=project(p,vertices,cam,coarse),{W,H}=f;
     if(el.width!==W||el.height!==H){
       el.width=W;el.height=H;
       plane.width=W;plane.height=H;
     }
     paintBase(f,p);paintMesh(f,p,coarse);
     if(edges)highlight(f,p);
     frame=f;
     return f.sampled;
   }
   function pick(x,y){
     if(!frame||frame.sampled||!ids)return -1;
     const {width,height}=el.getBoundingClientRect();
     const {W,H}=frame;
     const a=Math.floor(x*W/width),b=Math.floor(y*H/height);
     return a<0||a>=W||b<0||b>=H?-1:ids[a+b*W];
   }
   return {draw,pick};
 }
 return {create};
})();
