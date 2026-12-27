'use strict';
const Handout=(()=>{
 const mm=72/25.4;
 const paper={A4:[210*mm,297*mm],A5:[148*mm,210*mm],Letter:[612,792]};
 const layouts={
   note3:{rows:3,cols:1,notes:true,title:'3 页 + 笔记'},
   note2:{rows:2,cols:1,notes:true,title:'2 页 + 笔记'},
   grid2:{rows:2,cols:1,title:'上下 2 页'},
   grid4:{rows:2,cols:2,title:'2 × 2 共 4 页'},
   grid6:{rows:3,cols:2,title:'2 × 3 共 6 页'},
   grid9:{rows:3,cols:3,title:'3 × 3 共 9 页'},
   single:{rows:1,cols:1,title:'每面 1 页'}
 };
 const limits={files:10,selected:240,total:96*1024*1024,single:40*1024*1024,out:128*1024*1024};
 const defaults=()=>({paper:'A4',layout:'note3',duplex:true,start:'sheet',gutter:6,margin:9,number:true,lines:true,border:true,format:'vector'});
 const check=(v,message)=>{if(!v)throw Error(message);};
 const letter=i=>String.fromCharCode(65+i);
 function parsePages(raw,count){
   check(Number.isSafeInteger(count)&&count>=1&&count<=10000,'页数必须在 1 至 10000 之间');
   check(typeof raw==='string'&&raw.length<2000,'页码列表过长');
   const s=raw.normalize('NFKC').trim().replace(/[—–~至]/g,'-').replace(/\s*-\s*/g,'-').replace(/[、;]/g,',');
   if(!s){
     check(count<=limits.selected,'请先选择页码范围，最多 '+limits.selected+' 页');
     return Array.from({length:count},(_,i)=>i+1);
   }
   const used=new Set();
   for(const item of s.split(',')){
     const block=item.trim();
     check(block&&/^\d{1,5}(?:-\d{1,5})?$/.test(block),'页码请用逗号分隔，如 1-3, 6, 10-8');
     const [a,b=a]=block.split('-').map(Number);
     check(a>=1&&b>=1&&a<=count&&b<=count,'页码应在 1 至 '+count+' 之间');
     const step=a<b?1:-1;
     for(let n=a;;n+=step){
       check(!used.has(n),'第 '+n+' 页重复，请核对所选范围');
       used.add(n);
       check(used.size<=limits.selected,'所选页数过多，请分批排版');
       if(n===b)break;
     }
   }
   return [...used];
 }
 function settings(raw){
   const config={...defaults(),...raw};
   const {layout,duplex,start,gutter,margin,format,number,lines,border}=config;
   check(typeof layout==='string'&&Object.hasOwn(layouts,layout),'请选择布局');
   check(typeof config.paper==='string'&&Object.hasOwn(paper,config.paper),'请选择纸张');
   check(['sheet','face','flow'].includes(start),'请核对换面设置');
   check(['vector','bitmap'].includes(format),'请选择导出方式');
   check([number,duplex,lines,border].every(x=>typeof x==='boolean'),'排版开关无效');
   check(Number.isInteger(gutter)&&gutter>=0&&gutter<=18&&Number.isInteger(margin)&&margin>=5&&margin<=18,
    '页边距为 5 至 18 毫米，装订留白为 0 至 18 毫米');
   return config;
 }
 // PDF user units. All boxes use a lower-left origin on portrait stock.
 function geometry(config,number){
   const layout=layouts[config.layout],{rows,cols,notes}=layout;
   const [w,h]=paper[config.paper],back=config.duplex&&number%2===0;
   const margin=config.margin*mm,gutter=config.gutter*mm,gap=4*mm;
   const innerLeft=margin+(back?0:gutter);
   const width=(w-2*margin-gutter-gap*(cols-1))/cols;
   const footer=config.number?14:0,label=config.number?11:0;
   const height=(h-2*margin-footer-gap*(rows-1))/rows;
   const slots=[];
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
     const x=innerLeft+c*(width+gap),y=h-margin-(r+1)*height-r*gap;
     const box={x,y:y+label,w:notes?width*.565:width,h:height-label};
     const writing=notes?{x:x+box.w+gap,y:y+label,w:width-box.w-gap,h:height-label}:null;
     check(box.h>20&&box.w>20&&(!writing||writing.w>20),'页边距过大，请减少留白');
     slots.push({box,writing,label:{x,y:y+1}});
   }
   return {w,h,back,slots,footer:{x:innerLeft,y:margin,width:w-2*margin-gutter}};
 }
 function plan(documents,raw={}){
   check(Array.isArray(documents)&&documents.length&&documents.length<=limits.files,'请选择 1 至 10 份 PDF');
   const config=settings(raw),faces=[],sources=[];
   const layout=layouts[config.layout],capacity=layout.rows*layout.cols;
   let selected=0;
   function create(blank=false){
     const number=faces.length+1;
     const g=geometry(config,number);
     const f={number,back:g.back,blank,entries:[],sheet:config.duplex?Math.ceil(number/2):number,geometry:g};
     faces.push(f);return f;
   }
   for(const [i,doc] of documents.entries()){
     const tag=letter(i);
     let pages;
     try{pages=parsePages(doc.range,doc.count);}
     catch(e){throw Error(tag+' · '+e.message);}
     selected+=pages.length;
     check(selected<=limits.selected,'合计最多选择 '+limits.selected+' 页，请缩小页码范围');
     if(config.duplex&&config.start==='sheet'&&faces.length%2)create(true);
     let face=config.start==='flow'?faces.at(-1):null;
     const start=[];
     for(const page of pages){
       if(!face||face.entries.length===capacity)face=create();
       const pos=face.entries.length;
       start.push(face.number);
       face.entries.push({source:i,tag,page,pos,...face.geometry.slots[pos]});
     }
     sources.push({tag,pages,from:start[0],to:start.at(-1)});
   }
   return {config,capacity,selected,faces,sources,blanks:faces.filter(f=>f.blank).length,
     sheets:config.duplex?Math.ceil(faces.length/2):faces.length};
 }
 function fit(box,width,height,rotation){
   check([box.x,box.y,box.w,box.h,width,height,rotation].every(Number.isFinite)&&width>0&&height>0&&
     box.w>0&&box.h>0&&rotation%90===0,'源页面尺寸或方向无法识别');
   const turn=((rotation%360)+360)%360,swap=turn%180!==0;
   const displayedW=swap?height:width,displayedH=swap?width:height;
   const factor=Math.min(box.w/displayedW,box.h/displayedH);
   check(factor>0&&factor<=10000&&factor>=1e-5,'源页面比例异常，请先转换为标准纸张尺寸');
   const w=factor*displayedW,h=factor*displayedH;
   const left=box.x+(box.w-w)/2,bottom=box.y+(box.h-h)/2;
   return {left,bottom,w,h,factor,turn,
     x:left+([180,270].includes(turn)?w:0),y:bottom+([90,180].includes(turn)?h:0)};
 }
 function summary(face){
   return face.blank?'补白面 · 让下一份资料从新纸正面开始':face.entries.map(e=>e.tag+'-'+e.page).join('  ·  ');
 }
 function subset(z,part='all'){
   check(['all','front','back','back-reverse'].includes(part),'请选择打印顺序');
   if(part==='all')return z.faces.map(f=>f.number);
   check(z.config.duplex,'拆分正反面需要选择双面打印');
   const seq=Array.from({length:z.sheets},(_,i)=>part==='front'?2*i+1:(2*i+2<=z.faces.length?2*i+2:0));
   return part==='back-reverse'?seq.reverse():seq;
 }
 return {mm,paper,limits,layouts,defaults,parsePages,settings,geometry,plan,fit,summary,subset};
})();
if(typeof module!=='undefined')module.exports=Handout;
