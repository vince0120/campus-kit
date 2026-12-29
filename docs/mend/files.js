'use strict';
const MendFiles=(()=>{
 const {$,h,download,toast}=Kit,{t}=MendWords,L=MendAlign,W=GapWave,M=MendMix,R=MendReport,P=MendProject,T=CueTiming;
 const {btn,row,note,field,check,seconds,on,show,task}=MendUI;
 const valid=(v,k)=>{if(!v)throw Error(k);};
 const fmt=src=>T.clock(src.duration)+' · '+src.rate+' Hz · '+(src.channels===1?t('单声道','Mono'):t('双声道','Stereo'))+
   (src.converted?t(' · 浏览器已解码',' · Decoded'):'');
 async function analyze(sources,sample,names,signal,progress){
   const tracks=[];
   for(let i=0;i<2;i++){
     $('status').textContent=t('读取录音 ','Reading track ')+(i?'B':'A');
     const src=sample?W.int16(sources[i]):await W.fromFile(sources[i],signal);
     tracks.push(await W.inspect(src,{signal,progress:p=>progress(.40*(i+p))}));
   }
   const [a,b]=tracks;
   $('status').textContent=t('寻找共同声音','Matching sounds');
   const automatic=await L.match(a,b,{signal,progress:p=>progress(.8+.2*p)});
   if(!signal.aborted)return P.create(a,b,automatic,sample,names);
 }
 function example(signal=new AbortController().signal,progress=()=>{}){
   const sample=MendExample(GapExample());
   return analyze([sample.a,sample.b],true,[],signal,progress);
 }
 function choose(s,loaded){
   const accept='.wav,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm';
   const file=(id,name)=>field(name,'<input id="'+id+'" type="file" accept="'+accept+'">');
   show(t('打开同一堂课的两份录音','Two recordings of one class'),
     note(t('只使用获准处理的录音。文件不上传，也不需要麦克风权限。请自行保留原件。','Only use recordings you have permission to edit. No upload or microphone needed. Keep the originals.'),'note')+
     file('mainFile',t('A · 保留这份的时间线','A · Keep this timeline'))+
     file('backupFile',t('B · 用这份填补缺口','B · Borrow sound from this copy'))+
     note(t('推荐未压缩 WAV，每份最多 3 小时、1.5 GiB。也可尝试 MP3、M4A 等，每份最多 90 分钟、100 MiB。压缩音频需整份解码，较长文件在手机上请先转成 PCM WAV。','PCM WAV recommended up to 3 h and 1.5 GiB each. MP3, M4A and other browser formats up to 90 min and 100 MiB each decode in memory. Convert long files to PCM WAV before using a phone.'))+
     note(t('两份录音要有共同内容。中途剪切、暂停或重复讲同一段，都可能让自动对齐失效。','The tracks need shared sounds. Cuts, pauses or repeated material can confuse alignment.'))+
     (s?.saved.length?note(t('打开新文件会替换当前编辑。可先保存方案。','Opening a new pair replaces your current edits. Save a plan first.'),'error'):''),
     btn('demo',t('重开单摆示例','Open example'))+btn('read',t('开始对齐','Find matches'),'primary'));
   const done=next=>{
     if(!next)return;
     $('modal').close();loaded(next);
   };
   on('demo',async()=>done(await task(t('准备单摆演示','Loading lesson'),example)));
   on('read',async()=>{
     const files=[$('mainFile').files[0],$('backupFile').files[0]];
     valid(files.every(Boolean),'file');
     valid(['name','size','lastModified'].some(k=>files[0][k]!==files[1][k]),'same');
     done(await task(t('读取波形','Reading tracks'),(signal,progress)=>
       analyze(files,false,files.map(f=>f.name),signal,progress)));
   });
 }
 function sheet(s,apply){
   show(t('保存或恢复方案','Save or restore edits'),
     note(t('JSON 保留对齐方式和已加入的片段，不含试听草稿、原声和文件名。先按原顺序打开同一对文件，再载入方案。','JSON stores the alignment and saved patches. Drafts, audio and file names are excluded. Reopen both originals in the same order before restoring.'),'note')+
     note(t('用音量轮廓和采样信息检查是否配对。并非原文件校验，换浏览器解码可能不同，请听过再导出。','The level profile and sample dimensions help match the pair. They cannot authenticate files. Browser decoding can differ. Listen before exporting.'))+
     (s.map?btn('save',t('保存方案 JSON','Save plan JSON'),'primary'):'')+
     field(t('载入本工具保存的文件','Choose a saved plan'),'<input id="json" type="file" accept=".json">')+
     note(t('恢复会替换成品列表，可撤销。','Restoring replaces the saved list. Undo is available.')),
     btn('restore',t('恢复方案','Restore plan')));
   on('save',async()=>{
     const text=await task(t('核对两份声轨','Checking both tracks'),()=>R.save(s.a,s.b,s.automatic,s.points,s.saved));
     if(text)download('CampusKit-LecturePatch.json',text,'application/json');
   });
   on('restore',async()=>{
     const file=$('json').files[0];
     valid(file&&file.size<=262144,'sheet');
     const next=await task(t('核对两份声轨','Checking both tracks'),async()=>R.restore(s.a,s.b,s.automatic,await file.text()));
     if(!next)return;
     apply(next.map,next.points,next.patches);
     toast(t('已恢复，请试听核对','Restored. Listen to check.'));
   });
 }
 function help(s){
   const name=i=>h(s.names[i]||t('单摆演示','Pendulum exercise'));
   show(t('怎样补一句','How to patch a sentence'),
     note('<b>A · '+name(0)+'</b><br>'+fmt(s.a)+'<br><b>B · '+name(1)+'</b><br>'+fmt(s.b),'note')+
     note(t('先找一声两边都有的声音，核对时间，尤其是开头和结尾。若录音暂停过或删过一段，请分段处理。','Check a common sound near both ends. A pause or cut changes the time shift. Work on each uninterrupted section separately.'))+
     note(t('上方绿线是主录音，橙线是备份。横轴跟随 A，波形按各自的音量缩放。点波形定位，或拖出 0.1 至 60 秒。也可直接输入时间。','Green is A and orange is B, both on A’s clock and scaled separately. Tap to locate, drag 0.1 to 60 seconds or enter times.'))+
     note(t('黄线表示 A 近乎静音、B 仍有声音的候选。它可能是噪声。两边都没录到的内容无法恢复。打开轻声模式会增加误报。','Gold ticks mark where A is nearly silent and B has sound, including possible noise. Nothing can recover audio missing in both. Soft mode can add false positives.'))+
     note(t('对比 A、B 和补后试听。B 微调为正表示从备份更晚处取音。两端各淡化 35 毫秒，可改。立体声到单声道时可选左右声道。','Compare A, B and the preview. Positive trim reads B later. Each end fades for 35 ms by default. Choose a side when patching mono with stereo.'))+
     note(t('加入成品后才会写入。导出的 WAV 以解码后的 A 为准，帧数不变，量化为 16 位，不附带原文件标签、字幕或封面。','Save the patch to include it. The 16-bit WAV keeps decoded A’s frame count. It omits original tags, captions and artwork.')));
 }
 function output(s,invalid=false){
   const {a,b,map,saved}=s;
   const size=M.bytes(a),stream=typeof window.showSaveFilePicker==='function',local=size<=256*1024*1024;
   const wav='CampusKit-patched.wav';
   let draft;
   if(!invalid)try{draft=P.draft(s);}catch{}
   const selection=draft?btn('clip',t('选区 WAV','Selection WAV')):'';
   show(t('导出成品','Export patched audio'),
     note('<b>'+saved.length+t(' 段已加入',' saved')+' · '+T.clock(a.duration)+' → '+T.clock(a.duration)+'</b><br>WAV · 16 bit · '+a.rate+' Hz · '+(size/1048576).toFixed(2)+' MiB','note')+
     note(t('完整 WAV 只应用已加入的片段，保留解码后 A 的时长和声道数。先试听句首句尾并保留原录音。','Full WAV includes only saved patches and keeps the length and channel count of decoded A. Check the boundaries and keep both originals.'))+
     (saved.length?row((local?btn('wav',t('完整 WAV','Full WAV'),'primary'):'')+
        (stream&&!local?btn('stream',t('直接存到磁盘','Save WAV to disk'),'primary'):'')+
        btn('csv',t('时间对照 CSV','Edit list CSV'))):note(t('还没加入片段。回到选区加入，或单独下载选区。','No saved patches. Add one or download just the selection.')))+
     (!local&&!stream?note(t('完整音频超过 256 MiB，请用支持直接保存的桌面浏览器。','Over 256 MiB. Use a desktop browser with direct disk saving.'),'error'):'')+
     (draft?note(t('单独下载当前选区，包含还没加入的微调。','Selection WAV includes your current draft changes.')+' · '+seconds(draft.end-draft.start))+selection:'')+
     '<p id="result" role="status" hidden></p>');
   on('csv',()=>download('CampusKit-LecturePatch.csv',R.csv(a,b,map,saved),'text/csv;charset=utf-8'));
   const run=async kind=>{
     const part=kind==='clip';
     const result=await task(t('合成音频','Rendering WAV'),async(signal,progress)=>{
       const options={signal,progress};
       let stream;
       if(part){options.start=draft.start;options.end=draft.end;}
       if(kind==='stream'){
         const dest=await window.showSaveFilePicker({suggestedName:wav,types:[{description:'WAV',accept:{'audio/wav':['.wav']}}]});
         valid(!s.names.some(n=>n.toLowerCase()===dest.name.toLowerCase())&&!(await dest.getFile()).size,'protected');
         if(signal.aborted)return;
         stream=await dest.createWritable();options.append=chunk=>stream.write(chunk);
       }
       try{
         const result=await M.render(a,b,map,part?[draft]:saved,options);
         if(signal.aborted)throw Error('cancel');
         if(stream)await stream.close();
         else download(part?'CampusKit-clip.wav':wav,result.blob,'audio/wav');
         return result;
       }catch(e){if(stream)try{await stream.abort();}catch{}throw e;}
     });
     if(!result)return;
     const out=$('result');
     out.className=result.clipped?'error':'note';out.hidden=false;
     out.textContent=result.frames+t(' 帧 · ',' frames · ')+(result.clipped?
       result.clipped+t(' 个采样值超限。建议降低增益再导出。',' clipped samples. Lower the gain and export again.'):t('未检测到削波','No clipping detected'));
   };
   for(const id of ['clip','wav','stream'])on(id,()=>run(id));
 }
 return {choose,example,sheet,help,output};
})();
