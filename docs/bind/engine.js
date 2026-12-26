'use strict';
/* A narrow PDF writer for already flattened RGB JPEGs. No original file is attached. */
const Binder=(()=>{
  const full=()=>({x:0,y:0,w:1,h:1});
  function box(x1,y1,x2,y2) {
    const c=x=>Math.max(0,Math.min(1,x));
    const x=c(Math.min(x1,x2)),y=c(Math.min(y1,y2));
    return {x,y,w:c(Math.max(x1,x2))-x,h:c(Math.max(y1,y2))-y};
  }
  function rotateRect(b){
    return {x:Math.max(0,1-b.y-b.h),y:b.x,w:b.h,h:b.w};
  }
  function turn(state) {
    return {rotation:(state.rotation+1)%4,crop:rotateRect(state.crop),masks:state.masks.map(rotateRect)};
  }
  const start=()=>({rotation:0,crop:full(),masks:[]});
  function mapSelection(crop,relative) {
    return {x:crop.x+relative.x*crop.w,y:crop.y+relative.y*crop.h,w:relative.w*crop.w,h:relative.h*crop.h};
  }
  function geometry(w,h,state,maxEdge){
    const r=state.rotation, swapped=r%2, width=swapped?h:w,height=swapped?w:h;
    const a=state.crop, sw=a.w*width, sh=a.h*height;
    if(!(sw>=2&&sh>=2&&maxEdge>0))throw Error('裁剪范围过小，请撤销后重新选择');
    const scale=Math.min(1,maxEdge/Math.max(sw,sh));
    const outW=Math.max(1,Math.round(sw*scale)),outH=Math.max(1,Math.round(sh*scale));
    const sx=outW/sw,sy=outH/sh,tx=-a.x*width*sx,ty=-a.y*height*sy;
    const matrix=[
      [sx,0,0,sy,tx,ty],
      [0,sy,-sx,0,tx+width*sx,ty],
      [-sx,0,0,-sy,tx+width*sx,ty+height*sy],
      [0,-sy,sx,0,tx,ty+height*sy]
    ][r];
    const masks=state.masks.map(b=>{
      const x1=Math.floor((b.x-a.x)/a.w*outW)-2, y1=Math.floor((b.y-a.y)/a.h*outH)-2;
      const x2=Math.ceil((b.x+b.w-a.x)/a.w*outW)+2,y2=Math.ceil((b.y+b.h-a.y)/a.h*outH)+2;
      return [x1,y1,x2-x1,y2-y1];
    });
    return {outW,outH,matrix,masks};
  }
  function format(bytes){
    if(bytes>=1000000)return (bytes/1000000).toFixed(2)+' MB';
    if(bytes>=1000)return (bytes/1000).toFixed(1)+' KB';
    return bytes+' B';
  }
  function normalizeName(value){
    const clean=value.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim().replace(/[. ]+$/g,'').slice(0,100);
    return (clean||'课程作业')+'.pdf';
  }
  function layout(width,height,mode='auto',number=true) {
    const landscape=mode==='landscape'||(mode==='auto'&&width>height);
    const [w,h]=landscape?[841.89,595.28]:[595.28,841.89];
    const margin=20,bottom=number?32:20;
    const scale=Math.min((w-margin*2)/width,(h-margin-bottom)/height);
    const iw=scale*width,ih=scale*height;
    return {w,h,iw,ih,x:(w-iw)/2,y:bottom+(h-margin-bottom-ih)/2};
  }
  function pdf(pages,mode='auto',numbers=true){
    if(!pages.length||pages.length>32)throw Error('请准备 1–32 页图片');
    const enc=new TextEncoder(),parts=[],offsets=[0];
    let n=0;
    function add(data) {
      const bytes=typeof data==='string'?enc.encode(data):data;
      parts.push(bytes);n+=bytes.length;
    }
    function begin(id) {offsets[id]=n;add(id+' 0 obj\n');}
    function end() {add('\nendobj\n');}
    const fix=x=>x.toFixed(3);
    add('%PDF-1.4\n%');add(new Uint8Array([226,227,207,211,10]));
    begin(1);add('<< /Type /Catalog /Pages 2 0 R >>');end();
    begin(2);add('<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(4+i*3)+' 0 R').join(' ')+'] >>');end();
    begin(3);add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');end();
    pages.forEach(({bytes,width,height},i)=>{
      if(!(bytes instanceof Uint8Array)||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217||
        !Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw Error('图片编码异常，请检查第 '+(i+1)+' 页');
      const id=4+i*3,l=layout(width,height,mode,numbers);
      begin(id);
      add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+l.w+' '+l.h+'] /Resources << /XObject << /P '+(id+1)+' 0 R >> /Font << /F1 3 0 R >> >> /Contents '+(id+2)+' 0 R >>');end();
      begin(id+1);
      add('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n');
      add(bytes);add('\nendstream');end();
      let draw='q '+fix(l.iw)+' 0 0 '+fix(l.ih)+' '+fix(l.x)+' '+fix(l.y)+' cm /P Do Q\n';
      if(numbers) {
        const label=(i+1)+' / '+pages.length;
        draw+='BT /F1 9 Tf 0.34 g '+fix((l.w-label.length*4.1)/2)+' 13 Td ('+label+') Tj ET\n';
      }
      begin(id+2);add('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream');end();
    });
    const xref=n;
    add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
    for(const p of offsets.slice(1))add(String(p).padStart(10,'0')+' 00000 n \n');
    add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    const out=new Uint8Array(n);
    let pos=0;for(const p of parts){out.set(p,pos);pos+=p.length;}
    return out;
  }
  const presets=[[2800,.93],[2500,.87],[2200,.80],[1950,.74],[1700,.69],[1480,.64],[1280,.60],[1100,.54],[930,.50],[800,.46]];
  // Lower only the largest page at each step. The final check includes PDF overhead.
  async function fit(count,maxBytes,render,mode='auto',numbers=true,progress=()=>{}){
    if(!Number.isInteger(count)||count<1||count>32)throw Error('请选择 1–32 页图片');
    if(!Number.isInteger(maxBytes)||maxBytes<50000||maxBytes>50000000)throw Error('文件上限应为 0.05–50 MB');
    const pages=[],levels=Array(count).fill(0);
    let total=0,work=0;
    async function encode(i,level){
      progress(i,level,++work);
      const [longest,quality]=presets[level];
      const result=await render(i,longest,quality);
      levels[i]=level;
      if(!pages[i]||result.bytes.length<pages[i].bytes.length){
        total+=result.bytes.length-(pages[i]?.bytes.length||0);
        pages[i]={...result,level};
      }
    }
    for(let i=0;i<count;i++)await encode(i,0);
    while(true){
      if(total<=maxBytes){
        const bytes=pdf(pages,mode,numbers);
        if(bytes.length<=maxBytes)return {bytes,pages,work};
      }
      let next=-1;
      for(let i=0;i<count;i++){
        if(levels[i]>=presets.length-1)continue;
        if(next===-1||pages[i].bytes.length>pages[next].bytes.length)next=i;
      }
      if(next===-1)throw Error('已到清晰度下限，仍无法装进指定大小。请提高上限、裁掉空白或分批导出。');
      const jump=total>4*maxBytes && levels[next]<4?2:1;
      await encode(next,levels[next]+jump);
    }
  }
  return {start,full,box,turn,mapSelection,geometry,format,normalizeName,layout,pdf,fit,presets};
})();
if(typeof module!=='undefined')module.exports=Binder;
