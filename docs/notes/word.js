'use strict';
// A small WordprocessingML writer for a fixed, internal set of package
// parts. Plain editable paragraphs and inline JPEGs only. Never transfer
// notes masters, original file metadata, actions, field codes or links.
const HandoutWord=((Z)=>{
 const x=s=>String(s).toWellFormed().replace(/[\0-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
   .replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
 const prolog='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const a='http://schemas.openxmlformats.org/drawingml/2006/main';
 const pic='http://schemas.openxmlformats.org/drawingml/2006/picture';
 const wp='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const rbase='http://schemas.openxmlformats.org/package/2006/relationships';
 const content='application/vnd.openxmlformats-officedocument.wordprocessingml.';
 const styles='<w:styles xmlns:w="'+w+'">'+
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>'+
  '<w:pPr><w:widowControl w:val="0"/><w:snapToGrid w:val="0"/><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr>'+
  '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="SimSun" w:cs="Times New Roman"/><w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>'+
  '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'+
  '<w:pPr><w:keepNext/><w:spacing w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>'+
  '<w:style w:type="paragraph" w:styleId="Label"><w:name w:val="Slide label"/><w:basedOn w:val="Normal"/>'+
  '<w:pPr><w:keepNext/><w:spacing w:after="50"/></w:pPr><w:rPr><w:b/><w:color w:val="244C46"/><w:sz w:val="21"/></w:rPr></w:style></w:styles>';
 const ticks=p=>Math.round(p*20);
 const run=s=>'<w:r>'+x(s).split(/(\n|\t)/).map(v=>v==='\n'?'<w:br/>':v==='\t'?'<w:tab/>':'<w:t xml:space="preserve">'+v+'</w:t>').join('')+'</w:r>';
 function p(text,style='Normal',extra=''){
   return '<w:p><w:pPr><w:pStyle w:val="'+style+'"/>'+extra+'</w:pPr>'+run(text)+'</w:p>';
 }
 const line='<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="BCCAC7"/><w:between w:val="single" w:sz="4" w:space="1" w:color="BCCAC7"/></w:pBdr>'+
   '<w:spacing w:line="368" w:lineRule="exact"/><w:rPr><w:sz w:val="12"/></w:rPr></w:pPr></w:p>';
 function textLines(s){
   // A trailing LF at a continuation is the boundary before the next
   // paragraph. It does not need a second empty line at the bottom.
   return s.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n').map(v=>p(v)).join('');
 }
 function image(asset,id,size,label){
   const scale=Math.min(size.w/asset.width,size.h/asset.height);
   const cx=Math.round(asset.width*scale*12700),cy=Math.round(asset.height*scale*12700);
   const dims=' cx="'+cx+'" cy="'+cy+'"';
   return '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>'+
    '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent'+dims+'/>'+
    '<wp:docPr id="'+id+'" name="Slide '+id+'" descr="'+x(label)+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'+
    '<a:graphic><a:graphicData uri="'+pic+'"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="Slide '+id+'"/>'+
    '<pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="img'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
    '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext'+dims+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'+
    '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 }
 function cell(width,content,header=false){
   return '<w:tc><w:tcPr><w:tcW w:w="'+ticks(width)+'" w:type="dxa"/>'+
     (header?'<w:shd w:val="clear" w:fill="E8EEF0"/>':'')+'<w:vAlign w:val="top"/></w:tcPr>'+content+'</w:tc>';
 }
 function table(d){
   const border=['top','left','bottom','right','insideH','insideV'].map(k=>
    '<w:'+k+' w:val="single" w:sz="5" w:color="D9D9D9"/>').join('');
   const pad=['top','left','bottom','right'].map(k=>'<w:'+k+' w:w="'+(['left','right'].includes(k)?140:95)+'" w:type="dxa"/>').join('');
   return '<w:tbl><w:tblPr><w:tblW w:w="'+ticks(d.width)+'" w:type="dxa"/><w:jc w:val="center"/>'+
    '<w:tblBorders>'+border+'</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>'+pad+'</w:tblCellMar></w:tblPr>'+
    '<w:tblGrid><w:gridCol w:w="'+ticks(d.left)+'"/><w:gridCol w:w="'+ticks(d.right)+'"/></w:tblGrid>';
 }
 const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
  '<Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/>'+
  '<Override PartName="/word/document.xml" ContentType="'+content+'document.main+xml"/>'+
  '<Override PartName="/word/styles.xml" ContentType="'+content+'styles+xml"/></Types>';
 const relation=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
 const rels=items=>'<Relationships xmlns="'+rbase+'">'+items.join('')+'</Relationships>';
 async function create(plan,signal){
   const {sheets,dims:d,title}=plan;
   const zip=[],links=[relation('styles','styles','styles.xml')];
   const add=(name,s)=>zip.push({name,file:new Blob([prolog,s],{type:'application/xml'})});
   add('[Content_Types].xml',types);
   add('_rels/.rels',rels([relation('document','officeDocument','word/document.xml')]));
   add('word/styles.xml',styles);
   let n=0;
   function drawing(r){
     const asset=r.picture;
     if(!(asset.file instanceof Blob)||asset.file.type!=='image/jpeg'||!(asset.width>0&&asset.height>0))throw Error('image');
     const file='media/p'+(++n)+'.jpg';
     links.push(relation('img'+n,'image',file));zip.push({name:'word/'+file,file:asset.file});
     return image(asset,n,d.picture,r.label);
   }
   const body=sheets.map((rows,i)=>{
     signal?.throwIfAborted();
     const heading=p(title,'Title',i?'<w:pageBreakBefore/>':'');
     const header='<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>'+
       cell(d.left,p(plan.left,'Label'),true)+cell(d.right,p(plan.right,'Label'),true)+'</w:tr>';
     return heading+table(d)+header+rows.map(r=>{
       const left=p(r.label,'Label')+(r.picture?drawing(r):textLines(r.text||r.title));
       const right=r.entries.map((o,k)=>p(o.label,'Label',k?'<w:spacing w:before="60" w:after="50"/>':'')+textLines(o.text)).join('')+line.repeat(r.space);
       return '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="'+ticks(d.slot-15)+'" w:hRule="atLeast"/></w:trPr>'+
         cell(d.left,left)+cell(d.right,right||p(''))+'</w:tr>';
     }).join('')+'</w:tbl>';
   }).join('');
   const section='<w:sectPr><w:pgSz w:w="'+ticks(d.w)+'" w:h="'+ticks(d.h)+'"/>'+
     '<w:pgMar w:top="840" w:right="820" w:bottom="840" w:left="820" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>';
   add('word/document.xml','<w:document xmlns:w="'+w+'" xmlns:r="'+rel+'" xmlns:a="'+a+'" xmlns:wp="'+wp+'" xmlns:pic="'+pic+'"><w:body>'+body+'<w:p><w:pPr><w:spacing w:after="0" w:line="32" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>'+section+'</w:body></w:document>');
   add('word/_rels/document.xml.rels',rels(links));
   const out=await Z.office(zip,()=>signal?.throwIfAborted());
   return new Blob([out],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 }
 return {create};
})(typeof module==='undefined'?Packet:require('../collect/zip.js'));
if(typeof module!=='undefined')module.exports=HandoutWord;
