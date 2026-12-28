'use strict';
function ClipPlayer(getRow){
 const {$}=Kit,{t}=ParallelWords;
 const player=$('player'),play=$('play');
 let url='',stopAt=0,startAt=0,frame=0,epoch=0;
 const error=s=>{
   $('playerError').textContent=s;$('playerError').hidden=!s;
 };
 const label=()=>play.textContent=stopAt?t('Ⅱ 暂停','Ⅱ Pause'):t('▶ 播放本句','▶ Play group');
 function stop(pause=true){
   stopAt=0;epoch++;cancelAnimationFrame(frame);
   if(pause)player.pause();
   label();
 }
 function detach(){
   stop();error('');
   play.disabled=true;
   player.removeAttribute('src');player.load();
   if(url)URL.revokeObjectURL(url);
   url='';$('playback').hidden=true;$('attach').hidden=false;
 }
 const failed=()=>{
   if(url)error(t('无法播放。请用浏览器支持的本地音频或视频文件。','Choose a local audio or video file this browser can play.'));
 };
 function open(file){
   detach();
   if(!file)return;
   $('playback').hidden=false;
   if(!/\.(mp4|webm|mov|m4v|og[av]|ogg|m4a|mp3|wav|flac|aac|opus)$/i.test(file.name)){
     error(t('请选择单个音视频文件，如 MP4、WebM、MP3、WAV。','Select a media file such as MP4, WebM, MP3 or WAV.'));
     return;
   }
   $('attach').hidden=true;
   player.classList.toggle('audio',file.type.startsWith('audio/')||/\.(m4a|mp3|wav|flac|aac|oga|opus)$/i.test(file.name));
   player.src=url=URL.createObjectURL(file);
   play.disabled=true;
 }
 function start(){
   stop();error('');
   if(!url||!player.readyState){failed();return;}
   const row=getRow();
   startAt=row.a/1000;
   if(startAt>=player.duration){
     error(t('这句超过了媒体时长。请检查使用的是同一版录音或视频。','This group starts after the file ends. Check the recording or video edition.'));
     return;
   }
   stopAt=Math.min(row.b/1000,player.duration);
   player.currentTime=startAt;
   player.playbackRate=parseFloat($('speed').value);
   label();
   const id=epoch;
   player.play().then(()=>{if(id===epoch)tick();}).catch(()=>{if(id===epoch){stop();failed();}});
 }
 function tick(){
   cancelAnimationFrame(frame);
   if(!stopAt)return;
   if(player.currentTime>=stopAt||player.ended){
     if($('loop').checked)start();
     else stop();
   }else if(!player.paused)frame=requestAnimationFrame(tick);
 }
 player.addEventListener('loadedmetadata',()=>{
   if(!url)return;
   play.disabled=false;
   player.classList.toggle('audio',!player.videoWidth);
 });
 player.addEventListener('error',()=>{if(player.getAttribute('src')){stop();failed();}});
 player.addEventListener('timeupdate',tick);
 player.addEventListener('ended',tick);
 player.addEventListener('pause',()=>{if(player.paused&&!player.ended&&stopAt)stop(false);});
 player.addEventListener('seeking',()=>{
   if(stopAt&&(player.currentTime<startAt-.02||player.currentTime>stopAt+.1))stop(false);
 });
 $('speed').onchange=()=>player.playbackRate=parseFloat($('speed').value);
 play.onclick=()=>stopAt?stop():start();
 $('attach').onclick=()=>$('media').click();
 $('media').onchange=e=>{open(e.target.files[0]);e.target.value='';};
 $('detach').onclick=detach;
 addEventListener('pagehide',e=>{if(!e.persisted)detach();else stop();});
 return {stop,detach,label,change(){stop();if(!player.error)error('');}};
}
