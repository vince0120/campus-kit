'use strict';
// The projection is rendered solely from HoursLine.board. No operator
// fields, free-form topics, event history, or links are sent to the popup.
const HoursDisplay=(()=>{
 const {h,$}=Kit;
 const css=[
  '.ohBoard{box-sizing:border-box;line-height:1.38;padding:4vw;background:#102f34;color:#f5f7f1;font-family:system-ui,sans-serif;font-variant-numeric:tabular-nums;min-height:100dvh;display:grid;align-content:start;gap:3vw}',
  '.ohBoard *{box-sizing:border-box;margin:0}',
  '.ohBoard .ohHead,.ohBoard .ohFoot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
  '.ohBoard .ohHead{font-size:clamp(17px,2.4vw,42px);font-weight:650}',
  '.ohBoard .ohHead span{font-weight:500;color:#b8d9d7;font-size:.87em}',
  '.ohBoard .ohSeats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:1.5vw}',
  '.ohBoard .ohSeat{background:#17444a;border:1px solid #396469;padding:2vw 2.6vw;border-radius:2vw;display:grid;gap:1.6vw;align-content:space-between;min-height:14vw}',
  '.ohBoard .ohSeat h2,.ohBoard .ohOrder h2{font:550 clamp(16px,2.1vw,42px)/1.3 system-ui,sans-serif;color:#c0e3df;letter-spacing:0}',
  '.ohBoard .ohNums{display:flex;flex-wrap:wrap;gap:1vw;align-items:center}',
  '.ohBoard .ohSeat .ohNums{color:#dafa95;font-size:clamp(35px,7.4vw,160px);font-weight:730;line-height:1.17;letter-spacing:-.05em;column-gap:2.4vw}',
  '.ohBoard .ohSeat b{font-size:clamp(28px,4.2vw,82px);color:#e1f3ed}',
  '.ohBoard .ohOrder{display:grid;align-content:start;gap:1.3vw}',
  '.ohBoard .ohOrder .ohNums{font-size:clamp(23px,3.6vw,80px)}',
  '.ohBoard .ohOrder .ohNums span{padding:.45vw 1.45vw;border-radius:1vw;background:#285056}',
  '.ohBoard .ohOrder .ohNums span.first{color:#123b37;background:#dafa95;font-weight:680}',
  '.ohBoard .ohFoot{padding-top:1.5vw;border-top:1px solid #3b656b;color:#d0e3e1;font-size:clamp(14px,1.7vw,34px)}',
  '.ohBoard .ohStale{color:#ffda9d;font-size:clamp(16px,2vw,36px);opacity:0;animation:ohNotice .1s 65s forwards}',
  '@keyframes ohNotice{to{opacity:1}}',
  '@media(max-width:600px){.ohBoard{gap:22px}.ohBoard .ohHead,.ohBoard .ohFoot{gap:12px}.ohBoard .ohSeats{gap:11px}.ohBoard .ohSeat{padding:14px}.ohBoard .ohOrder{gap:10px}.ohBoard .ohOrder .ohNums{gap:8px}.ohBoard .ohOrder .ohNums span{padding:5px 11px}}'
 ].join('\n');
 const popupTitle=en=>en?'Ticket display · Office Hours':'号码屏 · 答疑候场';
 function html(data,en){
   const t=(a,b)=>en?b:a,more=Math.max(0,data.line.length-12);
   const ids=(list,mark=false)=>list.map(n=>'<span'+(mark&&data.next.includes(n)?' class="first"':'')+'>'+h(HoursLine.name(n))+'</span>').join('');
   const staff=data.staff.map(d=>{
     const title=t('第 '+d.desk+' 桌','Desk '+d.desk);
     const label=d.ids.length?t('正在答疑','Now helping'):d.on?t('等候叫号','Stand by'):t('暂停','Paused');
     return '<section class="ohSeat"><h2>'+title+' · '+label+'</h2><div class="ohNums">'+
       (d.ids.length?ids(d.ids):'<b>'+(!d.on?'—':t('请等候','Please wait'))+'</b>')+'</div></section>';
   }).join('');
   const footer=data.open?t('可取号','Open to new tickets'):t('暂停取号','Intake closed');
   const status=t('暂离 '+data.away.length+' 人，回来请向助教确认。',data.away.length+' away. Check in with the TA when you return.');
   return '<div class="ohBoard" lang="'+t('zh-CN','en')+'"><div class="ohHead">'+
     '<strong>'+t('答疑候场','Office Hours')+(data.practice?t(' · 演练',' · Practice'):'')+'</strong>'+
     '<span>'+h(data.now)+'　/　'+t('结束 ','Closes ')+h(data.end)+'</span></div>'+
     '<div class="ohSeats">'+staff+'</div><div class="ohOrder"><h2>'+t('现场等候','In line')+' · '+data.line.length+
     (data.next.length?t('　浅色号码请准备','　Highlighted tickets, be ready'):'')+'</h2>'+
     '<div class="ohNums">'+(data.line.length?ids(data.line.slice(0,12),true):'—')+(more?'<span>+'+more+'</span>':'')+'</div></div>'+
     '<div class="ohFoot"><strong>'+footer+'</strong><span>'+status+'</span></div>'+
     '<p class="ohStale">'+t('号码屏更新暂停，请看助教处的号码。','Display update paused. Please check with the TA.')+'</p></div>';
 }
 let win=null,surface=null;
 function valid(){
   try{return win&&!win.closed&&surface?.ownerDocument===win.document&&surface?.isConnected;}
   catch{return false;}
 }
 function stop(){
   if(valid()){surface.replaceChildren();win.close();}
   win=null;surface=null;
   if($('audience').open)$('audience').close();
   $('audience').replaceChildren();
 }
 function refresh(data,en){
   if(valid()){
     win.document.title=popupTitle(en);
     win.document.documentElement.lang=en?'en':'zh-CN';
     surface.innerHTML=html(data,en);
   }
   const local=$('audience');
   if(local.open){
     local.querySelector('.audienceBody').innerHTML=html(data,en);
     local.querySelector('button').textContent=en?'Exit display':'退出号码屏';
   }
 }
 function open(data,en,local=false){
   if(local){
     const el=$('audience');
     el.innerHTML='<style>'+css+'</style><div class="audienceBody"></div><button></button>';
     el.querySelector('button').onclick=()=>el.close();
     el.showModal();refresh(data,en);return true;
   }
   if(!valid()){
     try{
       win=window.open('','_blank','popup,width=1280,height=800');
       if(!win||!win.document)return false;
       win.opener=null;
       const doc=win.document;
       const style=doc.createElement('style');
       style.textContent='body{margin:0;background:#102f34}'+css;
       doc.head.appendChild(style);
       const vp=doc.createElement('meta');vp.name='viewport';vp.content='width=device-width,initial-scale=1';doc.head.appendChild(vp);
       surface=doc.createElement('main');doc.body.replaceChildren(surface);
     }catch{stop();return false;}
   }
   refresh(data,en);win.focus();return true;
 }
 window.addEventListener('pagehide',stop);
 return {open,refresh,stop,active:()=>!!valid(),html};
})();
