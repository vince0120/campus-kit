'use strict';
/* The same small helpers run under file://, on Pages, and in the Node tests. */
const Kit = (() => {
  const $ = (id) => document.getElementById(id);
  const h = (s) => String(s).replace(/[&<>"']/g, a => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[a]));
  const pad = n => String(n).padStart(2,'0');
  const DAY = 86400000, CST = 8*3600000;
  const date = (ms=Date.now()) => new Date(ms + CST).toISOString().slice(0,10);
  function midnight(iso) {
    if (!/^(?:19|20|21)\d{2}-\d{2}-\d{2}$/.test(iso)) throw Error('日期格式应为 YYYY-MM-DD');
    const n = Date.parse(iso+'T00:00:00+08:00');
    if (!Number.isFinite(n) || date(n)!==iso) throw Error('日期无效');
    return n;
  }
  const addDay = (iso,n) => date(midnight(iso)+n*DAY);
  const weekday = iso => new Date(midnight(iso)+CST).getUTCDay();
  const week = iso => '周'+'日一二三四五六'[weekday(iso)];
  const shortDate = iso => Number(iso.slice(5,7))+'/'+Number(iso.slice(-2));
  const time = min => pad(Math.floor(min/60))+':'+pad(min%60);
  const utf8 = new TextEncoder();
  function encode(s) {
    return btoa(String.fromCharCode(...utf8.encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function decode(s) {
    if (s.length>4096 || !/^[a-zA-Z0-9_-]+$/.test(s)) throw Error('内容不完整');
    const v = new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
    if (encode(v)!==s) throw Error('请复制完整内容');
    return v;
  }
  function download(name,data,type='text/plain;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([data],{type}));
    const a=document.createElement('a');
    a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();/* browser event */document.dispatchEvent(new Event('campuskit:output'));
    setTimeout(()=> URL.revokeObjectURL(url),30000);
  }
  let timer;
  function toast(msg) {
    $('toast').textContent=msg;
    $('toast').hidden=false;
    clearTimeout(timer);
    timer=setTimeout(()=>$('toast').hidden=true,3600);
  }
  async function copy(s,success='已复制') {
    try { await navigator.clipboard.writeText(s); toast(success);/* browser event */document.dispatchEvent(new Event('campuskit:output')); }
    catch {
      const dialog = document.createElement('dialog');
      dialog.innerHTML='<form method="dialog"><h2>请手动复制</h2><textarea rows="6" readonly aria-label="可复制内容"></textarea><button class="primary">完成</button></form>';
      if(document.documentElement.lang==='en'){
        dialog.querySelector('h2').textContent='Copy this text';
        dialog.querySelector('textarea').setAttribute('aria-label','Text to copy');
        dialog.querySelector('button').textContent='Done';
      }
      dialog.querySelector('textarea').value=s;
      document.body.append(dialog);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      dialog.showModal();
      dialog.querySelector('textarea').select();
    }
  }
  function randomId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
  }
  // Internal navigation between tools never forwards the current URL.
  function toolLink(slug,en=false) {
    if(!/^[a-z][a-z0-9-]*$/.test(slug))throw Error('Tool');
    const root=document.documentElement;
    const subset=root.getAttribute('data-subset');
    const included=!subset||subset.split(',').includes(slug);
    const href=root.hasAttribute('data-pack')&&included?'CampusKit-'+slug+'.html':
      root.hasAttribute('data-offline')?'https://vince0120.github.io/campus-kit/'+slug+'/':
      '../'+slug+'/'+(location.protocol==='file:'?'index.html':'');
    return href+(en?'?lang=en':'');
  }
  const paths = {
    plus:'M12 5v14M5 12h14',
    left:'M15 6l-6 6 6 6',
    right:'M9 6l6 6-6 6',
    copy:'M10 8h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1',
    send:'M21 3 3 10l8 3 3 8 7-18ZM11 13 21 3',
    close:'m6 6 12 12M18 6 6 18',
    clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
    calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M3 10h18M8 3v4M16 3v4',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    upload:'M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    check:'m4 12 5 5L20 6',
    edit:'M4 20h4L20 8l-4-4L4 16v4ZM14 6l4 4',
    people:'M9 4a4 4 0 1 0 .01 0M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5',
    info:'M12 3a9 9 0 1 0 .01 0M12 11v5M12 8h.01',
    arrow:'M4 12h16m-6-6 6 6-6 6',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    lock:'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    star:'M12 2q0 10 10 10-10 0-10 10 0-10-10-10Q12 12 12 2Z',
    grids:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
  };
  const icon = (k,size=17)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
  return {$,h,pad,DAY,CST,date,midnight,addDay,weekday,week,shortDate,time,encode,decode,download,toast,copy,randomId,icon,toolLink};
})();
if (typeof module!=='undefined') module.exports=Kit;
