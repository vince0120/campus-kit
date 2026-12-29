'use strict';
const NoticeVerify=(()=>{
 const {$,h}=Kit;
 const {t,note,btn,row,between,field,on,show,close}=NoticeUI;
 const F=NoticeFiles;
 const equal=()=>[t('字节完全相同','Byte-for-byte match'),t('两份文件逐字节一致。仍请核对学校指定的版本。','Every byte matched. Check that this is the version your school requires.')];
 function result(test){
   const labels={
     size:[t('文件大小不同','File sizes differ'),t('两份文件存在差异。请打开最新版核对内容。','These copies differ. Open the latest version and review it.')],
     different:[t('同样大小，字节不同','Same size, different bytes'),t('在第 '+test.read.toLocaleString()+' 个字节首次发现差异。可能只是元数据变了，请打开文件确认。','First difference at byte '+test.read.toLocaleString()+'. Metadata alone can change bytes. Open the files to check.')],
     equal:equal(),emptyFiles:[t('两份都是空文件','Both files are empty'),t('都没有内容。请核对下载是否完整。','Neither has content. Check both downloads.')]
   };
   return labels[test.reason];
 }
 function open(update){
   let job,inputs=[null,null],sample=false;
   const pick=i=>field(t(i?'新版附件':'原版附件',i?'Later file':'Earlier file'),
     '<input type="file" id="bag'+i+'"><span class="hint" id="name'+i+'"></span>');
   const stop=()=>{if(job)job.abort();job=null;};
   show(t('两份附件相同吗？','Are these files identical?'),
     note(t('选两份已下载的文件，格式不限。只在此页比较字节，不读取网址。文件同名或同样大也可以比较。',
       'Choose two downloaded files in any format. The comparison reads local bytes only. Identical names or sizes are fine.'),'note')+
     row(pick(0)+pick(1),'two')+
     between(btn('fileDemo',t('试试同名文件','Try same-name files'),'soft')+btn('resetFiles',t('清空','Clear'),'link'))+
     '<div id="result" role="status"></div>'+
     note(t('同样大小的文件每份上限 256 MiB。比较时不会打开文档或添加到核对记录。','Equal-size files can each be up to 256 MiB. Documents are never executed or added to a saved review.')),
     btn('exitFiles',t('返回','Back'))+btn('checkFiles',t('逐字节比较','Compare bytes'),'primary'),'medium',stop);
   const render=()=>{
     stop();
     for(let i=0;i<2;i++){
       const f=inputs[i];
       $('name'+i).textContent=f?(sample?t('练习 · ','Demo · '):'')+NoticeRead.visible(f.name)+' · '+f.size.toLocaleString()+t(' 字节',' bytes'):'';
     }
     $('result').textContent='';$('checkFiles').disabled=!inputs.every(Boolean);
   };
   function clear(){
     inputs=[null,null];sample=false;
     $('bag0').value=$('bag1').value='';render();
   }
   on('exitFiles',close);on('resetFiles',clear);
   for(let i=0;i<2;i++)on('bag'+i,()=>{
     const chosen=$('bag'+i).files[0]||null;
     if(sample){inputs=[null,null];sample=false;}
     inputs[i]=chosen;render();
   },'change');
   on('fileDemo',()=>{
     clear();sample=true;
     inputs=['203','305'].map(n=>new File([t('教室 A','Room A')+n],t('签到表.txt','Check-in.txt'),{type:'text/plain'}));
     render();
   });
   on('checkFiles',async()=>{
     stop();
     const signal=(job=new AbortController()).signal;
     $('checkFiles').disabled=true;
     const progress=(n,m)=>{$('result').textContent=t('正在核对 ','Comparing ')+Math.floor(n/m*100)+'%';};
     try{
       const test=await F.compare(...inputs,progress,signal);
       if(signal.aborted)return;
       const [head,body]=result(test);
       const label=sample?t('示例 · ','Example · '):'';
       const title=label+head;
       $('result').innerHTML='<b>'+h(title)+'</b>'+note(h(body))+
         (sample?note(t('两份都叫「签到表.txt」，教室从 A203 改到 A305。','Both files are Check-in.txt. Room A203 changes to A305.')):'');
       update({test,sample});
     }finally{if(!signal.aborted)$('checkFiles').disabled=false;}
   });
   render();
 }
 return {open,result};
})();
