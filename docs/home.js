'use strict';
(()=>{
 const {$}=Kit;
 const hints={meet:'组会 投票 约时间 课表 匹配 排期 日历 ics',due:'ddl 课表 备忘 截止日期 微信 QQ ics',bind:'作业照片 扫描 合并 图片 裁剪 打码 隐私 体积',rota:'宿舍 卫生 打扫 清洁 排班 值班 ics',folio:'搜索 页码 查找 考试 期末 讲义 课件',replay:'背书 录音 课程视频 时间戳 英语 srt vtt 闪卡'};
 const tiles=Array.from(document.querySelectorAll('.tile'));
 const packed=document.documentElement.hasAttribute('data-pack');
 const groups={
   study:['选课复习','plan','replay','folio','views','due','cite','pair','review','credits','survey'],
   lab:['作业实验','bind','motion','views','collect','folio','cite','pair','survey'],
   team:['组队汇报','meet','pitch','due','share','collect','cite','pair','scrub','survey'],
   life:['校园生活','rota','share','meet','plan','due','review','credits','scrub']
 };
 const category=()=>Object.hasOwn(groups,location.hash.slice(1))?location.hash.slice(1):'';
 const choices=[['','全部'],...Object.entries(groups).map(([k,v])=>[k,v[0]])];
 const bar=$('categories');
 bar.innerHTML=choices.map(([k,label])=>'<button data-group="'+k+'">'+label+'</button>').join('');
 bar.hidden=false;
 if(packed){
   $('downloadAll').hidden=true;
   document.querySelector('.lead p').textContent='离线工具包 · 直接打开下方工具。分享链接、反馈和 GitHub 需要联网。';
 }
 const lower=s=>s.normalize('NFKC').toLowerCase();
 const index=tiles.map(t=>{
   const slug=t.getAttribute('href').split('/')[0];
   if(packed)t.setAttribute('href','CampusKit-'+slug+'.html');
   else if(location.protocol==='file:')t.setAttribute('href',slug+'/index.html');
   return {slug,text:lower([t.querySelector('.caption').textContent,slug,hints[slug],t.dataset.keys].join(' '))};
 });
 function filter(){
   const q=lower($('find').value).trim().split(/\s+/);
   const group=category();
   let n=0;
   for(const button of bar.children)button.setAttribute('aria-pressed',String(button.dataset.group===group));
   $('shareHome').textContent=group?'分享「'+groups[group][0]+'」':'复制分享链接';
   tiles.forEach((t,i)=>{
     const {slug,text}=index[i];
     t.hidden=!!(group&&!groups[group].includes(slug))||!q.every(word=>text.includes(word));
     if(!t.hidden)n++;
   });
   $('total').textContent=(n===tiles.length?'共 '+n:'找到 '+n+' / '+tiles.length)+' 款工具';
   document.querySelector('.empty').hidden=!!n;
 }
 document.querySelector('.finder').hidden=false;
 $('shareHome').onclick=()=>Kit.copy('https://vince0120.github.io/campus-kit/'+(category()?'#'+category():''),'链接已复制，不含搜索词或个人数据');
 function selectGroup(id){
   if(id!==category())location.hash=id;
   filter();
 }
 bar.onclick=e=>{if(e.target.dataset.group!=null)selectGroup(e.target.dataset.group);};
 $('find').oninput=filter;
 $('unfilter').onclick=()=>{$('find').value='';selectGroup('');$('find').focus();};
 window.addEventListener('pageshow',filter);
 window.addEventListener('hashchange',filter);
 filter();
})();
