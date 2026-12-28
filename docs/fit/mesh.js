'use strict';
const PrintMesh=((S)=>{
 const {point,bounds,subtract,cross,dot,check}=S;
 function index(data){
   S.validate(data);
   const n=data.length/9,box=bounds(data),length=Math.max(...box.span);
   check(length>1e-9&&length<=1e8,'extent');
   const unique=new Map(),raw=new Float64Array(data.length),ids=new Uint32Array(n*3);
   let count=0;
   // Exact numeric equality only. Joining nearby but distinct points could
   // hide an intentional gap or change the design the user will export.
   for(let i=0;i<data.length;i+=3){
     const p=point(data,i),key=p.join(',');
     if(!unique.has(key)){
       unique.set(key,count);
       raw.set(subtract(p,box.center),3*count++);
     }
     ids[i/3]=unique.get(key);
   }
   unique.clear();
   const vertices=raw.slice(0,3*count);
   const faces=new Set(),edges=new Map();
   const normals=new Float32Array(3*n),parent=new Int32Array(n),rank=new Uint8Array(n);
   const owner=new Int32Array(3*n),hits=new Uint32Array(3*n),winding=new Int32Array(3*n);
   for(let i=0;i<n;i++)parent[i]=i;
   function find(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
   function join(a,b){
     a=find(a);b=find(b);
     if(a===b)return;
     if(rank[a]<rank[b])[a,b]=[b,a];
     parent[b]=a;if(rank[a]===rank[b])rank[a]++;
   }
   let degenerate=0,duplicate=0,area=0,signed=0,valid=0;
   const diag=length*length;
   for(let i=0;i<n;i++){
     const k=i*3,a=ids[k],b=ids[k+1],c=ids[k+2];
     const u=point(vertices,a*3),v=point(vertices,b*3),w=point(vertices,c*3);
     const norm=cross(subtract(v,u),subtract(w,u)),mag=Math.hypot(...norm);
     if(mag<=diag*1e-15){degenerate++;parent[i]=-1;continue;}
     valid++;area+=mag/2;signed+=dot(u,norm)/6;
     normals[k]=norm[0]/mag;normals[k+1]=norm[1]/mag;normals[k+2]=norm[2]/mag;
     const min=Math.min(a,b,c),max=Math.max(a,b,c);
     const key=min+','+(a+b+c-min-max)+','+max;
     if(faces.has(key))duplicate++;
     else faces.add(key);
     for(let j=0;j<3;j++){
       const s=ids[k+j],t=ids[k+(j+1)%3],id=Math.min(s,t)*count+Math.max(s,t);
       let e=edges.get(id);
       if(e===undefined){e=edges.size;edges.set(id,e);owner[e]=k+j;}
       else join(i,Math.floor(owner[e]/3));
       hits[e]++;winding[e]+=s<t?1:-1;
     }
   }
   check(valid>0,'empty');
   let boundary=0,crowded=0,reversed=0,shells=0;
   const problems=[];
   for(let i=0;i<n;i++)if(parent[i]===i)shells++;
   for(let i=0;i<edges.size;i++){
     let issue;
     if(hits[i]===1){boundary++;issue=1;}
     else if(hits[i]>2){crowded++;issue=2;}
     else if(winding[i]!==0){reversed++;issue=3;}
     else continue;
     if(problems.length>=3*10000)continue;
     const edge=owner[i],base=edge-edge%3;
     problems.push(ids[edge],ids[base+(edge+1)%3],issue);
   }
   const flags=boundary+crowded+reversed+duplicate+degenerate;
   return {box,count,n,ids,vertices,normals,problems:Uint32Array.from(problems),
     stats:{area,boundary,crowded,reversed,duplicate,degenerate,shells,flags,
       volume:!flags&&shells===1&&Math.abs(signed)>length**3*1e-15?Math.abs(signed):null,
       inward:!flags&&shells===1&&signed<0}};
 }
 return {index};
})(typeof module!=='undefined'?require('./stl.js'):PrintSTL);
if(typeof module!=='undefined')module.exports=PrintMesh;
