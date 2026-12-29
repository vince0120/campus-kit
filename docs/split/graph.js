'use strict';
function createSplitGraph(I){
 const count=()=>({train:0,val:0,test:0,hold:0});
 const compare=(a,b)=>I.collate(a.id,b.id);
 function link(data){
   const {rows,cols}=data,n=rows.length;
   const parent=Int32Array.from({length:n},(_,i)=>i),size=new Int32Array(n).fill(1);
   function root(a){
     while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}
     return a;
   }
   function union(a,b){
     a=root(a);b=root(b);
     if(a===b)return;
     if(size[a]<size[b])[a,b]=[b,a];
     parent[b]=a;size[a]+=size[b];
   }
   // One namespace per key column. An equal value in a *different* column
   // does not connect two rows. Empty secondary keys contribute no edges.
   const buckets=cols.map(()=>new Map()),testKeys=cols.map(()=>new Set());
   for(const r of rows)r.keys.forEach((v,k)=>{
     if(!v)return;
     if(r.side==='test')testKeys[k].add(v);
     const index=buckets[k];
     let group=index.get(v);
     if(!group){group=[];index.set(v,group);}
     else union(r.i,group[0]);
     group.push(r.i);
   });
   const groups=new Map();
   for(const r of rows){
     const k=root(r.i);
     if(!groups.has(k))groups.set(k,[]);
     groups.get(k).push(r);
   }
   const parts=Array.from(groups.values(),rs=>rs.sort(compare)).sort((a,b)=>compare(a[0],b[0]));
   const member=new Int32Array(n);
   const components=parts.map((list,i)=>{
     const before=count(),hist=new Map();
     for(const r of list){
       member[r.i]=i;before[r.side]++;
       if(r.label!==null)hist.set(r.label,(hist.get(r.label)||0)+1);
     }
     const locked=before.test>0,conflict=locked&&before.train+before.val>0;
     return {i,id:'G'+String(i+1).padStart(2,'0'),list,before,locked,conflict,hist,
       crossed:before.train>0&&before.val>0,n:list.length};
   });
   const free=components.filter(c=>!c.locked);
   const classes=data.labels.map(label=>({label,all:0,support:0,train:0,val:0,hold:0}));
   const lookup=new Map(classes.map((e,i)=>[e.label,i]));
   for(const c of components){
     c.vector=[];
     for(const [label,n] of c.hist){
       const k=lookup.get(label);
       if(c.locked){classes[k].hold+=n;continue;}
       classes[k].all+=n;classes[k].support++;
       c.vector.push([k,n]);
     }
   }
   for(const c of free)for(const r of c.list)if(r.label!==null)classes[lookup.get(r.label)][r.side]++;
   const before=count();
   for(const r of rows)before[r.side]++;
   const impact=components.reduce((e,c)=>{
     if(c.conflict){e.fixed++;e.hold+=c.n-c.before.test;}
     if(c.crossed){e.cross++;e.exposed+=c.before.val;}
     if(c.conflict||c.crossed)e.risk++;
     return e;
   },{fixed:0,hold:0,cross:0,exposed:0,risk:0});
   const available=before.train+before.val-impact.hold;
   const signals=buckets.map((idx,k)=>{
     let repeated=0,crossed=0;
     for(const list of idx.values()){
       if(list.length>1)repeated++;
       if(list.some(i=>rows[i].side!==rows[list[0]].side))crossed++;
     }
     return {name:cols[k],unique:idx.size,blanks:data.blanks[k],repeated,crossed};
   });
   return {...data,components,member,buckets,testKeys,free,classes,lookup,signals,before,impact,available};
 }
 // Breadth first across value buckets. A star of 50,000 equal keys stays
 // linear in the number of rows. A hop records the actual column and value.
 function trace(g,start,side){
   const {rows,buckets}=g;
   I.check(rows[start]&&['train','val','test'].includes(side),'trace');
   if(rows[start].side===side)return [];
   const seen=buckets.map(()=>new Set()),queue=[start],prev=new Map([[start,null]]);
   for(let j=0;j<queue.length;j++){
     const i=queue[j],r=rows[i];
     for(let k=0;k<buckets.length;k++){
       const value=r.keys[k];
       if(!value||seen[k].has(value))continue;
       seen[k].add(value);
       for(const next of buckets[k].get(value)){
         if(prev.has(next))continue;
         prev.set(next,{from:i,to:next,k,value});
         if(rows[next].side===side){
           const path=[];
           let edge=prev.get(next);
           while(edge){path.push(edge);edge=prev.get(edge.from);}
           return path.reverse();
         }
         queue.push(next);
       }
     }
   }
   return null;
 }
 function example(which='walk'){
   // Anonymous fictional records. Four validation rows all have a
   // shared-origin path to train, one only via a re-exported clip.
   const rows=[
     ['A01','P01','a1','stairs','train'],['A02','P01','a2','walk','val'],['A03','P01','a3','stand','train'],
     ['B01','P02','b1','stairs','train'],['B02','P02','b2','stand','val'],['B03','','b2','stand','val'],
     ['C01','P03','c1','walk','train'],['C02','P03','c2','stairs','val'],['C03','P03','c3','stand','train'],
     ['D01','P04','d1','walk','train'],['D02','P04','d2','walk','train'],['D03','P04','d3','stand','train'],
     ['E01','P05','e1','walk','train'],['E02','P05','e2','stairs','train'],['E03','P05','e3','stand','train'],
     ['F01','P06','f1','walk','train'],['F02','P06','f2','stairs','train'],['F03','P06','f3','stairs','train'],
     ['T01','P07','t1','','test'],['T02','P07','t2','','test']
   ];
   if(which==='fixed')rows.push(['X01','P06','t1','walk','train']);
   if(which==='rare')rows[17][3]='run';
   return I.csv([['id','subject','clip','label','split'],...rows]);
 }
 return {count,link,trace,example};
}
const SplitGraph=createSplitGraph(typeof module==='object'?require('./input'):SplitInput);
if(typeof module==='object')module.exports=SplitGraph;
