'use strict';
(() => {
  const {icon}=Kit;
  const name=document.body.dataset.app;
  const offline=document.documentElement.hasAttribute('data-offline');
  const home='https://vince0120.github.io/campus-kit/';
  const repo='https://github.com/vince0120/campus-kit';
  const mark='<svg width="36" height="36" fill="none" viewBox="0 0 38 38" aria-hidden="true"><rect width="38" height="38" rx="12" fill="#126752"/><path d="M8 12.5 19 7l11 5.5v6L19 24 8 18.5z" fill="#dcf78c"/><path d="m8 22 11 5.5L30 22v4L19 31.5 8 26z" fill="white"/><path d="m8 13 11 5.5L30 13" stroke="#126752" stroke-width="2"/></svg>';
  document.querySelector('header').innerHTML=
    '<div class="topbar shell"><div class="row"><a class="brand" href="'+(offline?home:name?'../':'./')+'">'+mark+'CampusKit</a>'+
    (name?'<span class="crumb">'+Kit.h(name)+'</span>':'')+'</div><nav class="row">'+
    (name?'<button id="help" class="link">'+icon('info')+'使用说明</button>':'')+
    '<a class="btn '+(name?'hide-sm':'')+'" href="'+repo+'" target="_blank" rel="noopener">GitHub ↗</a></nav></div>';
  const footer=document.querySelector('footer');
  footer.className='shell between';
  footer.innerHTML='<span class="row">'+icon('lock',15)+'数据在本机处理</span><span class="row"><a href="'+repo+'/releases/latest">离线下载</a> · <a href="'+repo+'/issues">反馈问题</a> · MIT</span>';
  document.body.insertAdjacentHTML('beforeend','<div id="toast" role="status" hidden></div>');
})();
