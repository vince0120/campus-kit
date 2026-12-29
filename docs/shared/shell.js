'use strict';
(() => {
  const {icon}=Kit;
  const name=document.body.dataset.app;
  const offline=document.documentElement.hasAttribute('data-offline');
  const home='https://vince0120.github.io/campus-kit/';
  const packed=document.documentElement.hasAttribute('data-pack');
  const local=location.protocol==='file:';
  const homeLink=packed?'index.html':offline?home:(name?'../':'./')+(local?'index.html':'');
  const repo='https://github.com/vince0120/campus-kit';
  const mark='<svg width="36" height="36" fill="none" viewBox="0 0 38 38" aria-hidden="true"><rect width="38" height="38" rx="12" fill="#126752"/><path d="M8 12.5 19 7l11 5.5v6L19 24 8 18.5z" fill="#dcf78c"/><path d="m8 22 11 5.5L30 22v4L19 31.5 8 26z" fill="white"/><path d="m8 13 11 5.5L30 13" stroke="#126752" stroke-width="2"/></svg>';
  document.querySelector('header').innerHTML=
    '<div class="topbar shell"><div class="row"><a class="brand" href="'+homeLink+'">'+mark+'CampusKit</a>'+
    (name?'<span class="crumb">'+Kit.h(name)+'</span>':'')+'</div><nav class="row">'+
    (name?'<button id="help" class="link">'+icon('info')+'使用说明</button>':'')+
    '<a class="btn '+(name?'hide-sm':'hub')+'" href="'+repo+'" target="_blank" rel="noopener">'+
    (name?'GitHub ↗':'<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 2 3 6.4 7 1-5.1 5 1.2 7L12 18l-6.1 3.4 1.2-7-5.1-5 7-1z"/></svg>GitHub Star ↗')+'</a></nav></div>';
  if(name){
    const english=new URL(location.href).searchParams.get('directory')==='en';
    const chinese=document.documentElement.hasAttribute('data-subset')?'?lang=zh':'';
    const apply=()=>document.querySelector('.brand').setAttribute('href',homeLink+((english||document.documentElement.lang==='en')?'?lang=en':chinese));
    apply();
    new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  const footer=document.querySelector('footer');
  footer.className='shell between';
  footer.innerHTML='<span class="row">'+icon('lock',15)+'数据在本机处理</span><span class="row"><a href="'+repo+'/releases/latest">离线下载</a> · <a href="'+repo+'/issues">反馈问题</a> · MIT</span>';
  // Compact headers hide the repo link. Keep it reachable after using a tool.
  if(name){
    const star=document.createElement('a');
    star.className='mobileRepo';
    star.href=repo;star.target='_blank';star.rel='noopener noreferrer';
    star.innerHTML='<span aria-hidden="true">☆</span> <b lang="zh-CN">到 GitHub 点 Star ↗</b><b lang="en">Star on GitHub ↗</b>';
    footer.append(star);
    // Only share a fixed app route. URLs in the address bar may contain an
    // invitation, study material, a quiz, or a private path on the device.
    const canonical=document.querySelector('link[rel="canonical"]')?.getAttribute('href');
    if(canonical?.startsWith(home)&&/^[a-z][a-z0-9-]*\/$/.test(canonical.slice(home.length))){
      const share=document.createElement('button');
      share.type='button';share.className='link shareTool';
      const isEN=()=>document.documentElement.lang==='en';
      const translate=()=>{
        share.innerHTML=icon('copy',15)+(isEN()?'Copy tool link':'复制工具网址');
        share.title=isEN()?'Public tool only, without your data':'只复制公开工具网址，不含你的数据';
      };
      translate();
      new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      share.addEventListener('click',()=>{
        const en=isEN();
        Kit.copy(canonical+(en?'?lang=en':''),en?'Tool link copied without your data':'已复制工具网址，不含你的数据');
      });
      footer.insertBefore(share,star);
    }
  }
  document.body.insertAdjacentHTML('beforeend','<div id="toast" role="status" hidden></div>');
})();
